import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createSignal, Show, Suspense } from "solid-js";
import CardListSkeleton from "@/components/common/card-list-skeleton/CardListSkeleton";
import CountryFilter from "@/components/common/country-filter/CountryFilter";
import NameFilter from "@/components/common/name-filter/NameFilter";
import CollapsibleFilters, {
  countryFilterChip,
  textFilterChip,
} from "@/components/common/collapsible-filters/CollapsibleFilters";
import Page from "@/components/common/page/Page";
import PageSeo from "@/components/common/page-seo/PageSeo";
import VirtualCardGrid from "@/components/common/virtual-card-grid/VirtualCardGrid";
import PublicDogCard from "@/components/routes/dogs/dog-card/PublicDogCard";
import {
  loadMorePublicDogs,
  publicDogsPages,
  usePublicDogs,
} from "@/services/fetch-dogs/fetchDogs";
import { useI18n } from "@/stores/i18n/i18n";
import { useDebouncedValue } from "@/utils/debounce/useDebouncedValue";
import { useFillRemainingHeight } from "@/utils/layout/useFillRemainingHeight";
import { useSearchParam } from "@/utils/search-params/useSearchParam";
import "./styles.css";

const ROW_MIN_WIDTH_PX = 480;
const ROW_HEIGHT_PX = 64;
const ROW_GAP_PX = 4;
// Short fragments match half the directory, so the search waits until the text says something.
const MIN_SEARCH_LENGTH = 3;

export const Route = createFileRoute("/dogs/")({
  component: PublicDogsRoute,
});

function PublicDogsRoute() {
  return (
    <Suspense
      fallback={
        <Page>
          <div class="public-dogs card-list">
            <CardListSkeleton count={6} />
          </div>
        </Page>
      }
    >
      <PublicDogsPage />
    </Suspense>
  );
}

function PublicDogsPage() {
  const i18n = useI18n();
  const navigate = useNavigate();
  const listFill = useFillRemainingHeight();

  const [nameFilter, setNameFilter] = createSignal("");
  const [handlerFilter, setHandlerFilter] = createSignal("");
  const [countryFilter, setCountryFilter] = useSearchParam("country", "");

  // The text filters travel in the request, so they only reach the query once the typing settles, and
  // only once they are long enough to narrow anything down.
  const debouncedName = useDebouncedValue(() => nameFilter().trim());
  const debouncedHandler = useDebouncedValue(() => handlerFilter().trim());
  const longEnough = (value: string) =>
    value.length >= MIN_SEARCH_LENGTH ? value : "";

  const search = () => ({
    name: longEnough(debouncedName()),
    handler: longEnough(debouncedHandler()),
    country: countryFilter(),
  });

  const dogsQuery = usePublicDogs(search);
  const dogs = () => dogsQuery.data ?? [];

  /**
   * "Nothing matches" is only true once the request is done. The data proxy collapses "still loading" and
   * "really empty" into the same empty list, so an empty one only means empty when nothing is in flight —
   * and on the first tick the query is pending with the fetch not even started, so `isFetching` alone
   * would let the label through for a frame.
   */
  const isResolved = () => !dogsQuery.isPending && !dogsQuery.isFetching;

  const hasMore = () => publicDogsPages.hasMore();
  const isLoadingMore = () => publicDogsPages.state().isLoadingMore;

  const listContent = () => (
    <div ref={listFill.ref}>
      <VirtualCardGrid
        class="public-dogs"
        items={dogs()}
        height={listFill.height()}
        minColumnWidth={ROW_MIN_WIDTH_PX}
        rowHeight={ROW_HEIGHT_PX}
        gap={ROW_GAP_PX}
        hasMore={hasMore()}
        isLoadingMore={isLoadingMore()}
        onLoadMore={() => void loadMorePublicDogs(search())}
        loadingMoreMessage={i18n.t("DOGS.INDEX.LOADING_MORE")}
      >
        {(dog) => (
          <PublicDogCard
            dog={dog}
            onSeeDetails={() =>
              void navigate({
                to: "/dogs/$identification",
                params: { identification: dog.identification },
              })
            }
          />
        )}
      </VirtualCardGrid>
    </div>
  );

  return (
    <Page>
      <PageSeo
        title={i18n.t("DOGS.INDEX.META_TITLE")}
        description={i18n.t("DOGS.INDEX.META_DESCRIPTION")}
      />
      <CollapsibleFilters
        class="public-dogs__filters"
        active={[
          textFilterChip(nameFilter()),
          textFilterChip(handlerFilter()),
          countryFilterChip(countryFilter()),
        ]}
      >
        <NameFilter
          label={i18n.t("DOGS.INDEX.NAME_FILTER")}
          value={nameFilter()}
          onChange={setNameFilter}
        />
        <NameFilter
          label={i18n.t("DOGS.INDEX.HANDLER_FILTER")}
          value={handlerFilter()}
          onChange={setHandlerFilter}
        />
        <CountryFilter value={countryFilter()} onChange={setCountryFilter} />
      </CollapsibleFilters>

      {/* Dogs first: a background refetch must not pull the skeleton over a list that is already on
          screen. A later search keeps the previous results, so only the very first load has nothing to
          show and gets the skeleton. */}
      <Show
        when={dogs().length || isResolved()}
        fallback={
          <div class="public-dogs card-list">
            <CardListSkeleton count={6} />
          </div>
        }
      >
        <Show
          when={dogs().length}
          fallback={
            <p class="public-dogs__empty">{i18n.t("DOGS.INDEX.NO_DOGS")}</p>
          }
        >
          {listContent()}
        </Show>
      </Show>
    </Page>
  );
}
