import { QueryClientProvider } from "@tanstack/solid-query";
import { RouterProvider } from "@tanstack/solid-router";
import { onCleanup, onMount } from "solid-js";
import { router } from "@/router";
import { setupMaintenanceWatch } from "@/services/maintenance/maintenance";
import { refetchNotificationsIfStale } from "@/services/secured/notifications/notifications";
import { setupPendingTasksProcessing } from "@/utils/local-first/pending_tasks/pendingTasksRunner";
import {
  queryClient,
  setupQueryRefetchOnReconnect,
} from "@/utils/http/query-client";
import "@lib/assets/styles/index.css";
import "@/assets/styles/list-table.css";
import "@/assets/styles/floating-actions.css";

export default function App() {
  onMount(() => {
    const cleanupPendingTasksProcessing = setupPendingTasksProcessing();
    const cleanupQueryRefetchOnReconnect = setupQueryRefetchOnReconnect();
    const unsubscribeNavigationRefetch = router.subscribe("onResolved", () => {
      void refetchNotificationsIfStale();
    });
    const cleanupMaintenanceWatch = setupMaintenanceWatch();
    onCleanup(cleanupPendingTasksProcessing);
    onCleanup(cleanupMaintenanceWatch);
    onCleanup(cleanupQueryRefetchOnReconnect);
    onCleanup(unsubscribeNavigationRefetch);
  });

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
