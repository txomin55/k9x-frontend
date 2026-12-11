import { beforeEach, describe, expect, it, vi } from "vitest";

const getRetryablePendingTasks = vi.hoisted(() => vi.fn());
const removePendingTask = vi.hoisted(() => vi.fn());
const updatePendingTask = vi.hoisted(() => vi.fn());

vi.mock("@/utils/local-first/pending_tasks/pendingTasksStore", () => ({
  getRetryablePendingTasks,
  removePendingTask,
  updatePendingTask,
}));

describe("processPendingTasksInBackground", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    getRetryablePendingTasks.mockReset();
    removePendingTask.mockReset();
    updatePendingTask.mockReset();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as typeof fetch;
  });

  it("removes tasks that succeed in the background worker", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "task-1",
        request: {
          body: '{"name":"dog"}',
          headers: { "Content-Type": "application/json" },
          method: "POST",
          url: "https://api.example.test/api/dogs",
        },
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    removePendingTask.mockResolvedValue(undefined);
    fetchMock.mockResolvedValue({ ok: true });

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await processPendingTasksInBackground();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/api/dogs",
      {
        body: '{"name":"dog"}',
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    );
    expect(updatePendingTask).toHaveBeenCalledTimes(1);
    expect(removePendingTask).toHaveBeenCalledWith("task-1", {
      skipPersistenceCheck: true,
    });
  });

  it("marks tasks as failed on network errors", async () => {
    const networkError = new Error("offline");

    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "task-2",
        request: {
          headers: {},
          method: "DELETE",
          url: "https://api.example.test/api/dogs/2",
        },
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    fetchMock.mockRejectedValue(networkError);

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await expect(processPendingTasksInBackground()).rejects.toThrow("offline");

    expect(updatePendingTask).toHaveBeenCalledTimes(2);
    expect(removePendingTask).not.toHaveBeenCalled();
  });

  it("ignores legacy tasks that do not have a serialized request", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "legacy-task",
      },
    ]);

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await processPendingTasksInBackground();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(updatePendingTask).not.toHaveBeenCalled();
    expect(removePendingTask).not.toHaveBeenCalled();
  });

  it("keeps the task and stops when the server rejects its credentials", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "task-3",
        request: {
          headers: { Authorization: "Bearer expired" },
          method: "PUT",
          url: "https://api.example.test/secured/judges/3",
        },
      },
      {
        id: "task-4",
        request: {
          headers: { Authorization: "Bearer expired" },
          method: "PUT",
          url: "https://api.example.test/secured/judges/4",
        },
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    fetchMock.mockResolvedValue({ ok: false, status: 401 });

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await processPendingTasksInBackground();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(removePendingTask).not.toHaveBeenCalled();
    expect(updatePendingTask).toHaveBeenCalledTimes(2);
  });

  it("keeps a task the server rejects as rejected, with its reason, and tells open clients", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "task-5",
        request: {
          body: '{"score":11}',
          headers: {},
          method: "PUT",
          url: "https://api.example.test/secured/judges/5",
        },
      },
      {
        id: "task-6",
        request: {
          headers: {},
          method: "PUT",
          url: "https://api.example.test/secured/judges/6",
        },
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    removePendingTask.mockResolvedValue(undefined);
    fetchMock
      .mockResolvedValueOnce({
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "Score out of range" }),
        ok: false,
        status: 422,
      })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    const postMessage = vi.fn();
    const matchAll = vi.fn().mockResolvedValue([{ postMessage }]);
    const scope = {
      clients: { matchAll },
    } as unknown as ServiceWorkerGlobalScope;

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await processPendingTasksInBackground(scope);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(removePendingTask).toHaveBeenCalledTimes(1);
    expect(removePendingTask).toHaveBeenCalledWith("task-6", {
      skipPersistenceCheck: true,
    });
    const markRejected = updatePendingTask.mock.calls[1][1];
    expect(updatePendingTask.mock.calls[1][0]).toBe("task-5");
    expect(markRejected({ id: "task-5", status: "processing" })).toEqual(
      expect.objectContaining({
        rejection: { message: "Score out of range", status: 422 },
        status: "rejected",
      }),
    );
    expect(postMessage).toHaveBeenCalledWith({
      type: "PENDING_TASKS_REJECTED",
    });
  });

  it("keeps the task for a later retry and stops when the server fails transiently", async () => {
    getRetryablePendingTasks.mockResolvedValue([
      {
        id: "task-7",
        request: {
          headers: {},
          method: "PUT",
          url: "https://api.example.test/secured/judges/7",
        },
      },
      {
        id: "task-8",
        request: {
          headers: {},
          method: "PUT",
          url: "https://api.example.test/secured/judges/8",
        },
      },
    ]);
    updatePendingTask.mockResolvedValue(undefined);
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    const postMessage = vi.fn();
    const scope = {
      clients: { matchAll: vi.fn().mockResolvedValue([{ postMessage }]) },
    } as unknown as ServiceWorkerGlobalScope;

    const { processPendingTasksInBackground } = await import(
      "@/utils/service-worker/pending_tasks/processPendingTasksInBackground"
    );

    await expect(processPendingTasksInBackground(scope)).rejects.toThrow("503");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(removePendingTask).not.toHaveBeenCalled();
    const markFailed = updatePendingTask.mock.calls[1][1];
    expect(markFailed({ id: "task-7", status: "processing" })).toEqual(
      expect.objectContaining({ status: "failed" }),
    );
    expect(postMessage).not.toHaveBeenCalled();
  });
});
