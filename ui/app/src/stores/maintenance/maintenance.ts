import { AppRoutePath } from "@/components/global/app-shell/paths";
import type {
  MaintenanceState,
  MaintenanceStatusDTO,
  MaintenanceView,
} from "@/stores/maintenance/maintenance.types";
import { stripBasePath } from "@/utils/paths/app-paths";
import { createAppStore } from "@/utils/store/createAppStore";

/**
 * The only account that keeps using the app while maintenance is on. The backend enforces the same rule
 * (everyone else gets a 503); this is the single place the frontend knows it.
 */
const SUPPORT_ACCOUNT_EMAIL = "k9x.support@gmail.com";

const isSupportAccount = (email: string | null | undefined) =>
  typeof email === "string" &&
  email.trim().toLowerCase() === SUPPORT_ACCOUNT_EMAIL;

/** The body every API call answers with a 503 while maintenance is on: `{"error": "maintenance", "on": true}`. */
const isMaintenanceBody = (body: unknown) =>
  typeof body === "object" &&
  body !== null &&
  (body as { error?: unknown }).error === "maintenance";

const { getState, setState, store, useAppStore } =
  createAppStore<MaintenanceState>({ on: false, since: null });

const setMaintenanceStatus = (status: MaintenanceStatusDTO) => {
  setState(() => ({ on: status.on, since: status.on ? status.since : null }));
};

/** Called by the HTTP client when any request answers the maintenance 503. Keeps `since` if it is known. */
const reportMaintenance = () => {
  if (getState().on) return;
  setState(() => ({ on: true, since: null }));
};

const isMaintenanceOn = () => getState().on;

/** Subscribes to on/off changes only; returns the unsubscribe function. */
const onMaintenanceChange = (listener: (on: boolean) => void) => {
  let previous = getState().on;

  const subscription = store.subscribe(() => {
    const current = getState().on;
    if (current === previous) return;
    previous = current;
    listener(current);
  });

  return () => subscription.unsubscribe();
};

/**
 * The Google redirect lands on `/` with `?code=` and the app forwards it to `/auth/callback`: both must
 * render while maintenance is on, or the support account could never sign in.
 */
const isLoginFlowLocation = (pathname: string, search: string) => {
  const appPath = stripBasePath(pathname);

  if (appPath === AppRoutePath.AUTH_CALLBACK) return true;

  return (
    appPath === AppRoutePath.HOME && new URLSearchParams(search).has("code")
  );
};

const resolveMaintenanceView = ({
  authLoading,
  email,
  on,
  pathname,
  search,
}: {
  authLoading: boolean;
  email: string | null | undefined;
  on: boolean;
  pathname: string;
  search: string;
}): MaintenanceView => {
  if (!on) return "app";
  if (isSupportAccount(email)) return "support";
  if (isLoginFlowLocation(pathname, search)) return "app";
  if (authLoading) return "pending";

  return "blocked";
};

const useMaintenance = () => ({
  on: useAppStore((state) => state.on),
  since: useAppStore((state) => state.since),
});

export {
  SUPPORT_ACCOUNT_EMAIL,
  isLoginFlowLocation,
  isMaintenanceBody,
  isMaintenanceOn,
  isSupportAccount,
  onMaintenanceChange,
  reportMaintenance,
  resolveMaintenanceView,
  setMaintenanceStatus,
  useMaintenance,
};
