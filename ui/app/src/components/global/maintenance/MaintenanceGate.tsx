import { Match, Switch, type ParentProps } from "solid-js";
import MaintenanceScreen from "@/components/global/maintenance/MaintenanceScreen";
import { useMaintenanceView } from "@/components/global/maintenance/useMaintenanceView";

/** Renders the app, or the maintenance screen in its place for everyone but the support account. */
export default function MaintenanceGate(props: ParentProps) {
  const view = useMaintenanceView();

  return (
    <Switch fallback={props.children}>
      <Match when={view() === "blocked"}>
        <MaintenanceScreen />
      </Match>
      <Match when={view() === "pending"}>{null}</Match>
    </Switch>
  );
}
