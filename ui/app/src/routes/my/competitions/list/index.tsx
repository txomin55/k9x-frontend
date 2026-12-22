import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createMemo, createSignal, For, Show, Suspense } from "solid-js";
import CardListSkeleton from "@/components/common/card-list-skeleton/CardListSkeleton";
import FloatingToggleCircle from "@/components/common/floating-toggle-circle/FloatingToggleCircle";
import NameFilter from "@/components/common/name-filter/NameFilter";
import CollapsibleFilters, {
  countryFilterChip,
  textFilterChip,
} from "@/components/common/collapsible-filters/CollapsibleFilters";
import CountryFilter, {
  ANY_COUNTRY,
} from "@/components/common/country-filter/CountryFilter";
import Page from "@/components/common/page/Page";
import AtomCheckbox from "@lib/components/atoms/checkbox/AtomCheckbox";
import CompetitionCard from "@/components/routes/my/competitions/list/competition-card/CompetitionCard";
import {
  useCompetitions,
  useCompetitionsByCountry,
} from "@/services/secured/competition-crud/competitionCrud";
import { useAuthUser } from "@/stores/auth/auth";
import { COMPETITION_STATUS } from "@/utils/competition";
import { useI18n } from "@/stores/i18n/i18n";
import { buildNameMatcher, isSameCountry } from "@/utils/filter/nameFilter";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import { useSearchParam } from "@/utils/search-params/useSearchParam";
import "./styles.css";

export const Route = createFileRoute("/my/competitions/list/")({
  component: MyCompetitionsRoute,
});

function MyCompetitionsRoute() {
  return (
    <Suspense
      fallback={
        <Page>
          <div class="dense-row-list">
            <CardListSkeleton count={4} />
          </div>
        </Page>
      }
    >
      <MyCompetitionsIndexPage />
    </Suspense>
  );
}

function MyCompetitionsIndexPage() {
  const navigate = useNavigate();
  const i18n = useI18n();
  const user = useAuthUser();
  const fetchedCompetitions = useCompetitions({
    refetchOnMount: !isOffline(),
    gcTime: 2 * 60 * 1000,
    enabled: () => Boolean(user()),
  });
  const [nameFilter, setNameFilter] = createSignal("");
  const [countryFilter, setCountryFilter] = useSearchParam(
    "country",
    ANY_COUNTRY,
  );
  // Finished competitions are hidden unless asked for: seeing them has to be a deliberate choice.
  const [finishedFilter, setFinishedFilter] = useSearchParam("finished", "");
  const showFinished = () => finishedFilter() === "true";

  // The country travels in the request; the name is still matched here, over what came back.
  const competitionsByCountry = useCompetitionsByCountry(countryFilter);
  const listedCompetitions = () =>
    (countryFilter() ? competitionsByCountry.data : fetchedCompetitions.data) ??
    [];

  const filteredCompetitions = createMemo(() => {
    const matches = buildNameMatcher(nameFilter());
    const country = countryFilter();

    return listedCompetitions().filter(
      (competition) =>
        matches(competition.name) &&
        isSameCountry(competition.country, country) &&
        (showFinished() || competition.status !== COMPETITION_STATUS.FINISHED),
    );
  });

  const listContent = () => (
    <div class="dense-row-list">
      <For each={filteredCompetitions()}>
        {(competition) => (
          <CompetitionCard
            id={competition.id}
            status={competition.status}
            name={competition.name}
            country={competition.country}
            stages={competition.stages}
            address={competition?.address}
            extraction={competition.extraction}
          />
        )}
      </For>
    </div>
  );

  return (
    <Page>
      <Show
        when={
          fetchedCompetitions.data?.length ||
          (!fetchedCompetitions.isPending && !fetchedCompetitions.isFetching)
        }
        fallback={<CardListSkeleton count={4} />}
      >
        <Show
          when={fetchedCompetitions.data?.length}
          fallback={
            <span>{i18n.t("MY.COMPETITIONS.LIST.NO_COMPETITIONS")}</span>
          }
        >
          <CollapsibleFilters
            class="competitions-list__filters"
            active={[
              textFilterChip(nameFilter()),
              countryFilterChip(countryFilter()),
              showFinished() && i18n.t("MY.COMPETITIONS.LIST.SHOW_FINISHED"),
            ]}
          >
            <NameFilter
              label={i18n.t("MY.COMPETITIONS.LIST.NAME_FILTER")}
              value={nameFilter()}
              onChange={setNameFilter}
            />
            <CountryFilter
              value={countryFilter()}
              onChange={setCountryFilter}
            />
            <AtomCheckbox
              label={i18n.t("MY.COMPETITIONS.LIST.SHOW_FINISHED")}
              checked={showFinished()}
              setChecked={(checked) => setFinishedFilter(checked ? "true" : "")}
            />
          </CollapsibleFilters>
          <Show
            when={filteredCompetitions().length}
            fallback={<p>{i18n.t("COMMON.NAME_FILTER.NO_MATCHES")}</p>}
          >
            {listContent()}
          </Show>
        </Show>
      </Show>
      <FloatingToggleCircle
        onClick={() =>
          navigate({
            to: "/my/competitions/$id",
            params: { id: "new" },
          })
        }
        nonToggledText="+"
      />
    </Page>
  );
}
