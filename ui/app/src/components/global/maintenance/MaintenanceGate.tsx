import { createEffect, Match, on, Switch, type ParentProps } from "solid-js";
import MaintenanceScreen from "@/components/global/maintenance/MaintenanceScreen";
import { useMaintenanceView } from "@/components/global/maintenance/useMaintenanceView";
import { queryClient } from "@/utils/http/query-client";

/** Renders the app, or the maintenance screen in its place for everyone but the support account. */
export default function MaintenanceGate(props: ParentProps) {
  const view = useMaintenanceView();

  // The support account is only known once its profile loads: what was fetched before that, with a token
  // the backend did not recognise yet (one issued before a deploy), got the maintenance 503. Fetch it again.
  createEffect(
    on(
      view,
      (now, before) => {
        if (now === "support" && before !== undefined && before !== "support") {
          void queryClient.invalidateQueries();
        }
      },
      { defer: false },
    ),
  );

  return (
    <Switch fallback={props.children}>
      <Match when={view() === "blocked"}>
        <MaintenanceScreen />
      </Match>
      <Match when={view() === "pending"}>{null}</Match>
    </Switch>
  );
}
