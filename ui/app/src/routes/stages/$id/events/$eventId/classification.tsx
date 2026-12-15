import { createFileRoute, Link, useParams } from "@tanstack/solid-router";
import { useEventClassification } from "@/services/fetch-stages/fetchStages";
import type {
  StageEventClassificationItemResponseDTO,
  StageEventClassificationResponseDTO,
} from "@/services/fetch-stages/fetchStages.types";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
} from "solid-js";
import AtomButton from "@lib/components/atoms/button/AtomButton";
import AtomCollapsible from "@lib/components/atoms/collapsible/AtomCollapsible";
import EventRankingsLink from "@/components/routes/stages/event-rankings-link/EventRankingsLink";
import Card from "@lib/components/molecules/card/Card";
import AtomSkeleton from "@lib/components/atoms/skeleton/AtomSkeleton";
import ObdxClassificationRow from "@/components/routes/stages/$id/events/$eventId/obdx/ObdxClassificationRow";
import PositionMedal from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/position-medal/PositionMedal";
import ObdxClassificationContent from "@/components/routes/stages/$id/events/$eventId/obdx/ObdxClassificationContent";
import ObdxExerciseSquares from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/ObdxExerciseSquares";
import {
  hasScoreDetail,
  isLive,
  judgeInitials,
  positionTrend,
  type TrendDirection,
} from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/classificationCard.utils";
import AtomTable, {
  type ColumnDef,
} from "@lib/components/atoms/table/AtomTable";
import { AtomSegmentedControl } from "@lib/components/atoms/segmented-control/AtomSegmentedControl";
import type { AtomComboboxOption } from "@lib/components/atoms/combobox/AtomCombobox";
import type { AtomSelectOption } from "@lib/components/atoms/select/AtomSelect";
import ClassificationFilters from "@/components/routes/stages/$id/events/$eventId/classification-filters/ClassificationFilters";
import PageSeo from "@/components/common/page-seo/PageSeo";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import DisciplineIcon from "@/components/common/discipline-icon/DisciplineIcon";
import RankBadge from "@/components/common/rank-badge/RankBadge";
import ExtractionSourceBanner from "@/components/common/extraction-source-banner/ExtractionSourceBanner";
import BihIndicator from "@/components/common/bih-indicator/BihIndicator";
import ReserveIndicator from "@/components/common/reserve-indicator/ReserveIndicator";
import NotCompetingIndicator from "@/components/common/not-competing-indicator/NotCompetingIndicator";
import AwardBadges from "@/components/common/award-badges/AwardBadges";
import RotateDeviceHint from "@/components/common/rotate-device-hint/RotateDeviceHint";
import PinButton from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/pin-button/PinButton";
import { useI18n } from "@/stores/i18n/i18n";
import {
  useSearchParam,
  useSearchParamList,
} from "@/utils/search-params/useSearchParam";
import { useDeviceType } from "@/utils/media-query/useDeviceType";
import { formatDateTime } from "@/utils/date";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import "./styles.css";
import { judgeDisplayName } from "@/utils/judge";

const PINNED_VISIBLE_ROWS = 3;
const PINNED_MAX_VIEWPORT_SHARE = 0.35;

const fitPinnedRows = (list: HTMLDivElement) => {
  const update = () => {
    const rows = Array.from(list.children).slice(
      0,
      PINNED_VISIBLE_ROWS,
    ) as HTMLElement[];
    const bottoms = rows.map((row) => row.offsetTop + row.offsetHeight);
    const cap = window.innerHeight * PINNED_MAX_VIEWPORT_SHARE;
    const fitting = bottoms.filter((bottom) => bottom <= cap);
    const height = fitting.at(-1) ?? bottoms[0];
    if (
      height === undefined ||
      (list.children.length <= PINNED_VISIBLE_ROWS &&
        fitting.length === rows.length)
    ) {
      list.style.removeProperty("--pinned-rows-height");
      return;
    }
    list.style.setProperty("--pinned-rows-height", `${height}px`);
  };
  const resizeObserver = new ResizeObserver(update);
  const observeRows = () => {
    resizeObserver.disconnect();
    for (const row of list.children) resizeObserver.observe(row);
    update();
  };
  const mutationObserver = new MutationObserver(observeRows);
  mutationObserver.observe(list, { childList: true });
  observeRows();
  onCleanup(() => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
  });
};

