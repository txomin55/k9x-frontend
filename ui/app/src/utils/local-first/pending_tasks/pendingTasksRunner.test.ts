import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rawRequest = vi.fn();
const getRejectedPendingTasks = vi.fn();
const getRetryablePendingTasks = vi.fn();
const showToast = vi.fn();
const removePendingTask = vi.fn();
const updatePendingTask = vi.fn();

class HttpRequestError extends Error {
  status?: number;

  constructor(path?: string, status?: number, message?: string) {
    super(message ?? `Request failed for ${path} with status ${status}`);
    this.status = status;
  }
}
class NetworkRequestError extends Error {}
class SessionExpiredError extends HttpRequestError {}

vi.mock("@/utils/http/client", () => ({
  HttpRequestError,
  NetworkRequestError,
  rawRequest,
  SessionExpiredError,
}));

vi.mock("@/stores/toast/toast", () => ({ showToast }));

vi.mock("@/utils/local-first/pending_tasks/pendingTasksStore", () => ({
  getRejectedPendingTasks,
  getRetryablePendingTasks,
  removePendingTask,
  updatePendingTask,
}));

describe("pendingTasksRunner", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { onLine: true },
    });
  });

  afterEach(() => {
    rawRequest.mockReset();
    getRejectedPendingTasks.mockReset();
    getRetryablePendingTasks.mockReset();
    showToast.mockReset();
    removePendingTask.mockReset();
    updatePendingTask.mockReset();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("discards a task when local success handling fails and continues the queue", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        entityId: "bad-1",
        entityType: "bad-success",
        id: "bad-success-1",
        method: "POST",
        payload: { id: "bad-1" },
        status: "pending",
        timestamp: 1,
        updatedAt: 1,
        url: "/dogs",
      },
      {
        entityId: "good-1",
        entityType: "good-success",
        id: "good-success-1",
        method: "POST",
        payload: { id: "good-1" },
        status: "pending",
        timestamp: 2,
        updatedAt: 2,
        url: "/dogs",
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    removePendingTask.mockResolvedValue(undefined);
    rawRequest.mockResolvedValue(undefined);

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const { processPendingTasks, registerPendingTaskHandler } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksRunner"
    );

    const unregisterBad = registerPendingTaskHandler("bad-success", {
      onSuccess: () => {
        throw new Error("Corrupt IndexedDB payload");
      },
    });
    const goodSuccess = vi.fn();
    const unregisterGood = registerPendingTaskHandler("good-success", {
      onSuccess: goodSuccess,
    });

    await expect(processPendingTasks()).resolves.toBeUndefined();

    expect(removePendingTask).toHaveBeenCalledWith("bad-success-1");
    expect(removePendingTask).toHaveBeenCalledWith("good-success-1");
    expect(goodSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ id: "good-success-1" }),
    );
    expect(consoleError).toHaveBeenCalledWith(
      "Discarding pending task after unexpected local-first error",
      expect.objectContaining({
        taskId: "bad-success-1",
        taskType: "bad-success",
      }),
    );

    unregisterBad();
    unregisterGood();
  });

  it("discards a task when local http-error handling fails and continues the queue", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        entityId: "bad-2",
        entityType: "bad-http",
        id: "bad-http-1",
        method: "PUT",
        payload: { id: "bad-2" },
        status: "pending",
        timestamp: 1,
        updatedAt: 1,
        url: "/dogs/bad-2",
      },
      {
        entityId: "good-2",
        entityType: "good-http",
        id: "good-http-1",
        method: "PUT",
        payload: { id: "good-2" },
        status: "pending",
        timestamp: 2,
        updatedAt: 2,
        url: "/dogs/good-2",
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    removePendingTask.mockResolvedValue(undefined);
    rawRequest
      .mockRejectedValueOnce(new HttpRequestError("Validation failed"))
      .mockResolvedValueOnce(undefined);

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const { processPendingTasks, registerPendingTaskHandler } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksRunner"
    );

    const unregisterBad = registerPendingTaskHandler("bad-http", {
      onHttpError: () => {
        throw new Error("Broken rollback payload");
      },
    });
    const goodSuccess = vi.fn();
    const unregisterGood = registerPendingTaskHandler("good-http", {
      onSuccess: goodSuccess,
    });

    await expect(processPendingTasks()).resolves.toBeUndefined();

    expect(removePendingTask).toHaveBeenCalledWith("bad-http-1");
    expect(removePendingTask).toHaveBeenCalledWith("good-http-1");
    expect(goodSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ id: "good-http-1" }),
    );
    expect(consoleError).toHaveBeenCalledWith(
      "Discarding pending task after unexpected local-first error",
      expect.objectContaining({
        taskId: "bad-http-1",
        taskType: "bad-http",
      }),
    );

    unregisterBad();
    unregisterGood();
  });

  it("keeps the task and stops the queue when the session expired", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        entityId: "1",
        entityType: "judge",
        id: "judge-1",
        method: "PUT",
        payload: { score: 9 },
        status: "pending",
        timestamp: 1,
        updatedAt: 1,
        url: "/secured/judges/1",
      },
      {
        entityId: "2",
        entityType: "judge",
        id: "judge-2",
        method: "PUT",
        payload: { score: 7 },
        status: "pending",
        timestamp: 2,
        updatedAt: 2,
        url: "/secured/judges/2",
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    rawRequest.mockRejectedValueOnce(new SessionExpiredError());

    const { processPendingTasks, registerPendingTaskHandler } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksRunner"
    );

    const onHttpError = vi.fn();
    const unregister = registerPendingTaskHandler("judge", { onHttpError });

    await processPendingTasks();

    expect(rawRequest).toHaveBeenCalledTimes(1);
    expect(onHttpError).not.toHaveBeenCalled();
    expect(removePendingTask).not.toHaveBeenCalled();
    const markFailed = updatePendingTask.mock.calls[1][1];
    expect(markFailed({ id: "judge-1", status: "processing" })).toEqual(
      expect.objectContaining({ status: "failed" }),
    );

    unregister();
  });

  it("keeps the task, stops the queue and retries later when the server is down", async () => {
    vi.useFakeTimers();
    const task = {
      entityId: "1",
      entityType: "judge",
      id: "judge-1",
      method: "PUT",
      payload: { score: 9 },
      status: "pending",
      timestamp: 1,
      updatedAt: 1,
      url: "/secured/judges/1",
    };
    getRetryablePendingTasks.mockResolvedValue([
      task,
      { ...task, id: "judge-2", url: "/secured/judges/2" },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    rawRequest
      .mockRejectedValueOnce(new HttpRequestError("/secured/judges/1", 503))
      .mockResolvedValue(new Response(null, { status: 204 }));

    const { processPendingTasks, registerPendingTaskHandler } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksRunner"
    );

    const onHttpError = vi.fn();
    const unregister = registerPendingTaskHandler("judge", { onHttpError });

    await processPendingTasks();

    expect(rawRequest).toHaveBeenCalledTimes(1);
    expect(onHttpError).not.toHaveBeenCalled();
    expect(removePendingTask).not.toHaveBeenCalled();
    const markFailed = updatePendingTask.mock.calls[1][1];
    expect(markFailed({ id: "judge-1", status: "processing" })).toEqual(
      expect.objectContaining({ status: "failed" }),
    );

    await vi.advanceTimersByTimeAsync(30 * 1000);

    expect(rawRequest).toHaveBeenCalledTimes(3);
    expect(removePendingTask).toHaveBeenCalledWith("judge-1");
    expect(onHttpError).not.toHaveBeenCalled();

    unregister();
    vi.useRealTimers();
  });

  describe("tasks the server rejected during background sync", () => {
    const rejectedJudgeTask = {
      attemptCount: 1,
      entityId: "5",
      entityType: "judge",
      id: "judge-5",
      method: "PUT",
      payload: { score: 11 },
      rejection: { message: "Score out of range", status: 422 },
      rollbackPayload: { entityId: "5", previousScore: 8 },
      status: "rejected",
      timestamp: 5,
      updatedAt: 5,
      url: "/secured/judges/5",
    };
    const rejectedDogTask = {
      ...rejectedJudgeTask,
      entityType: "dog",
      id: "dog-6",
      url: "/secured/dogs/6",
    };

    let storedTasks: (typeof rejectedJudgeTask)[] = [];

    beforeEach(() => {
      storedTasks = [];
      getRetryablePendingTasks.mockResolvedValue([]);
      getRejectedPendingTasks.mockImplementation(async () => [...storedTasks]);
      removePendingTask.mockImplementation(async (id: string) => {
        storedTasks = storedTasks.filter((task) => task.id !== id);
      });
    });

    it("rolls them back, removes them and reports the server's reason on app start", async () => {
      storedTasks = [rejectedJudgeTask];

      const { registerPendingTaskHandler, setupPendingTasksProcessing } =
        await import("@/utils/local-first/pending_tasks/pendingTasksRunner");

      const onHttpError = vi.fn();
      const unregister = registerPendingTaskHandler("judge", { onHttpError });
      const cleanup = setupPendingTasksProcessing();
      const { processRejectedPendingTasks } = await import(
        "@/utils/local-first/pending_tasks/pendingTasksRunner"
      );
      await processRejectedPendingTasks();

      expect(onHttpError).toHaveBeenCalledTimes(1);
      const [task, error] = onHttpError.mock.calls[0];
      expect(task).toBe(rejectedJudgeTask);
      expect(error).toBeInstanceOf(HttpRequestError);
      expect(error.status).toBe(422);
      expect(removePendingTask).toHaveBeenCalledTimes(1);
      expect(removePendingTask).toHaveBeenCalledWith("judge-5");
      expect(showToast).toHaveBeenCalledWith("Score out of range");

      cleanup();
      unregister();
    });

    it("waits for the page that owns the rollback to register its handler", async () => {
      storedTasks = [rejectedDogTask];

      const {
        processRejectedPendingTasks,
        registerPendingTaskHandler,
        setupPendingTasksProcessing,
      } = await import("@/utils/local-first/pending_tasks/pendingTasksRunner");

      const cleanup = setupPendingTasksProcessing();
      await processRejectedPendingTasks();

      expect(removePendingTask).not.toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();

      const onHttpError = vi.fn();
      const unregister = registerPendingTaskHandler("dog", { onHttpError });
      await processRejectedPendingTasks();

      expect(onHttpError).toHaveBeenCalledTimes(1);
      expect(removePendingTask).toHaveBeenCalledTimes(1);
      expect(removePendingTask).toHaveBeenCalledWith("dog-6");
      expect(showToast).toHaveBeenCalledTimes(1);

      cleanup();
      unregister();
    });

    it("settles them when the service worker reports a rejection", async () => {
      const listeners = new Map<string, (event: MessageEvent) => void>();
      Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
          onLine: false,
          serviceWorker: {
            addEventListener: vi.fn((type, listener) =>
              listeners.set(type, listener),
            ),
            removeEventListener: vi.fn(),
          },
        },
      });

      const {
        processRejectedPendingTasks,
        registerPendingTaskHandler,
        setupPendingTasksProcessing,
      } = await import("@/utils/local-first/pending_tasks/pendingTasksRunner");

      const onHttpError = vi.fn();
      const unregister = registerPendingTaskHandler("judge", { onHttpError });
      const cleanup = setupPendingTasksProcessing();
      await processRejectedPendingTasks();
      expect(onHttpError).not.toHaveBeenCalled();

      storedTasks = [rejectedJudgeTask];
      listeners.get("message")?.({
        data: { type: "PENDING_TASKS_REJECTED" },
      } as MessageEvent);

      await vi.waitFor(() => expect(onHttpError).toHaveBeenCalledTimes(1));
      expect(removePendingTask).toHaveBeenCalledWith("judge-5");
      expect(showToast).toHaveBeenCalledWith("Score out of range");

      cleanup();
      unregister();
    });
  });
});
