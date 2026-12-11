import {
  HttpRequestError,
  NetworkRequestError,
  rawRequest,
  SessionExpiredError,
} from "@/utils/http/client";
import { logger } from "@/utils/logger/logger";
import {
  getRetryablePendingTasks,
  removePendingTask,
  updatePendingTask,
} from "./pendingTasksStore";
import type {
  PendingTask,
  PendingTaskHandler,
} from "@/utils/local-first/pending_tasks/pendingTasks.types";

export type { PendingTaskHandler } from "@/utils/local-first/pending_tasks/pendingTasks.types";

const STALE_PROCESSING_MS = 60 * 1000;

let currentRunPromise: Promise<void> | undefined;

const pendingTaskHandlers = new Map<string, PendingTaskHandler>();

const executePendingTask = (task: PendingTask) =>
  rawRequest<unknown>({
    body:
      task.method === "DELETE" && !task.sendsBody ? undefined : task.payload,
    method: task.method,
    path: task.url,
  });

const discardPendingTask = async (task: PendingTask, error: unknown) => {
  logger.error("Discarding pending task after unexpected local-first error", {
    error,
    taskId: task.id,
    taskType: task.entityType,
  });

  await removePendingTask(task.id);
};

export const registerPendingTaskHandler = (
  entityType: string,
  handler: PendingTaskHandler,
) => {
  pendingTaskHandlers.set(entityType, handler);

  return () => {
    if (pendingTaskHandlers.get(entityType) === handler) {
      pendingTaskHandlers.delete(entityType);
    }
  };
};

export const processPendingTasks = () => {
  if (currentRunPromise) return currentRunPromise;

  currentRunPromise = (async () => {
    if (!globalThis.navigator.onLine) return;

    const tasks = await getRetryablePendingTasks(STALE_PROCESSING_MS);

    for (const task of tasks) {
      try {
        await updatePendingTask(task.id, (currentTask) => ({
          ...currentTask,
          attemptCount: currentTask.attemptCount + 1,
          status: "processing",
          updatedAt: Date.now(),
        }));

        await executePendingTask(task);
        const successHandler = pendingTaskHandlers.get(task.entityType);
        await successHandler?.onSuccess?.(task);
        await removePendingTask(task.id);
      } catch (error) {
        if (error instanceof SessionExpiredError) {
          await updatePendingTask(task.id, (currentTask) => ({
            ...currentTask,
            status: "failed",
            updatedAt: Date.now(),
          }));
          break;
        }

        if (error instanceof NetworkRequestError) {
          try {
            const networkErrorHandler = pendingTaskHandlers.get(
              task.entityType,
            );
            await networkErrorHandler?.onNetworkError?.(task, error);
            await updatePendingTask(task.id, (currentTask) => ({
              ...currentTask,
              status: "failed",
              updatedAt: Date.now(),
            }));
          } catch (handlerError) {
            await discardPendingTask(task, handlerError);
            continue;
          }

          break;
        }

        if (error instanceof HttpRequestError) {
          try {
            const httpErrorHandler = pendingTaskHandlers.get(task.entityType);
            await httpErrorHandler?.onHttpError?.(task, error);
            await removePendingTask(task.id);
          } catch (handlerError) {
            await discardPendingTask(task, handlerError);
          }

          continue;
        }

        await discardPendingTask(task, error);
      }
    }
  })().finally(() => {
    currentRunPromise = undefined;
  });

  return currentRunPromise;
};

export const setupPendingTasksProcessing = () => {
  const handleOnline = () => {
    void processPendingTasks();
  };

  void processPendingTasks();
  globalThis.addEventListener("online", handleOnline);

  return () => {
    globalThis.removeEventListener("online", handleOnline);
  };
};
