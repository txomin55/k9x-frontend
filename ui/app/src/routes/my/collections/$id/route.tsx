import { createFileRoute } from "@tanstack/solid-router";
import { For, Suspense } from "solid-js";
import {
  getCachedCollectionById,
  getCachedCollections,
  useCollections,
} from "@/services/secured/collection-crud/collectionCrud";
import ObdxCollectionDetail from "@/components/routes/my/collections/$id/obdx/ObdxCollectionDetail";
import Page from "@/components/common/page/Page";
import AtomSkeleton from "@lib/components/atoms/skeleton/AtomSkeleton";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import BreadcrumbInfoSlides from "@/components/common/breadcrumb-info/BreadcrumbInfoSlides";
import collectionDetail from "@/assets/breadcrumb-info/collection-detail.webp";
import collectionCardDialog from "@/assets/breadcrumb-info/collection-card-dialog.webp";
import collectionCardButtons from "@/assets/breadcrumb-info/collection-card-buttons.webp";
import "./styles.css";

function CollectionsListPrimer() {
  const collections = useCollections({
    refetchOnMount: !isOffline(),
    gcTime: 5 * 60 * 1000,
  });

  void collections.data;

  return null;
}

function CollectionDetailRoute() {
  return (
    <>
      <Suspense fallback={null}>
        <CollectionsListPrimer />
      </Suspense>
      <Suspense fallback={<CollectionDetailSkeleton />}>
        <ObdxCollectionDetail />
      </Suspense>
    </>
  );
}

function CollectionDetailSkeleton() {
  return (
    <Page>
      <div class="obdx-collection-detail__discipline">
        <AtomSkeleton
          variant="rectangular"
          width="var(--unit-6)"
          height="var(--unit-6)"
          radius="var(--radius-md)"
        />
        <AtomSkeleton width="14rem" />
      </div>

      <div class="obdx-collection-detail__competitor">
        <AtomSkeleton
          variant="rectangular"
          height="var(--unit-6)"
          radius="var(--radius-md)"
          style={{ flex: 1 }}
        />
        <AtomSkeleton
          variant="rectangular"
          width="var(--unit-6)"
          height="var(--unit-6)"
          radius="var(--radius-md)"
        />
        <AtomSkeleton
          variant="rectangular"
          width="var(--unit-6)"
          height="var(--unit-6)"
          radius="var(--radius-md)"
        />
      </div>

      <div
        class="collection-detail__exercises"
        style={{
          "--collection-detail-exercises-columns": "2fr repeat(3, 1.25fr)",
        }}
      >
        <div class="collection-detail__exercises--headers">
          <AtomSkeleton width="5rem" />
          <For each={Array.from({ length: 3 })}>
            {() => <AtomSkeleton width="4rem" />}
          </For>
        </div>
        <div class="collection-detail__exercises--rows">
          <For each={Array.from({ length: 6 })}>
            {() => (
              <div
                style={{
                  display: "grid",
                  "grid-template-columns":
                    "var(--collection-detail-exercises-columns)",
                  gap: "var(--unit-1)",
                  "align-items": "center",
                }}
              >
                <AtomSkeleton width="70%" />
                <For each={Array.from({ length: 3 })}>
                  {() => (
                    <AtomSkeleton
                      variant="rectangular"
                      height="var(--unit-5)"
                      radius="var(--radius-md)"
                    />
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      </div>
    </Page>
  );
}

type CollectionDetailSearch = {
  competitorId: string;
  judgesIds: string[];
};

function CollectionDetailBreadcrumbInfo() {
  return (
    <BreadcrumbInfoSlides
      slides={[
        [{ keys: ["MY.COLLECTIONS.DETAIL.BREADCRUMB_INFO"] }],
        [
          {
            keys: ["MY.COLLECTIONS.DETAIL.BREADCRUMB_INFO_2"],
            image: collectionDetail,
          },
        ],
        [
          {
            keys: ["MY.COLLECTIONS.DETAIL.BREADCRUMB_INFO_3"],
            image: collectionCardButtons,
          },
          {
            keys: ["MY.COLLECTIONS.DETAIL.BREADCRUMB_INFO_4"],
            image: collectionCardDialog,
          },
        ],
      ]}
    />
  );
}

export const Route = createFileRoute("/my/collections/$id")({
  component: CollectionDetailRoute,
  staticData: {
    breadcrumb: (match) => {
      const collection = getCachedCollections()?.find(
        (entry) => entry.eventId === match.params.id,
      );

      return (
        collection?.eventName ??
        getCachedCollectionById(match.params.id)?.eventName
      );
    },
    breadcrumbInfo: CollectionDetailBreadcrumbInfo,
  },
  validateSearch: (
    search: Record<string, string | number | string[]>,
  ): CollectionDetailSearch => {
    const validatedSearch: CollectionDetailSearch = {
      competitorId: "",
      judgesIds: [],
    };

    if (
      typeof search.competitorId === "string" ||
      typeof search.competitorId === "number"
    ) {
      validatedSearch.competitorId = String(search.competitorId);
    }

    if (Array.isArray(search.judgesIds)) {
      validatedSearch.judgesIds = search.judgesIds ?? [];
    }

    return validatedSearch;
  },
});
