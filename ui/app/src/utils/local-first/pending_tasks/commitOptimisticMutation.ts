import { shouldQueueOfflineMutation } from "@/utils/local-first/localFirstPolicy";
import {
  createSerializableRequest,
  HttpRequestError,
  NetworkRequestError,
  rawRequest,
  SessionExpiredError,
  triggerInteractiveLogin,
} from "@/utils/http/client";
import { isTransientHttpStatus } from "@/utils/http/isTransientHttpStatus";
import {
  createPendingTaskId,
  enqueuePendingTask,
  type PendingTask,
  type PendingTaskMethod,
} from "@/utils/local-first/pending_tasks/pendingTasksStore";
import {
  processPendingTasks,
  schedulePendingTasksRetry,
} from "@/utils/local-first/pending_tasks/pendingTasksRunner";
import { requestPendingTasksBackgroundSync } from "@/utils/service-worker/pending_tasks/backgroundSync";
import { showToast } from "@/stores/toast/toast";

export type OptimisticMutationOutcome = "committed" | "queued" | "rolled-back";

export const commitOptimisticMutation = async <TRollbackPayload>({
  entityId,
  entityType,
  method,
  onCommitted,
  onConflict,
  payload,
  rollbackPayload,
  rollback,
  sendsBody = false,
  url,
}: {
  entityId: string;
  entityType: string;
  method: PendingTaskMethod;
  onCommitted?: () => Promise<void> | void;
  onConflict?: () => void;
  payload?: unknown;
  rollbackPayload: TRollbackPayload;
  rollback: (payload: TRollbackPayload) => Promise<void>;
  sendsBody?: boolean;
  url: string;
}): Promise<OptimisticMutationOutcome> => {
  const body = method === "DELETE" && !sendsBody ? undefined : payload;

  const queueTask = async () => {
    const timestamp = Date.now();

    await enqueuePendingTask({
      attemptCount: 0,
      entityId,
      entityType,
      id: createPendingTaskId({
        entityId,
        entityType,
        method,
        timestamp,
      }),
      method,
      payload,
      request: createSerializableRequest({
        body,
        method,
        path: url,
      }),
      rollbackPayload,
      sendsBody,
      status: "pending",
      timestamp,
      updatedAt: timestamp,
      url,
    } satisfies PendingTask);
  };

  if (!shouldQueueOfflineMutation()) {
    try {
      await rawRequest({
        body,
        method,
        path: url,
        redirectOnSessionExpired: false,
      });
      await onCommitted?.();
      return "committed";
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await queueTask();
        triggerInteractiveLogin();
        return "queued";
      }

      if (
        error instanceof NetworkRequestError ||
        (error instanceof HttpRequestError &&
          isTransientHttpStatus(error.status))
      ) {
        await queueTask();
        void requestPendingTasksBackgroundSync().catch(() => {});
        schedulePendingTasksRetry();
        return "queued";
      }

      await rollback(rollbackPayload);

      if (error instanceof HttpRequestError) {
        if (error.status === 409 && onConflict) {
          onConflict();
          return "rolled-back";
        }

        showToast(error.message);
        return "rolled-back";
      }

      throw error;
    }
  }

  await queueTask();

  void requestPendingTasksBackgroundSync().catch(() => {});
  void processPendingTasks();
  return "queued";
};
