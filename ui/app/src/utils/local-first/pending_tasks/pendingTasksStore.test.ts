import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingTask } from "@/utils/local-first/pending_tasks/pendingTasks.types";

let storedTasks: PendingTask[] = [];

const fakeTable = {
  filter: (predicate: (task: PendingTask) => boolean) => ({
    count: async () => storedTasks.filter(predicate).length,
  }),
  toArray: async () => [...storedTasks],
  where: (field: keyof PendingTask) => ({
    equals: (value: unknown) => ({
      toArray: async () => storedTasks.filter((task) => task[field] === value),
    }),
  }),
};

vi.mock("@/utils/local-first/storage/localFirstDatabase", () => ({
  LOCAL_FIRST_STORE_NAMES: { pendingTasks: "pending_tasks" },
  getLocalFirstTable: async () => fakeTable,
}));

const buildTask = (
  id: string,
  status: PendingTask["status"],
  timestamp: number,
): PendingTask => ({
  attemptCount: 0,
  entityId: id,
  entityType: "judge",
  id,
  method: "PUT",
  payload: {},
  status,
  timestamp,
  updatedAt: timestamp,
  url: `/secured/judges/${id}`,
});

describe("pendingTasksStore", () => {
  const options = { skipPersistenceCheck: true };

  beforeEach(() => {
    storedTasks = [
      buildTask("rejected-late", "rejected", 4),
      buildTask("pending", "pending", 1),
      buildTask("failed", "failed", 2),
      buildTask("rejected-early", "rejected", 3),
    ];
  });

  it("never resends a task the server already rejected", async () => {
    const { getRetryablePendingTasks } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksStore"
    );

    const tasks = await getRetryablePendingTasks(60_000, options);

    expect(tasks.map((task) => task.id)).toEqual(["pending", "failed"]);
  });

  it("lists rejected tasks oldest first", async () => {
    const { getRejectedPendingTasks } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksStore"
    );

    const tasks = await getRejectedPendingTasks(options);

    expect(tasks.map((task) => task.id)).toEqual([
      "rejected-early",
      "rejected-late",
    ]);
  });

  it("does not count rejected tasks as waiting to be sent", async () => {
    const { getPendingTasksCount } = await import(
      "@/utils/local-first/pending_tasks/pendingTasksStore"
    );

    await expect(getPendingTasksCount(options)).resolves.toBe(2);
  });
});
