import {
  HttpRequestError,
  NetworkRequestError,
  rawRequest,
  SessionExpiredError,
} from "@/utils/http/client";
import { isTransientHttpStatus } from "@/utils/http/isTransientHttpStatus";
import { logger } from "@/utils/logger/logger";
import { showToast } from "@/stores/toast/toast";
import {
  PENDING_TASKS_REJECTED_MESSAGE,
  requestPendingTasksBackgroundSync,
} from "@/utils/service-worker/pending_tasks/backgroundSync";
import {
  getRejectedPendingTasks,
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
const TRANSIENT_FAILURE_RETRY_MS = 30 * 1000;

let retryTimer: ReturnType<typeof setTimeout> | undefined;

export const schedulePendingTasksRetry = () => {
  if (retryTimer) return;

  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void processPendingTasks();
  }, TRANSIENT_FAILURE_RETRY_MS);
};

let currentRunPromise: Promise<void> | undefined;

const pendingTaskHandlers = new Map<string, PendingTaskHandler>();

let rejectedTasksProcessingEnabled = false;

let rejectedTasksRun: Promise<void> = Promise.resolve();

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

  if (rejectedTasksProcessingEnabled) {
    void processRejectedPendingTasks();
  }

  return () => {
    if (pendingTaskHandlers.get(entityType) === handler) {
      pendingTaskHandlers.delete(entityType);
    }
  };
};

const settleRejectedPendingTask = async (task: PendingTask) => {
  const error = new HttpRequestError(
    task.url,
    task.rejection?.status ?? 400,
    task.rejection?.message,
  );

  try {
    const httpErrorHandler = pendingTaskHandlers.get(task.entityType);
    await httpErrorHandler?.onHttpError?.(task, error);
    await removePendingTask(task.id);
  } catch (handlerError) {
    await discardPendingTask(task, handlerError);
  }

  showToast(error.message);
};

const settleRejectedPendingTasks = async () => {
  try {
    const tasks = await getRejectedPendingTasks();

    for (const task of tasks) {
      if (!pendingTaskHandlers.has(task.entityType)) continue;

      await settleRejectedPendingTask(task);
    }
  } catch (error) {
    logger.error("Could not settle rejected pending tasks", { error });
  }
};

export const processRejectedPendingTasks = () => {
  rejectedTasksRun = rejectedTasksRun.then(settleRejectedPendingTasks);

  return rejectedTasksRun;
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
            schedulePendingTasksRetry();
          } catch (handlerError) {
            await discardPendingTask(task, handlerError);
            continue;
          }

          break;
        }

        if (
          error instanceof HttpRequestError &&
          isTransientHttpStatus(error.status)
        ) {
          await updatePendingTask(task.id, (currentTask) => ({
            ...currentTask,
            status: "failed",
            updatedAt: Date.now(),
          }));
          void requestPendingTasksBackgroundSync().catch(() => {});
          schedulePendingTasksRetry();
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

  const handleServiceWorkerMessage = (event: MessageEvent) => {
    if (event.data?.type !== PENDING_TASKS_REJECTED_MESSAGE) return;

    void processRejectedPendingTasks();
  };

  rejectedTasksProcessingEnabled = true;
  void processRejectedPendingTasks();
  void processPendingTasks();
  globalThis.addEventListener("online", handleOnline);
  globalThis.navigator.serviceWorker?.addEventListener(
    "message",
    handleServiceWorkerMessage,
  );

  return () => {
    rejectedTasksProcessingEnabled = false;
    globalThis.removeEventListener("online", handleOnline);
    globalThis.navigator.serviceWorker?.removeEventListener(
      "message",
      handleServiceWorkerMessage,
    );
  };
};
