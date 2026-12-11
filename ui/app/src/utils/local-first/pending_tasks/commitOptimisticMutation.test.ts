import { beforeEach, describe, expect, it, vi } from "vitest";
import { commitOptimisticMutation } from "@/utils/local-first/pending_tasks/commitOptimisticMutation";

const shouldQueueOfflineMutation = vi.hoisted(() => vi.fn());
const rawRequest = vi.hoisted(() => vi.fn());
const createSerializableRequest = vi.hoisted(() => vi.fn());
const createPendingTaskId = vi.hoisted(() => vi.fn());
const enqueuePendingTask = vi.hoisted(() => vi.fn());
const processPendingTasks = vi.hoisted(() => vi.fn());
const requestPendingTasksBackgroundSync = vi.hoisted(() => vi.fn());
const HttpRequestError = vi.hoisted(
  () =>
    class HttpRequestError extends Error {
      path: string;
      status: number;

      constructor(path: string, status: number, message?: string) {
        super(message ?? `Request failed for ${path} with status ${status}`);
        this.name = "HttpRequestError";
        this.path = path;
        this.status = status;
      }
    },
);

vi.mock("@/utils/local-first/localFirstPolicy", () => ({
  shouldQueueOfflineMutation,
}));

const SessionExpiredError = vi.hoisted(
  () =>
    class SessionExpiredError extends HttpRequestError {
      constructor(path: string) {
        super(path, 401);
        this.name = "SessionExpiredError";
      }
    },
);
const triggerInteractiveLogin = vi.hoisted(() => vi.fn());
const NetworkRequestError = vi.hoisted(
  () =>
    class NetworkRequestError extends Error {
      constructor(path: string) {
        super(`Network request failed for ${path}`);
        this.name = "NetworkRequestError";
      }
    },
);
const schedulePendingTasksRetry = vi.hoisted(() => vi.fn());

vi.mock("@/utils/http/client", () => ({
  createSerializableRequest,
  rawRequest,
  HttpRequestError,
  NetworkRequestError,
  SessionExpiredError,
  triggerInteractiveLogin,
}));

vi.mock("@/utils/local-first/pending_tasks/pendingTasksStore", () => ({
  createPendingTaskId,
  enqueuePendingTask,
}));

vi.mock("@/utils/local-first/pending_tasks/pendingTasksRunner", () => ({
  processPendingTasks,
  schedulePendingTasksRetry,
}));

vi.mock("@/utils/service-worker/pending_tasks/backgroundSync", () => ({
  requestPendingTasksBackgroundSync,
}));

const showToast = vi.hoisted(() => vi.fn());

vi.mock("@/stores/toast/toast", () => ({
  showToast,
}));

