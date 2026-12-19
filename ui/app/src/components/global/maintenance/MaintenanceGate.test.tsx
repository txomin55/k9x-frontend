import { render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import MaintenanceGate from "@/components/global/maintenance/MaintenanceGate";
import { queryClient } from "@/utils/http/query-client";
import {
  SUPPORT_ACCOUNT_EMAIL,
  setMaintenanceStatus,
} from "@/stores/maintenance/maintenance";

const auth = vi.hoisted(() => ({
  email: null as string | null,
  loading: false,
}));
const location = vi.hoisted(() => ({ pathname: "/stages", searchStr: "" }));

vi.mock("@/stores/auth/auth", () => ({
  useAuthLoading: () => () => auth.loading,
  useAuthUser: () => () => (auth.email ? { email: auth.email } : null),
}));

vi.mock("@tanstack/solid-router", () => ({
  useLocation: () => () => location,
}));

vi.mock("@/utils/google-auth/googleAuth", () => ({
  startGoogleInteractiveLogin: vi.fn(),
}));

vi.mock("@/stores/i18n/i18n", () => ({
  getCurrentLocale: () => "en",
  useI18n: () => ({ t: (key: string) => key }),
}));

const renderGate = () =>
  render(() => (
    <MaintenanceGate>
      <span>the app</span>
    </MaintenanceGate>
  ));

describe("MaintenanceGate", () => {
  afterEach(() => {
    setMaintenanceStatus({ on: false, since: null });
    auth.email = null;
    auth.loading = false;
    location.pathname = "/stages";
    location.searchStr = "";
  });

  it("renders the app while maintenance is off", () => {
    renderGate();

    expect(screen.getByText("the app")).toBeInTheDocument();
    expect(
      screen.queryByText("MAINTENANCE.SCREEN.TITLE"),
    ).not.toBeInTheDocument();
  });

  it("replaces the app with the maintenance screen, login included, for a non-support user", () => {
    auth.email = "judge@k9x.test";
    setMaintenanceStatus({ on: true, since: null });
    renderGate();

    expect(screen.queryByText("the app")).not.toBeInTheDocument();
    expect(screen.getByText("MAINTENANCE.SCREEN.TITLE")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "GLOBAL.APP_LAYOUT.LOGIN" }),
    ).toBeEnabled();
  });

  it("refetches what failed once the support account is known in maintenance", () => {
    const invalidate = vi
      .spyOn(queryClient, "invalidateQueries")
      .mockResolvedValue(undefined);
    auth.email = SUPPORT_ACCOUNT_EMAIL;
    renderGate();
    expect(invalidate).not.toHaveBeenCalled();

    setMaintenanceStatus({ on: true, since: null });

    expect(invalidate).toHaveBeenCalledTimes(1);
    invalidate.mockRestore();
  });

  it("keeps the app for the support account", () => {
    auth.email = SUPPORT_ACCOUNT_EMAIL;
    setMaintenanceStatus({ on: true, since: null });
    renderGate();

    expect(screen.getByText("the app")).toBeInTheDocument();
  });

  it("lets the login callback through", () => {
    location.pathname = "/auth/callback";
    setMaintenanceStatus({ on: true, since: null });
    renderGate();

    expect(screen.getByText("the app")).toBeInTheDocument();
  });

  it("comes back to the app by itself when maintenance ends", () => {
    setMaintenanceStatus({ on: true, since: null });
    renderGate();
    expect(screen.getByText("MAINTENANCE.SCREEN.TITLE")).toBeInTheDocument();

    setMaintenanceStatus({ on: false, since: null });

    expect(screen.getByText("the app")).toBeInTheDocument();
  });
});