export const Route = createFileRoute(
  "/stages/$id/events/$eventId/classification",
)({
  component: EventClassificationPage,
});

const CONTROLS_KEYS = {
  LIST: "LIST",
  TABLE: "TABLE",
};

const CLASSIFICATION_SORTS = {
  SCORE: "SCORE",
  START_ORDER: "START_ORDER",
};

function ClassificationSkeleton() {
  return (
    <div class="page classification">
      <div class="classification__header">
        <AtomSkeleton width="12rem" height="var(--text-caption-lg)" />
        <div class="classification__header--info">
          <div
            style={{
              display: "flex",
              gap: "var(--unit-05)",
              "align-items": "center",
            }}
          >
            <AtomSkeleton
              variant="rectangular"
              width="var(--unit-5)"
              height="var(--unit-5)"
              radius="var(--radius-md)"
            />
            <AtomSkeleton width="8rem" />
          </div>
          <div
            style={{
              display: "flex",
              "flex-direction": "column",
              gap: "var(--unit-025)",
            }}
          >
            <AtomSkeleton width="5rem" />
            <AtomSkeleton width="7rem" />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "var(--unit-1)" }}>
        <AtomSkeleton
          variant="rectangular"
          width="4rem"
          height="var(--unit-4)"
          radius="var(--radius-md)"
        />
        <AtomSkeleton
          variant="rectangular"
          width="5rem"
          height="var(--unit-4)"
          radius="var(--radius-md)"
        />
      </div>

      <div class="obdx-clf__list">
        <For each={Array.from({ length: 6 })}>
          {() => (
            <Card
              topLeft={
                <div
                  style={{
                    display: "flex",
                    gap: "var(--unit-1)",
                    "align-items": "center",
                  }}
                >
                  <AtomSkeleton
                    variant="circular"
                    width="var(--unit-6)"
                    height="var(--unit-6)"
                  />
                  <div
                    style={{
                      display: "flex",
                      "flex-direction": "column",
                      gap: "var(--unit-025)",
                    }}
                  >
                    <AtomSkeleton width="8rem" />
                    <AtomSkeleton width="5rem" />
                  </div>
                </div>
              }
              topRight={
                <AtomSkeleton
                  variant="rectangular"
                  width="var(--unit-5)"
                  height="var(--unit-5)"
                  radius="var(--radius-md)"
                />
              }
              content={
                <AtomSkeleton
                  variant="rectangular"
                  height="var(--unit-5)"
                  radius="var(--radius-md)"
                />
              }
            />
          )}
        </For>
      </div>
    </div>
  );
}

