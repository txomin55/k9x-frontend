import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SUPPORT_ACCOUNT_EMAIL,
  isLoginFlowLocation,
  isMaintenanceBody,
  isMaintenanceOn,
  isSupportAccount,
  onMaintenanceChange,
  reportMaintenance,
  resolveMaintenanceView,
  setMaintenanceStatus,
} from "@/stores/maintenance/maintenance";

const view = (
  overrides: Partial<Parameters<typeof resolveMaintenanceView>[0]>,
) =>
  resolveMaintenanceView({
    authLoading: false,
    email: null,
    on: true,
    pathname: "/stages",
    search: "",
    ...overrides,
  });

describe("isSupportAccount", () => {
  it("recognises only the support account, whatever the case or spacing", () => {
    expect(SUPPORT_ACCOUNT_EMAIL).toBe("k9x.support@gmail.com");
    expect(isSupportAccount("k9x.support@gmail.com")).toBe(true);
    expect(isSupportAccount(" K9X.Support@Gmail.com ")).toBe(true);
    expect(isSupportAccount("judge@k9x.test")).toBe(false);
    expect(isSupportAccount("k9x.support@gmail.com.evil")).toBe(false);
    expect(isSupportAccount(null)).toBe(false);
    expect(isSupportAccount(undefined)).toBe(false);
  });
});

describe("isMaintenanceBody", () => {
  it("matches the maintenance 503 body and nothing else", () => {
    expect(isMaintenanceBody({ error: "maintenance", on: true })).toBe(true);
    expect(isMaintenanceBody({ error: "Service Unavailable" })).toBe(false);
    expect(isMaintenanceBody({ on: true })).toBe(false);
    expect(isMaintenanceBody("maintenance")).toBe(false);
    expect(isMaintenanceBody(null)).toBe(false);
  });
});

describe("isLoginFlowLocation", () => {
  it("lets the OAuth return and the callback through", () => {
    expect(isLoginFlowLocation("/auth/callback", "")).toBe(true);
    expect(isLoginFlowLocation("/", "?code=abc&state=xyz")).toBe(true);
    expect(isLoginFlowLocation("/", "")).toBe(false);
    expect(isLoginFlowLocation("/stages", "?code=abc")).toBe(false);
  });
});

describe("resolveMaintenanceView", () => {
  it("shows the app to everyone while maintenance is off", () => {
    expect(view({ on: false })).toBe("app");
    expect(view({ on: false, email: "judge@k9x.test" })).toBe("app");
  });

  it("blocks anonymous and non-support users while it is on", () => {
    expect(view({})).toBe("blocked");
    expect(view({ email: "judge@k9x.test" })).toBe("blocked");
  });

  it("keeps the app, with the banner, for the support account", () => {
    expect(view({ email: SUPPORT_ACCOUNT_EMAIL })).toBe("support");
    expect(view({ email: SUPPORT_ACCOUNT_EMAIL, authLoading: true })).toBe(
      "support",
    );
  });

  it("waits for the session before choosing, so support never sees the screen flash", () => {
    expect(view({ authLoading: true })).toBe("pending");
  });

  it("never blocks the login flow", () => {
    expect(view({ pathname: "/auth/callback" })).toBe("app");
    expect(view({ pathname: "/", search: "?code=abc" })).toBe("app");
  });
});

describe("maintenance state", () => {
  afterEach(() => {
    setMaintenanceStatus({ on: false, since: null });
  });

  it("switches on from a 503 and notifies only real changes", () => {
    const listener = vi.fn();
    const unsubscribe = onMaintenanceChange(listener);

    reportMaintenance();
    reportMaintenance();
    expect(isMaintenanceOn()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(true);

    setMaintenanceStatus({ on: false, since: null });
    expect(listener).toHaveBeenLastCalledWith(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    reportMaintenance();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
