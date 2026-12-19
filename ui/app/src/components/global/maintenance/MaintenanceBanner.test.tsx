import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import MaintenanceBanner from "@/components/global/maintenance/MaintenanceBanner";

const setMaintenance = vi.hoisted(() => vi.fn());

vi.mock("@/services/maintenance/maintenance", () => ({ setMaintenance }));

vi.mock("@/stores/i18n/i18n", () => ({
  getCurrentLocale: () => "en",
  useI18n: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options?.message ? `${key}: ${options.message}` : key,
  }),
}));

const deferred = () => {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, reject, resolve };
};

const restoreButton = () =>
  screen.getByRole("button", { name: /MAINTENANCE\.BANNER\.RESTOR/ });

describe("MaintenanceBanner", () => {
  afterEach(() => {
    setMaintenance.mockReset();
  });

  it("says who sees what and offers to restore", () => {
    render(() => <MaintenanceBanner />);

    expect(screen.getByText("MAINTENANCE.BANNER.MESSAGE")).toBeInTheDocument();
    expect(restoreButton()).toHaveTextContent("MAINTENANCE.BANNER.RESTORE");
    expect(restoreButton()).toBeEnabled();
  });

  it("disables the button and says so while the request runs", async () => {
    const request = deferred();
    setMaintenance.mockReturnValueOnce(request.promise);
    render(() => <MaintenanceBanner />);

    fireEvent.click(restoreButton());

    expect(setMaintenance).toHaveBeenCalledWith(false);
    expect(restoreButton()).toBeDisabled();
    expect(restoreButton()).toHaveTextContent("MAINTENANCE.BANNER.RESTORING");

    fireEvent.click(restoreButton());
    expect(setMaintenance).toHaveBeenCalledTimes(1);

    request.resolve();
    await vi.waitFor(() => expect(restoreButton()).toBeEnabled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the error next to the button and lets it be retried", async () => {
    setMaintenance.mockRejectedValueOnce(new Error("Forbidden"));
    render(() => <MaintenanceBanner />);

    fireEvent.click(restoreButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "MAINTENANCE.BANNER.RESTORE_ERROR: Forbidden",
    );
    expect(restoreButton()).toBeEnabled();
    expect(restoreButton()).toHaveTextContent("MAINTENANCE.BANNER.RESTORE");

    setMaintenance.mockResolvedValueOnce({ on: false, since: null });
    fireEvent.click(restoreButton());
    await vi.waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });
});
