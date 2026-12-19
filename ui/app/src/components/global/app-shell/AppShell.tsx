import { Link, MetaProvider } from "@solidjs/meta";
import { Outlet, useLocation } from "@tanstack/solid-router";
import { createEffect, onMount } from "solid-js";
import AppLayout from "@/components/global/app-shell/layout/AppLayout";
import TranslationsGate from "@/components/common/translations-gate/TranslationsGate";
import Toast from "@/components/global/toast/Toast";
import MaintenanceGate from "@/components/global/maintenance/MaintenanceGate";
import NotificationGuard from "@/providers/notifications/NotificationsInit";
import { resolveAppPath } from "@/utils/paths/app-paths";
import { warmOfflineBundleInBackground } from "@/utils/service-worker/offline_bundle/warmOfflineBundle";
import {
  enforceQuerySnapshotQuotas,
  pruneStaleQuerySnapshots,
} from "@/utils/local-first/query_snapshots/querySnapshotsStore";
import { prefetchCompetitions } from "@/services/secured/competition-crud/competitionCrud";
import {
  prefetchDogs,
  prefetchOwnedDogs,
} from "@/services/secured/dog-crud/dogCrud";
import { prefetchJudges } from "@/services/secured/judge-crud/judgeCrud";
import { prefetchCollections } from "@/services/secured/collection-crud/collectionCrud";
import { prefetchCountries } from "@/services/secured/country-crud/countryCrud";
import { prefetchBreeds } from "@/services/secured/breed-crud/breedCrud";
import {
  prefetchRankingIncludeBys,
  prefetchRankingGroupBys,
} from "@/services/secured/ranking-crud/rankingCrud";
import { useI18n } from "@/stores/i18n/i18n";
import { fetchUserIfAuthenticated, useAuthUser } from "@/stores/auth/auth";
import { initNetworkStore } from "@/stores/network/network";
import "./styles.css";

export default function AppShell() {
  const i18n = useI18n();
  const user = useAuthUser();

  const location = useLocation();

  onMount(async () => {
    initNetworkStore();

    await i18n.init();

    await fetchUserIfAuthenticated(location().pathname);

    if (user()) {
      warmOfflineBundleInBackground();
      void pruneStaleQuerySnapshots().then(enforceQuerySnapshotQuotas);
    }
  });

  createEffect(() => {
    if (user()) {
      if (user()?.organizer) {
        void prefetchCompetitions({
          refetchOnMount: false,
          gcTime: 2 * 60 * 1000,
        });
        void prefetchJudges({
          refetchOnMount: false,
          gcTime: 2 * 60 * 1000,
        });
        // Warms the ranking criteria into IndexedDB so the Rankings tab still has its selects offline.
        void prefetchRankingGroupBys({
          refetchOnMount: false,
          gcTime: 2 * 60 * 1000,
        });
        void prefetchRankingIncludeBys({
          refetchOnMount: false,
          gcTime: 2 * 60 * 1000,
        });
      }
      void prefetchDogs({
        refetchOnMount: false,
        gcTime: 2 * 60 * 1000,
      });
      void prefetchOwnedDogs({
        refetchOnMount: false,
        gcTime: 2 * 60 * 1000,
      });
      void prefetchCollections({
        refetchOnMount: false,
        gcTime: 2 * 60 * 1000,
      });
      void prefetchCountries({
        refetchOnMount: false,
        gcTime: 2 * 60 * 1000,
      });
      void prefetchBreeds({
        refetchOnMount: false,
        gcTime: 2 * 60 * 1000,
      });
    }
  });

  return (
    <MetaProvider>
      <Link rel="manifest" href={resolveAppPath("/manifest.webmanifest")} />
      <TranslationsGate>
        <MaintenanceGate>
          <NotificationGuard>
            <AppLayout>
              <div class="app-shell">
                <Outlet />
              </div>
              <Toast />
            </AppLayout>
          </NotificationGuard>
        </MaintenanceGate>
      </TranslationsGate>
    </MetaProvider>
  );
}
