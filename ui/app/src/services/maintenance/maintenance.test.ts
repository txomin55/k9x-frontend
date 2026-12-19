import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rawRequest = vi.hoisted(() => vi.fn());
const fetchUserIfAuthenticated = vi.hoisted(() => vi.fn());
const invalidateQueries = vi.hoisted(() => vi.fn());

vi.mock("@/utils/http/client", () => ({ rawRequest }));
vi.mock("@/stores/auth/auth", () => ({ fetchUserIfAuthenticated }));
vi.mock("@/utils/http/query-client", () => ({
  queryClient: { invalidateQueries },
}));

const loadModules = async () => ({
  service: await import("@/services/maintenance/maintenance"),
  store: await import("@/stores/maintenance/maintenance"),
});

describe("maintenance service", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    rawRequest.mockReset();
    fetchUserIfAuthenticated.mockReset();
    invalidateQueries.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks the public endpoint at startup and stores the answer", async () => {
    rawRequest.mockResolvedValueOnce({ on: true, since: 1_700_000_000_000 });
    const { service, store } = await loadModules();

    const cleanup = service.setupMaintenanceWatch();
    await vi.waitFor(() => expect(store.isMaintenanceOn()).toBe(true));

    expect(rawRequest).toHaveBeenCalledWith({ path: "/maintenance" });
    cleanup();
  });

  it("rechecks every 30 s while on, and goes back to the app by itself when it ends", async () => {
    rawRequest
      .mockResolvedValueOnce({ on: true, since: 1 })
      .mockResolvedValueOnce({ on: true, since: 1 })
      .mockResolvedValueOnce({ on: false, since: null });
    const { service, store } = await loadModules();

    const cleanup = service.setupMaintenanceWatch();
    await vi.waitFor(() => expect(store.isMaintenanceOn()).toBe(true));

    await vi.advanceTimersByTimeAsync(service.MAINTENANCE_RECHECK_MS);
    expect(rawRequest).toHaveBeenCalledTimes(2);
    expect(store.isMaintenanceOn()).toBe(true);

    await vi.advanceTimersByTimeAsync(service.MAINTENANCE_RECHECK_MS);
    expect(rawRequest).toHaveBeenCalledTimes(3);
    expect(store.isMaintenanceOn()).toBe(false);
    expect(fetchUserIfAuthenticated).toHaveBeenCalledTimes(1);
    expect(invalidateQueries).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(service.MAINTENANCE_RECHECK_MS * 3);
    expect(rawRequest).toHaveBeenCalledTimes(3);
    cleanup();
  });

  it("starts rechecking when a 503 switches it on mid-session", async () => {
    rawRequest.mockResolvedValueOnce({ on: false, since: null });
    const { service, store } = await loadModules();

    const cleanup = service.setupMaintenanceWatch();
    await vi.advanceTimersByTimeAsync(service.MAINTENANCE_RECHECK_MS);
    expect(rawRequest).toHaveBeenCalledTimes(1);

    rawRequest.mockResolvedValueOnce({ on: true, since: 5 });
    store.reportMaintenance();
    await vi.advanceTimersByTimeAsync(service.MAINTENANCE_RECHECK_MS);
    expect(rawRequest).toHaveBeenCalledTimes(2);
    cleanup();
  });

  it("ignores a backend without the endpoint", async () => {
    rawRequest.mockRejectedValueOnce(new Error("404"));
    const { service, store } = await loadModules();

    await expect(service.checkMaintenance()).resolves.toBeUndefined();
    expect(store.isMaintenanceOn()).toBe(false);
  });

  it("switches it off through the admin endpoint", async () => {
    rawRequest.mockResolvedValueOnce({ on: false, since: null });
    const { service, store } = await loadModules();
    store.reportMaintenance();

    await service.setMaintenance(false);

    expect(rawRequest).toHaveBeenCalledWith({
      body: { on: false },
      method: "PUT",
      path: "/secured/admin/maintenance",
    });
    expect(store.isMaintenanceOn()).toBe(false);
  });
});
