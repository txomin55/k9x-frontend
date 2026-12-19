import { fetchUserIfAuthenticated } from "@/stores/auth/auth";
import {
  isMaintenanceOn,
  onMaintenanceChange,
  setMaintenanceStatus,
} from "@/stores/maintenance/maintenance";
import type { MaintenanceStatusDTO } from "@/stores/maintenance/maintenance.types";
import { rawRequest } from "@/utils/http/client";
import { queryClient } from "@/utils/http/query-client";

/**
 * Operator endpoints, deliberately left out of the OpenAPI contract (and so of `static/openapi.yaml`):
 * they are called by hand through `rawRequest`, which gives them the same base address, locale header and
 * bearer token (`/secured/` paths) as every other call.
 */
const MAINTENANCE_STATUS_PATH = "/maintenance";
const MAINTENANCE_ADMIN_PATH = "/secured/admin/maintenance";

/** How often the status is asked for again while maintenance is on, so the app comes back by itself. */
const MAINTENANCE_RECHECK_MS = 30_000;

/** Public, no token. */
const fetchMaintenanceStatus = () =>
  rawRequest<MaintenanceStatusDTO>({ path: MAINTENANCE_STATUS_PATH });

/**
 * Asks the backend for the status and stores it. Best-effort: a backend without the endpoint, or no
 * network, leaves the current state alone (the 503 detection in `rawRequest` still switches it on).
 */
const checkMaintenance = async () => {
  try {
    setMaintenanceStatus(await fetchMaintenanceStatus());
  } catch {
    // keep the state we have
  }
};

/** Only the support account may call it (403 otherwise). Switching off is what the banner's button does. */
const setMaintenance = async (on: boolean) => {
  const status = await rawRequest<MaintenanceStatusDTO>({
    body: { on },
    method: "PUT",
    path: MAINTENANCE_ADMIN_PATH,
  });
  setMaintenanceStatus(status);
  return status;
};

/** Back to the app: reload the profile a 503 may have left empty and refetch what failed meanwhile. */
const resumeAfterMaintenance = () => {
  void fetchUserIfAuthenticated(globalThis.location.pathname);
  void queryClient.invalidateQueries();
};

/**
 * Checks the status at startup and, while maintenance is on, every `MAINTENANCE_RECHECK_MS`. Returns the
 * cleanup for `onCleanup`.
 */
const setupMaintenanceWatch = () => {
  let timer: ReturnType<typeof setInterval> | undefined;

  const stopPolling = () => {
    if (timer === undefined) return;
    clearInterval(timer);
    timer = undefined;
  };

  const startPolling = () => {
    if (timer !== undefined) return;
    timer = setInterval(() => void checkMaintenance(), MAINTENANCE_RECHECK_MS);
  };

  const unsubscribe = onMaintenanceChange((on) => {
    if (on) {
      startPolling();
      return;
    }

    stopPolling();
    resumeAfterMaintenance();
  });

  if (isMaintenanceOn()) startPolling();
  void checkMaintenance();

  return () => {
    unsubscribe();
    stopPolling();
  };
};

export {
  MAINTENANCE_RECHECK_MS,
  checkMaintenance,
  fetchMaintenanceStatus,
  setMaintenance,
  setupMaintenanceWatch,
};