function EventClassificationPage() {
  const { t } = useI18n();
  const params = useParams({
    from: "/stages/$id/events/$eventId/classification",
  });

  const classificationQuery = useEventClassification(
    params().id,
    params().eventId,
    {
      refetchOnMount: !isOffline(),
      gcTime: 5 * 60 * 1000,
    },
  );

  const [clfData, setClfData] =
    createSignal<StageEventClassificationResponseDTO>();
  const metaTitle = createMemo(() => {
    const name = clfData()?.event?.name;
    return name
      ? t("STAGES.CLASSIFICATION.META_TITLE", { name })
      : t("STAGES.INDEX.META_TITLE");
  });
  const metaDescription = createMemo(() => {
    const name = clfData()?.event?.name;
    return name
      ? t("STAGES.CLASSIFICATION.META_DESCRIPTION", { name })
      : undefined;
  });
  const activeScroller = () => {
    const list = scrollEl();
    if (list?.isConnected) return list;
    return (
      tableEl()?.querySelector<HTMLElement>(".atom-table__scroller") ??
      undefined
    );
  };
  createEffect(() => {
    const data = classificationQuery.data;
    if (!data) return;
    const el = activeScroller();
    const prevScroll = el?.scrollTop ?? 0;
    setClfData(data);
    if (el && prevScroll) {
      const restore = () => {
        el.scrollTop = prevScroll;
      };
      restore();
      requestAnimationFrame(restore);
    }
  });

  const [scrollEl, setScrollEl] = createSignal<HTMLDivElement>();
  const [tableEl, setTableEl] = createSignal<HTMLDivElement>();
  const competitors = createMemo(() => clfData()?.obdx?.competitors ?? []);

  const [competitorFilterIds, setCompetitorFilterIds] =
    useSearchParamList("competitors");
  const competitorFilterIdSet = createMemo(
    () => new Set(competitorFilterIds()),
  );

  const competitorOptions = createMemo<AtomComboboxOption[]>(() =>
    competitors().map((competitor) => ({
      label: competitor.dog.name,
      value: competitor.dog.id,
      caption: `#${competitor.competitorNumber} · ${competitor.handler}`,
      searchText: `${competitor.dog.name} ${competitor.handler} ${competitor.competitorNumber}`,
    })),
  );

  const selectedCompetitorOptions = createMemo(() =>
    competitorOptions().filter((option) =>
      competitorFilterIdSet().has(option.value),
    ),
  );

  const filteredCompetitors = createMemo(() => {
    const ids = competitorFilterIdSet();
    if (!ids.size) return competitors();
    return competitors().filter((competitor) => ids.has(competitor.dog.id));
  });

  const [sortValue, setSortValue] = useSearchParam(
    "sort",
    CLASSIFICATION_SORTS.SCORE,
  );

  const sortOptions = createMemo<AtomSelectOption[]>(() => [
    {
      label: t("STAGES.CLASSIFICATION.SORT_BY_SCORE"),
      value: CLASSIFICATION_SORTS.SCORE,
    },
    {
      label: t("STAGES.CLASSIFICATION.SORT_BY_START_ORDER"),
      value: CLASSIFICATION_SORTS.START_ORDER,
    },
  ]);

  const selectedSortOption = createMemo(
    () =>
      sortOptions().find((option) => option.value === sortValue()) ??
      sortOptions()[0],
  );

  /** Sorting is applied on top of the competitor filter, so both work together. */
  const sortedCompetitors = createMemo(() => {
    const list = filteredCompetitors();
    if (sortValue() !== CLASSIFICATION_SORTS.START_ORDER) return list;
    return [...list].sort(
      (first, second) => first.startOrder - second.startOrder,
    );
  });

  let previousPositions = new Map<string, number>();
  let previousTrends = new Map<string, TrendDirection>();
  const [trends, setTrends] = createSignal<Map<string, TrendDirection>>(
    new Map(),
  );

  createEffect(() => {
    const list = competitors();
    if (!list.length) return;
    const nextTrends = new Map<string, TrendDirection>();
    const nextPositions = new Map<string, number>();
    for (const competitor of list) {
      const id = competitor.dog.id;
      const previousPosition = previousPositions.get(id);
      const positionChanged =
        previousPosition !== undefined &&
        previousPosition !== competitor.position;
      nextTrends.set(
        id,
        positionChanged
          ? positionTrend(previousPosition, competitor.position)
          : (previousTrends.get(id) ?? "same"),
      );
      nextPositions.set(id, competitor.position);
    }
    setTrends(nextTrends);
    previousPositions = nextPositions;
    previousTrends = nextTrends;
  });

  const liveIds = createMemo(() => {
    const ids = new Set<string>();
    for (const competitor of competitors()) {
      if (isLive(competitor.status)) ids.add(competitor.dog.id);
    }
    return ids;
  });

  const [pinnedList, setPinnedList] = useSearchParamList("pinned");
  const pinnedIds = createMemo(() => new Set(pinnedList()));

  const isPinned = (id: string) => liveIds().has(id) || pinnedIds().has(id);

  const togglePin = (id: string) => {
    if (liveIds().has(id)) return;
    const next = new Set(pinnedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPinnedList([...next]);
  };

  const pinnedCompetitors = createMemo(() =>
    competitors().filter((competitor) => isPinned(competitor.dog.id)),
  );

  const [openIds, setOpenIds] = createSignal<Set<string>>(new Set());

  const isOpen = (id: string) => openIds().has(id);

  const setOpen = (id: string, open: boolean) => {
    const next = new Set(openIds());
    if (open) next.add(id);
    else next.delete(id);
    setOpenIds(next);
  };

  const expandedState = createMemo<Record<string, boolean>>(() => {
    const record: Record<string, boolean> = {};
    for (const id of openIds()) record[id] = true;
    return record;
  });

  const [pinnedOpenIds, setPinnedOpenIds] = createSignal<Set<string>>(
    new Set(),
  );

  const [pinnedCollapsed, setPinnedCollapsed] = createSignal(false);

  const isPinnedOpen = (id: string) => pinnedOpenIds().has(id);

  const setPinnedOpen = (id: string, open: boolean) => {
    const next = new Set(pinnedOpenIds());
    if (open) next.add(id);
    else next.delete(id);
    setPinnedOpenIds(next);
  };

  const handleExpandedChange = (
    updater: Record<string, boolean> | ((old: any) => any) | boolean,
  ) => {
    const next =
      typeof updater === "function" ? updater(expandedState()) : updater;
    const ids = new Set<string>();
    if (next && typeof next === "object") {
      for (const [id, value] of Object.entries(next)) {
        if (value) ids.add(id);
      }
    }
    setOpenIds(ids);
  };

  const columns = createMemo<
    ColumnDef<StageEventClassificationItemResponseDTO>[]
  >(() => [
    {
      accessorKey: "position",
      header: t("STAGES.CLASSIFICATION.POSITION"),
      cell: (info) => {
        const position = info.getValue<number>();
        return (
          <div class="obdx-clf-table__position">
            <span class="text-caption-md">{position}</span>
            <Show when={position <= 3}>
              <PositionMedal position={position as 1 | 2 | 3} />
            </Show>
          </div>
        );
      },
    },
    {
      id: "country_dog",
      accessorFn: (stage) => stage,
      header: t("STAGES.CLASSIFICATION.DOG"),
      enableSorting: false,
      cell: (info) => {
        const row = info.getValue<StageEventClassificationItemResponseDTO>();
        return (
          <div class="obdx-clf-table__dog">
            <span class="obdx-clf-table__dog-name">
              <CountryFlag country={row.country.id} />
              <Link
                class="list-table__link"
                to="/dogs/$identification"
                params={{ identification: row.dog.id }}
              >
                {row.dog.name}
              </Link>
              <Show when={row.bih}>
                <BihIndicator />
              </Show>
              <Show when={row.reserve}>
                <ReserveIndicator />
              </Show>
              <Show when={row.notCompeting}>
                <NotCompetingIndicator />
              </Show>
              <AwardBadges awards={row.awards} />
            </span>
            <Show when={row.handler}>
              <span class="obdx-clf-table__handler text-caption-md">
                {row.handler}
              </span>
            </Show>
          </div>
        );
      },
    },
    {
      id: "scores",
      accessorFn: (stage) => stage,
      header: () => (
        <div class="obdx-clf-table__scores">
          {t("STAGES.CLASSIFICATION.SCORES")}
        </div>
      ),
      enableSorting: false,
      cell: (info) => {
        const row = info.getValue<StageEventClassificationItemResponseDTO>();
        return (
          <div class="obdx-clf-table__scores">
            <ObdxExerciseSquares exercises={row.exercises} />
          </div>
        );
      },
    },
    {
      accessorKey: "totalScore",
      header: t("STAGES.CLASSIFICATION.TOTAL"),
      cell: (info) => (
        <span class="obdx-clf-table__total text-heading-xs">
          {info.getValue<number>() ?? "-"}
          <Show when={info.row.original.qualification}>
            <span class="obdx-clf__qualification text-caption-sm">
              {info.row.original.qualification}
            </span>
          </Show>
        </span>
      ),
    },
    {
      id: "pin",
      header: () => null,
      enableSorting: false,
      cell: (info) => (
        <PinButton
          pinned={isPinned(info.row.original.dog.id)}
          disabled={liveIds().has(info.row.original.dog.id)}
          onToggle={() => togglePin(info.row.original.dog.id)}
        />
      ),
    },
    {
      id: "expander",
      header: () => null,
      enableSorting: false,
      cell: (info) => (
        <Show when={info.row.getCanExpand()}>
          <button
            type="button"
            class="obdx-clf-table__expander"
            aria-label={
              info.row.getIsExpanded()
                ? t("STAGES.CLASSIFICATION_CARD.CLOSE")
                : t("STAGES.CLASSIFICATION_CARD.SEE_DETAIL")
            }
            aria-expanded={info.row.getIsExpanded()}
            onClick={info.row.getToggleExpandedHandler()}
          >
            {info.row.getIsExpanded() ? "▾" : "▸"}
          </button>
        </Show>
      ),
    },
  ]);

  const listContent = () => (
    <div ref={setScrollEl} class="obdx-clf__list">
      <For each={sortedCompetitors()}>
        {(item) => (
          <ObdxClassificationRow
            competitor={item}
            trend={trends().get(item.dog.id)}
            pinned={isPinned(item.dog.id)}
            pinDisabled={liveIds().has(item.dog.id)}
            onTogglePin={() => togglePin(item.dog.id)}
            open={isOpen(item.dog.id)}
            onOpenChange={(open) => setOpen(item.dog.id, open)}
            showScores
          />
        )}
      </For>
    </div>
  );

  const tableContent = () => (
    <div ref={setTableEl} class="obdx-clf-table">
      <AtomTable<StageEventClassificationItemResponseDTO>
        data={sortedCompetitors()}
        columns={columns()}
        getRowCanExpand={(row) => hasScoreDetail(row.original)}
        expandOnRowClick
        getRowId={(row) => row.dog.id}
        expanded={expandedState()}
        onExpandedChange={handleExpandedChange}
        renderSubComponent={(row) => (
          <ObdxClassificationContent
            competitor={row.original}
            open={isOpen(row.original.dog.id)}
            onOpenChange={(open) => setOpen(row.original.dog.id, open)}
            hideSquaresTotal
            inlineDetail
          />
        )}
      />
    </div>
  );

  const [controlValue, setControlValue] = useSearchParam(
    "view",
    CONTROLS_KEYS.LIST,
  );

  const device = useDeviceType();
  const isMobile = () => device() === "mobile";

  const classificationControls = createMemo(() => [
    {
      value: CONTROLS_KEYS.LIST,
      text: t("STAGES.CLASSIFICATION.LIST"),
      content: listContent,
    },
    {
      value: CONTROLS_KEYS.TABLE,
      text: t("STAGES.CLASSIFICATION.TABLE"),
      content: tableContent,
    },
  ]);

  return (
    <>
      <PageSeo title={metaTitle()} description={metaDescription()} />
      <Show
        when={clfData()}
        fallback={
          <Show
            when={classificationQuery.isError}
            fallback={<ClassificationSkeleton />}
          >
            <div class="page classification">
              <div class="classification__error">
                <span>{t("STAGES.CLASSIFICATION.ERROR")}</span>
                <AtomButton onClick={() => classificationQuery.refetch()}>
                  {t("STAGES.CLASSIFICATION.RETRY")}
                </AtomButton>
              </div>
            </div>
          </Show>
        }
      >
        {(classification) => {
          const disciplineBlock = () => (
            <div class="classification__discipline">
              <DisciplineIcon disciplineId={classification().discipline.id} />
              <span class="text-caption-md">
                {classification().configuration.name}
              </span>
            </div>
          );

          const configurationRow = () => (
            <div class="classification__config-row">
              {disciplineBlock()}
              <EventRankingsLink
                stageId={params().id}
                eventId={params().eventId}
              />
            </div>
          );

          const lastUpdatedBlock = () => (
            <Show when={classification().lastUpdated}>
              {(lastUpdated) => (
                <div class="classification__last-updated">
                  <span class="text-caption-sm">
                    {t("STAGES.CLASSIFICATION.LAST_UPDATED")}
                  </span>
                  <span class="text-caption-md">
                    {formatDateTime(lastUpdated())}
                  </span>
                </div>
              )}
            </Show>
          );

          const scoreCalculationBlock = () => (
            <Show when={classification().obdx}>
              {(obdx) => (
                <div class="classification__score-calculation">
                  <span class="text-caption-sm">
                    {t("STAGES.CLASSIFICATION.SCORE_CALCULATION")}
                  </span>
                  <span class="text-caption-md">
                    {t(
                      `MY.COMPETITIONS.EVENT_DETAIL.SCORE_CALCULATION_${obdx().scoreCalculation}`,
                    )}
                  </span>
                </div>
              )}
            </Show>
          );

          const eventTitle = () => (
            <div class="classification__event">
              <RankBadge rank={classification().rank} />
              <h1 class="classification__event-name text-heading-xs">
                {classification().event.name}
              </h1>
              <span class="classification__event-competition text-caption-md">
                {classification().competitionName}
              </span>
            </div>
          );

          const judgesChips = () => (
            <Show when={classification().obdx?.judges?.length}>
              <ul
                class="classification__judges"
                aria-label={t("STAGES.CLASSIFICATION.JUDGES")}
              >
                <For each={classification().obdx?.judges}>
                  {(judge) => (
                    <li class="classification__judge text-caption-md">
                      <span class="classification__judge-initials">
                        {judgeInitials(judge.name)}
                      </span>
                      {judgeDisplayName(judge.name)}
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          );

          const filters = () => (
            <ClassificationFilters
              competitorOptions={competitorOptions()}
              selectedCompetitorOptions={selectedCompetitorOptions()}
              onCompetitorsChange={setCompetitorFilterIds}
              sortOptions={sortOptions()}
              selectedSortOption={selectedSortOption()}
              onSortChange={(value) =>
                setSortValue(value ?? CLASSIFICATION_SORTS.SCORE)
              }
            />
          );

          return (
            <div class="page classification">
              <ExtractionSourceBanner
                extraction={classification().extraction}
                context={classification().event.name}
              />
              <Show
                when={isMobile()}
                fallback={
                  <>
                    <div class="classification__header">
                      <div class="classification__header--title">
                        {eventTitle()}
                        {lastUpdatedBlock()}
                      </div>
                      {judgesChips()}
                      <div class="classification__header--info">
                        <div class="classification__config-row">
                          {disciplineBlock()}
                          {scoreCalculationBlock()}
                          <EventRankingsLink
                            stageId={params().id}
                            eventId={params().eventId}
                          />
                        </div>
                      </div>
                    </div>
                    {filters()}
                  </>
                }
              >
                <div class="classification__header classification__header--mobile">
                  <div class="classification__header--mobile-top">
                    {eventTitle()}
                    <Show when={competitorOptions().length}>
                      <RotateDeviceHint />
                    </Show>
                  </div>
                  {judgesChips()}
                  <div class="classification__mobile-collapsible-row">
                    <AtomCollapsible
                      size="sm"
                      trigger={
                        <span class="classification__mobile-trigger">
                          <span class="text-caption-md">
                            {classification().configuration.name}
                          </span>
                          {lastUpdatedBlock()}
                        </span>
                      }
                      content={
                        <div class="classification__mobile-content">
                          {configurationRow()}
                          {scoreCalculationBlock()}
                          {filters()}
                        </div>
                      }
                    />
                  </div>
                </div>
              </Show>
              <Show when={pinnedCompetitors().length}>
                <section class="obdx-clf__pinned">
                  <button
                    type="button"
                    class="obdx-clf__pinned-toggle text-caption-lg"
                    aria-expanded={!pinnedCollapsed()}
                    onClick={() => setPinnedCollapsed(!pinnedCollapsed())}
                  >
                    <span>
                      {t("STAGES.CLASSIFICATION.PINNED", {
                        count: pinnedCompetitors().length,
                      })}
                    </span>
                    <span aria-hidden="true">
                      {pinnedCollapsed() ? "▸" : "▾"}
                    </span>
                  </button>
                  <Show when={!pinnedCollapsed()}>
                    <div ref={fitPinnedRows} class="obdx-clf__pinned-list">
                      <For each={pinnedCompetitors()}>
                        {(competitor) => (
                          <ObdxClassificationRow
                            competitor={competitor}
                            trend={trends().get(competitor.dog.id)}
                            pinned
                            pinDisabled={liveIds().has(competitor.dog.id)}
                            onTogglePin={() => togglePin(competitor.dog.id)}
                            open={isPinnedOpen(competitor.dog.id)}
                            onOpenChange={(open) =>
                              setPinnedOpen(competitor.dog.id, open)
                            }
                            showScores
                          />
                        )}
                      </For>
                    </div>
                  </Show>
                </section>
              </Show>
              <Show
                when={classification()?.obdx?.competitors?.length}
                fallback={<span>{t("STAGES.CLASSIFICATION.NO_DATA")}</span>}
              >
                <Show
                  when={sortedCompetitors().length}
                  fallback={
                    <span>{t("STAGES.CLASSIFICATION.NO_FILTER_RESULTS")}</span>
                  }
                >
                  <AtomSegmentedControl
                    title={t("STAGES.CLASSIFICATION.CLASSIFICATION_BY")}
                    control={controlValue()}
                    onControlChange={setControlValue}
                    controls={classificationControls()}
                  />
                </Show>
              </Show>
            </div>
          );
        }}
      </Show>
    </>
  );
}
