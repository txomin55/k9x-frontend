import { extractErrorMessage } from "@/utils/http/extractErrorMessage";
import {
  getRetryablePendingTasks,
  removePendingTask,
  updatePendingTask,
} from "@/utils/local-first/pending_tasks/pendingTasksStore";
import { PENDING_TASKS_REJECTED_MESSAGE } from "@/utils/service-worker/pending_tasks/backgroundSync";

const STALE_PROCESSING_MS = 60 * 1000;

const storeOptions = {
  skipPersistenceCheck: true,
} as const;

const isTransientHttpStatus = (status: number) =>
  status === 408 || status === 429 || status >= 500;

const markTaskFailed = (taskId: string) =>
  updatePendingTask(
    taskId,
    (currentTask) => ({
      ...currentTask,
      status: "failed",
      updatedAt: Date.now(),
    }),
    storeOptions,
  );

const notifyClientsOfRejectedTasks = async (
  scope?: ServiceWorkerGlobalScope,
) => {
  if (!scope) return;

  const clients = await scope.clients.matchAll({
    includeUncontrolled: true,
    type: "window",
  });

  clients.forEach((client) => {
    client.postMessage({ type: PENDING_TASKS_REJECTED_MESSAGE });
  });
};

export const processPendingTasksInBackground = async (
  scope?: ServiceWorkerGlobalScope,
) => {
  const tasks = await getRetryablePendingTasks(
    STALE_PROCESSING_MS,
    storeOptions,
  );
  let hasRejectedTasks = false;

  try {
    for (const task of tasks) {
      if (!task.request) {
        continue;
      }

      await updatePendingTask(
        task.id,
        (currentTask) => ({
          ...currentTask,
          attemptCount: currentTask.attemptCount + 1,
          status: "processing",
          updatedAt: Date.now(),
        }),
        storeOptions,
      );

      let response: Response;

      try {
        response = await fetch(task.request.url, {
          body: task.request.body,
          headers: task.request.headers,
          method: task.request.method,
        });
      } catch (error) {
        await markTaskFailed(task.id);
        throw error;
      }

      if (response.status === 401) {
        await markTaskFailed(task.id);
        return;
      }

      if (isTransientHttpStatus(response.status)) {
        await markTaskFailed(task.id);
        throw new Error(
          `Background replay of ${task.request.url} got ${response.status}`,
        );
      }

      if (!response.ok) {
        const message = await extractErrorMessage(response);

        await updatePendingTask(
          task.id,
          (currentTask) => ({
            ...currentTask,
            rejection: { message, status: response.status },
            status: "rejected",
            updatedAt: Date.now(),
          }),
          storeOptions,
        );
        hasRejectedTasks = true;
        continue;
      }

      await removePendingTask(task.id, storeOptions);
    }
  } finally {
    if (hasRejectedTasks) {
      await notifyClientsOfRejectedTasks(scope);
    }
  }
};