describe("commitOptimisticMutation", () => {
  beforeEach(() => {
    shouldQueueOfflineMutation.mockReset();
    rawRequest.mockReset();
    createSerializableRequest.mockReset();
    createPendingTaskId.mockReset();
    enqueuePendingTask.mockReset();
    processPendingTasks.mockReset();
    requestPendingTasksBackgroundSync.mockReset();
    showToast.mockReset();
    triggerInteractiveLogin.mockReset();
    schedulePendingTasksRetry.mockReset();
  });

  it("sends the mutation directly when the app is online", async () => {
    const rollback = vi.fn();

    shouldQueueOfflineMutation.mockReturnValue(false);

    await commitOptimisticMutation({
      entityId: "1",
      entityType: "competition",
      method: "PUT",
      payload: { name: "updated" },
      rollback,
      rollbackPayload: { entityId: "1" },
      url: "/api/competitions/1",
    });

    expect(rawRequest).toHaveBeenCalledWith({
      body: { name: "updated" },
      method: "PUT",
      path: "/api/competitions/1",
      redirectOnSessionExpired: false,
    });
    expect(enqueuePendingTask).not.toHaveBeenCalled();
    expect(rollback).not.toHaveBeenCalled();
  });

  it("queues the mutation when the app is offline", async () => {
    const rollback = vi.fn();

    shouldQueueOfflineMutation.mockReturnValue(true);
    createPendingTaskId.mockReturnValue("task-id");
    createSerializableRequest.mockReturnValue({
      headers: { Authorization: "Bearer token" },
      method: "DELETE",
      url: "https://api.example.test/api/competitions/1",
    });
    requestPendingTasksBackgroundSync.mockResolvedValue(true);

    await commitOptimisticMutation({
      entityId: "1",
      entityType: "competition",
      method: "DELETE",
      rollback,
      rollbackPayload: { entityId: "1" },
      url: "/api/competitions/1",
    });

    expect(createPendingTaskId).toHaveBeenCalled();
    expect(enqueuePendingTask).toHaveBeenCalledWith(
      expect.objectContaining({
        entityId: "1",
        entityType: "competition",
        id: "task-id",
        method: "DELETE",
        request: {
          headers: { Authorization: "Bearer token" },
          method: "DELETE",
          url: "https://api.example.test/api/competitions/1",
        },
        url: "/api/competitions/1",
      }),
    );
    expect(createSerializableRequest).toHaveBeenCalledWith({
      body: undefined,
      method: "DELETE",
      path: "/api/competitions/1",
    });
    expect(requestPendingTasksBackgroundSync).toHaveBeenCalled();
    expect(processPendingTasks).toHaveBeenCalled();
    expect(rawRequest).not.toHaveBeenCalled();
    expect(rollback).not.toHaveBeenCalled();
  });

  it("sends and queues the payload of a DELETE that identifies its target through the body", async () => {
    shouldQueueOfflineMutation.mockReturnValue(false);

    await commitOptimisticMutation({
      entityId: "https://fcm/endpoint",
      entityType: "notification-setup",
      method: "DELETE",
      payload: { endpoint: "https://fcm/endpoint" },
      rollback: vi.fn(),
      rollbackPayload: null,
      sendsBody: true,
      url: "/secured/notification-setup",
    });

    expect(rawRequest).toHaveBeenCalledWith({
      body: { endpoint: "https://fcm/endpoint" },
      method: "DELETE",
      path: "/secured/notification-setup",
      redirectOnSessionExpired: false,
    });

    shouldQueueOfflineMutation.mockReturnValue(true);
    createPendingTaskId.mockReturnValue("task-id");
    createSerializableRequest.mockReturnValue({});
    requestPendingTasksBackgroundSync.mockResolvedValue(true);

    await commitOptimisticMutation({
      entityId: "https://fcm/endpoint",
      entityType: "notification-setup",
      method: "DELETE",
      payload: { endpoint: "https://fcm/endpoint" },
      rollback: vi.fn(),
      rollbackPayload: null,
      sendsBody: true,
      url: "/secured/notification-setup",
    });

    expect(createSerializableRequest).toHaveBeenCalledWith({
      body: { endpoint: "https://fcm/endpoint" },
      method: "DELETE",
      path: "/secured/notification-setup",
    });
    expect(enqueuePendingTask).toHaveBeenCalledWith(
      expect.objectContaining({ sendsBody: true }),
    );
  });

  it("runs rollback when the direct request fails", async () => {
    const rollback = vi.fn();
    const error = new Error("boom");

    shouldQueueOfflineMutation.mockReturnValue(false);
    rawRequest.mockRejectedValue(error);

    await expect(
      commitOptimisticMutation({
        entityId: "1",
        entityType: "competition",
        method: "POST",
        payload: { name: "created" },
        rollback,
        rollbackPayload: { entityId: "1" },
        url: "/api/competitions",
      }),
    ).rejects.toThrow("boom");

    expect(rollback).toHaveBeenCalledWith({ entityId: "1" });
  });

  it("rolls back and shows a toast without rethrowing when the server rejects the request", async () => {
    const rollback = vi.fn();
    const error = new HttpRequestError(
      "/api/stages/1",
      412,
      "Stage cannot be deleted in its current state",
    );

    shouldQueueOfflineMutation.mockReturnValue(false);
    rawRequest.mockRejectedValue(error);

    await expect(
      commitOptimisticMutation({
        entityId: "1",
        entityType: "stage",
        method: "DELETE",
        rollback,
        rollbackPayload: { entityId: "1" },
        url: "/api/stages/1",
      }),
    ).resolves.toBe("rolled-back");

    expect(rollback).toHaveBeenCalledWith({ entityId: "1" });
    expect(showToast).toHaveBeenCalledWith(
      "Stage cannot be deleted in its current state",
    );
  });

  it("queues the mutation instead of rolling back when the session expired, then asks to log in", async () => {
    const rollback = vi.fn();

    shouldQueueOfflineMutation.mockReturnValue(false);
    rawRequest.mockRejectedValue(new SessionExpiredError("/secured/judges/1"));
    createPendingTaskId.mockReturnValue("judge:1:PUT:1");
    createSerializableRequest.mockReturnValue({
      headers: {},
      method: "PUT",
      url: "https://api.example.test/secured/judges/1",
    });
    enqueuePendingTask.mockResolvedValue(undefined);

    await expect(
      commitOptimisticMutation({
        entityId: "1",
        entityType: "judge",
        method: "PUT",
        payload: { score: 9 },
        rollback,
        rollbackPayload: { entityId: "1" },
        url: "/secured/judges/1",
      }),
    ).resolves.toBe("queued");

    expect(enqueuePendingTask).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "judge:1:PUT:1",
        payload: { score: 9 },
        status: "pending",
      }),
    );
    expect(enqueuePendingTask.mock.invocationCallOrder[0]).toBeLessThan(
      triggerInteractiveLogin.mock.invocationCallOrder[0],
    );
    expect(rollback).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(processPendingTasks).not.toHaveBeenCalled();
  });

  it("rolls back a 401 that is not an expired session", async () => {
    const rollback = vi.fn();

    shouldQueueOfflineMutation.mockReturnValue(false);
    rawRequest.mockRejectedValue(
      new HttpRequestError("/secured/stages/1", 401, "Not the organizer"),
    );

    await commitOptimisticMutation({
      entityId: "1",
      entityType: "stage",
      method: "PUT",
      rollback,
      rollbackPayload: { entityId: "1" },
      url: "/secured/stages/1",
    });

    expect(rollback).toHaveBeenCalledWith({ entityId: "1" });
    expect(enqueuePendingTask).not.toHaveBeenCalled();
    expect(triggerInteractiveLogin).not.toHaveBeenCalled();
  });

  it.each([
    ["a server outage", new HttpRequestError("/secured/judges/1", 503)],
    ["a network failure", new NetworkRequestError("/secured/judges/1")],
  ])(
    "queues the mutation for retry instead of rolling back on %s",
    async (_, error) => {
      const rollback = vi.fn();

      shouldQueueOfflineMutation.mockReturnValue(false);
      rawRequest.mockRejectedValue(error);
      createPendingTaskId.mockReturnValue("judge:1:PUT:1");
      enqueuePendingTask.mockResolvedValue(undefined);
      requestPendingTasksBackgroundSync.mockResolvedValue(true);

      await expect(
        commitOptimisticMutation({
          entityId: "1",
          entityType: "judge",
          method: "PUT",
          payload: { score: 9 },
          rollback,
          rollbackPayload: { entityId: "1" },
          url: "/secured/judges/1",
        }),
      ).resolves.toBe("queued");

      expect(enqueuePendingTask).toHaveBeenCalledWith(
        expect.objectContaining({ id: "judge:1:PUT:1", status: "pending" }),
      );
      expect(requestPendingTasksBackgroundSync).toHaveBeenCalled();
      expect(schedulePendingTasksRetry).toHaveBeenCalled();
      expect(rollback).not.toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();
    },
  );
});
