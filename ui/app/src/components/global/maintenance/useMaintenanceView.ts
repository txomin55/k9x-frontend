import { useLocation } from "@tanstack/solid-router";
import { useAuthLoading, useAuthUser } from "@/stores/auth/auth";
import {
  resolveMaintenanceView,
  useMaintenance,
} from "@/stores/maintenance/maintenance";

/** Reactive `MaintenanceView` for the current session and route; the rules live in `resolveMaintenanceView`. */
export const useMaintenanceView = () => {
  const maintenance = useMaintenance();
  const user = useAuthUser();
  const authLoading = useAuthLoading();
  const location = useLocation();

  return () =>
    resolveMaintenanceView({
      authLoading: authLoading(),
      email: user()?.email,
      on: maintenance.on(),
      pathname: location().pathname,
      search: location().searchStr,
    });
};
