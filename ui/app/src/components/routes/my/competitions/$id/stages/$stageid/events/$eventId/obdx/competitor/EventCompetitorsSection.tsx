import { createMemo, createSignal, Index, Match, Show, Switch } from "solid-js";
import AtomDialog from "library/src/components/atoms/dialog/AtomDialog";
import Card from "library/src/components/molecules/card/Card";
import CompetitorEditorForm from "./CompetitorEditorForm";
import AtomButton, {
  BUTTON_TYPES,
} from "library/src/components/atoms/button/AtomButton";
import { AtomSegmentedControl } from "@lib/components/atoms/segmented-control/AtomSegmentedControl";
import AtomCheckbox from "@lib/components/atoms/checkbox/AtomCheckbox";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import AtomTable, {
  type ColumnDef,
} from "@lib/components/atoms/table/AtomTable";
import checkIcon from "@/assets/miscelaneous/check.svg";
import pencilIcon from "@/assets/miscelaneous/pencil.svg";
import scoresIcon from "@/assets/miscelaneous/scores.svg";
import trashIcon from "@/assets/miscelaneous/trash.svg";
import plusIcon from "@/assets/miscelaneous/plus.svg";
import ConfirmActionButton from "@/components/common/confirm-action-button/ConfirmActionButton";
import BihIndicator from "@/components/common/bih-indicator/BihIndicator";
import ReserveIndicator from "@/components/common/reserve-indicator/ReserveIndicator";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import SexIcon from "@/components/common/sex-icon/SexIcon";
import NotCompetingIndicator from "@/components/common/not-competing-indicator/NotCompetingIndicator";
import {
  allDogsPages,
  allDogsSearchPages,
  loadMoreAllDogs,
  loadMoreAllDogsSearch,
  useAllDogs,
  useAllDogsSearch,
} from "@/services/secured/dog-crud/dogCrud";
import { useDebouncedValue } from "@/utils/debounce/useDebouncedValue";
import { useAuthUser } from "@/stores/auth/auth";
import type { Dog } from "@/services/secured/dog-crud/dogCrud.types";
import type { AtomComboboxOption } from "library/src/components/atoms/combobox/AtomCombobox";
import type { EventCompetitorDetail } from "@/services/secured/event-crud/eventCrud.types";
import { useNavigate, useParams, useSearch } from "@tanstack/solid-router";
import { useI18n } from "@/stores/i18n/i18n";
import {
  canAcceptCompetitorEnroll,
  canSeeCompetitorScores,
  EVENT_STATUS,
} from "@/utils/event";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import { useViewportFillHeight } from "@/utils/layout/useViewportFillHeight";
import { useDeviceType } from "@/utils/media-query/useDeviceType";
import "./styles.css";

const VIEW = { LIST: "LIST", TABLE: "TABLE" } as const;

type EventCompetitorsSectionProps = {
  competitorDialogDraft: EventCompetitorDetail | null;
  competitors: EventCompetitorDetail[];
  eventStatus: string;
  stageStatus?: string;
  editingCompetitorId: string | null;
  isCreatingCompetitor: boolean;
  isEditing: boolean;
  menuOpen: boolean;
  onAddCompetitor: () => void;
  onCommitCompetitor: () => void;
  onCompetitorDraftChange: (
    updater: (
      current: EventCompetitorDetail | null,
    ) => EventCompetitorDetail | null,
  ) => void;
  onDeleteCompetitor: (competitorId: string) => void;
  onOpenCompetitorEditor: (competitor: EventCompetitorDetail) => void;
  onCreateCompetitor: () => void;
  onAcceptCompetitor: (dogIdentification: string) => void;
  onMarkCompetitorNotCompeting: (dogIdentification: string) => void;
};

// Short fragments match half the kennel, so below this the box narrows down what is already loaded.
const MIN_DOG_SEARCH_LENGTH = 3;

export default function EventCompetitorsSection(
  props: EventCompetitorsSectionProps,
) {
  const i18n = useI18n();
  const params = useParams({
    from: "/my/competitions/$id/stages/$stageId/events/$eventId/",
  });
  const search = useSearch({
    from: "/my/competitions/$id/stages/$stageId/events/$eventId/",
  });
  const showUnverifiedOnly = () => Boolean(search().unverified);

  const user = useAuthUser();
  const dogsQuery = useAllDogs({
    refetchOnMount: !isOffline(),
    gcTime: 5 * 60 * 1000,
    enabled: () => Boolean(user()),
  });

  // The kennel arrives a page at a time as the box is scrolled. Short fragments are matched against
  // what is already loaded, in the box itself; from a few characters on the search goes to the server,
  // which matches the text against the dog name and its identification alike.
  const [dogSearch, setDogSearch] = createSignal("");
  const debouncedDogSearch = useDebouncedValue(() => dogSearch().trim());
  const searchedDogTerm = () =>
    debouncedDogSearch().length >= MIN_DOG_SEARCH_LENGTH
      ? debouncedDogSearch()
      : "";
  const isSearchingDogs = () => !!searchedDogTerm();
  const dogSearchQuery = useAllDogsSearch(searchedDogTerm);

  const listedDogs = () =>
    (isSearchingDogs() ? dogSearchQuery.data : dogsQuery.data) ?? [];
  const dogPages = () =>
    isSearchingDogs() ? allDogsSearchPages : allDogsPages;
  const loadMoreDogs = () => {
    void (isSearchingDogs()
      ? loadMoreAllDogsSearch(searchedDogTerm())
      : loadMoreAllDogs());
  };

  const dogOptions = createMemo<AtomComboboxOption[]>(() => {
    const addedDogIdentifications = new Set(
      props.competitors
        .filter(
          (competitor) =>
            competitor.dogIdentification !== props.editingCompetitorId,
        )
        .map((competitor) => competitor.dogIdentification),
    );

    return listedDogs()
      .filter((dog) => !addedDogIdentifications.has(dog.identification))
      .map((dog) => ({
        label: dog.handler ? `${dog.name} (${dog.handler})` : dog.name,
        value: dog.identification,
        caption: dog.identification,
        // What the box narrows the loaded options down to while the server answers: the dog is
        // found by its name, by its handler or by its identification.
        searchText: `${dog.name} ${dog.handler ?? ""} ${dog.identification}`,
      }));
  });
  const dogsById = createMemo(() => {
    const map = new Map<string, Dog>();
    for (const dog of listedDogs()) {
      map.set(dog.identification, dog);
    }
    return map;
  });
  const getCompetitorDetails = (competitor: EventCompetitorDetail) => {
    const dog = dogsById().get(competitor.dogIdentification);

    return {
      name: dog?.name ?? competitor.name,
      breed: dog?.breed.name ?? competitor.breed,
      handler: dog?.handler ?? competitor.handler,
      origin: dog?.origin ?? competitor.origin,
      team: dog?.team ?? competitor.team,
      country: dog?.country.id ?? competitor.country,
      sex: dog?.sex,
    };
  };

  const getOrderValue = (competitor: EventCompetitorDetail) =>
    competitor.position;

  const visibleCompetitors = createMemo(() =>
    showUnverifiedOnly()
      ? props.competitors.filter((competitor) => !competitor.accepted)
      : props.competitors,
  );

  const sortedCompetitors = createMemo(() =>
    [...visibleCompetitors()].toSorted(
      (a, b) => getOrderValue(a) - getOrderValue(b),
    ),
  );
  const competitorOrderBounds = () => ({
    minValue: 1,
    maxValue: Math.max(
      1,
      props.competitors.length + (props.isCreatingCompetitor ? 1 : 0),
    ),
  });

  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [view, setView] = createSignal<string>(VIEW.LIST);
  const tableFill = useViewportFillHeight();
  const device = useDeviceType();

  const openCompetitorEditor = (competitor: EventCompetitorDetail) => {
    props.onOpenCompetitorEditor(competitor);
    setDialogOpen(true);
  };

  const viewDialogTitle = () => {
    if (props.isCreatingCompetitor) {
      return i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.NEW_COMPETITOR");
    }

    return i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.EDIT_COMPETITOR");
  };

  const navigate = useNavigate();
  const toggleUnverifiedOnly = (checked: boolean) =>
    void navigate({
      to: "/my/competitions/$id/stages/$stageId/events/$eventId",
      params: params(),
      search: (prev) => ({ ...prev, unverified: checked || undefined }),
      replace: true,
    });
  const openCompetitorCollection = (eventId: string, competitorId: string) =>
    void navigate({
      params: { id: eventId },
      to: "/my/collections/$id",
      search: {
        competitorId,
        judgesIds: [],
      },
    });

  const competitorActions = (competitor: EventCompetitorDetail) => {
    if (competitor.notCompeting) return null;

    const details = getCompetitorDetails(competitor);

    return props.isEditing ? (
      <div class="event-competitors-section__competitors--actions">
        <Switch>
          <Match when={props.eventStatus === EVENT_STATUS.STARTED}>
            <ConfirmActionButton
              text={details.handler}
              onConfirm={() =>
                props.onMarkCompetitorNotCompeting(competitor.dogIdentification)
              }
            >
              <AtomButton type={BUTTON_TYPES.DESTRUCTIVE}>
                {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.NOT_PRESENTED")}
              </AtomButton>
            </ConfirmActionButton>
          </Match>
          <Match when={props.eventStatus === EVENT_STATUS.CREATED}>
            <ConfirmActionButton
              text={details.handler}
              onConfirm={() =>
                props.onDeleteCompetitor(competitor.dogIdentification)
              }
            >
              <AtomButton type={BUTTON_TYPES.DESTRUCTIVE}>
                {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DELETE")}
              </AtomButton>
            </ConfirmActionButton>
          </Match>
        </Switch>
        <AtomButton
          type={BUTTON_TYPES.ACCENT}
          onClick={() => openCompetitorEditor(competitor)}
        >
          {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.EDIT")}
        </AtomButton>
      </div>
    ) : (
      <>
        <Show
          when={canSeeCompetitorScores(props.eventStatus, props.stageStatus)}
        >
          <AtomButton
            type={BUTTON_TYPES.PRIMARY}
            onClick={() =>
              openCompetitorCollection(
                params().eventId,
                competitor.dogIdentification,
              )
            }
          >
            {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.SCORES")}
          </AtomButton>
        </Show>
        <Show when={canAcceptCompetitorEnroll(competitor.status)}>
          <AtomButton
            onClick={() =>
              props.onAcceptCompetitor(competitor.dogIdentification)
            }
          >
            {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_ENROLL")}
          </AtomButton>
        </Show>
      </>
    );
  };

  const competitorTableActions = (competitor: EventCompetitorDetail) => {
    if (competitor.notCompeting) return null;

    const details = getCompetitorDetails(competitor);

    return props.isEditing ? (
      <div class="list-table__actions">
        <Switch>
          <Match when={props.eventStatus === EVENT_STATUS.STARTED}>
            <ConfirmActionButton
              text={details.handler}
              onConfirm={() =>
                props.onMarkCompetitorNotCompeting(competitor.dogIdentification)
              }
            >
              <AtomButton type={BUTTON_TYPES.DESTRUCTIVE}>
                <AtomSvgIcon
                  src={trashIcon}
                  alt={i18n.t(
                    "MY.COMPETITIONS.EVENT_COMPETITORS.NOT_PRESENTED",
                  )}
                  tinted
                />
              </AtomButton>
            </ConfirmActionButton>
          </Match>
          <Match when={props.eventStatus === EVENT_STATUS.CREATED}>
            <ConfirmActionButton
              text={details.handler}
              onConfirm={() =>
                props.onDeleteCompetitor(competitor.dogIdentification)
              }
            >
              <AtomButton type={BUTTON_TYPES.DESTRUCTIVE}>
                <AtomSvgIcon
                  src={trashIcon}
                  alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DELETE")}
                  tinted
                />
              </AtomButton>
            </ConfirmActionButton>
          </Match>
        </Switch>
        <AtomButton
          type={BUTTON_TYPES.ACCENT}
          onClick={() => openCompetitorEditor(competitor)}
        >
          <AtomSvgIcon
            src={pencilIcon}
            alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.EDIT")}
            tinted
          />
        </AtomButton>
      </div>
    ) : (
      <div class="list-table__actions">
        <Show
          when={canSeeCompetitorScores(props.eventStatus, props.stageStatus)}
        >
          <AtomButton
            type={BUTTON_TYPES.PRIMARY}
            onClick={() =>
              openCompetitorCollection(
                params().eventId,
                competitor.dogIdentification,
              )
            }
          >
            <AtomSvgIcon
              src={scoresIcon}
              alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.SCORES")}
              tinted
            />
          </AtomButton>
        </Show>
        <Show when={canAcceptCompetitorEnroll(competitor.status)}>
          <AtomButton
            onClick={() =>
              props.onAcceptCompetitor(competitor.dogIdentification)
            }
          >
            <AtomSvgIcon
              src={checkIcon}
              alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_ENROLL")}
              tinted
            />
          </AtomButton>
        </Show>
      </div>
    );
  };

  const columns = createMemo<ColumnDef<EventCompetitorDetail, any>[]>(() => {
    const cols: ColumnDef<EventCompetitorDetail, any>[] = [
      {
        id: "position",
        accessorFn: (competitor) => competitor.position,
        header: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.POSITION"),
        cell: (info) => `#${info.row.original.position}`,
      },
      {
        id: "dog",
        accessorFn: (competitor) => getCompetitorDetails(competitor).name,
        header: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DOG"),
        enableSorting: false,
        cell: (info) => {
          const competitor = info.row.original;
          const details = getCompetitorDetails(competitor);
          return (
            <div class="list-table__name">
              <CountryFlag country={details.country} />
              <span>{details.name}</span>
              <Show when={competitor.notCompeting}>
                <NotCompetingIndicator />
              </Show>
              <Show when={device() !== "mobile"}>
                <SexIcon sex={details.sex} />
                <Show when={competitor.bih}>
                  <BihIndicator />
                </Show>
                <Show when={competitor.reserve}>
                  <ReserveIndicator />
                </Show>
              </Show>
            </div>
          );
        },
      },
      {
        id: "handler",
        accessorFn: (competitor) => getCompetitorDetails(competitor).handler,
        header: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.HANDLER"),
        cell: (info) => getCompetitorDetails(info.row.original).handler,
      },
    ];

    if (device() === "laptop") {
      cols.push({
        id: "team",
        accessorFn: (competitor) => getCompetitorDetails(competitor).team,
        header: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.TEAM"),
        cell: (info) => getCompetitorDetails(info.row.original).team,
      });
    }

    cols.push({
      id: "actions",
      header: () => null,
      enableSorting: false,
      cell: (info) => competitorTableActions(info.row.original),
    });

    return cols;
  });

  const listContent = () => (
    <div class="event-competitors-section__competitors">
      <Index each={sortedCompetitors()}>
        {(competitor) => {
          const details = () => getCompetitorDetails(competitor());

          return (
            <Card
              topLeft={details().handler}
              content={
                <div class="event-competitors-section__competitors--competitor">
                  <div class="event-competitors-section__competitors--badges">
                    <SexIcon sex={details().sex} />
                    <Show when={competitor().notCompeting}>
                      <NotCompetingIndicator />
                    </Show>
                    <Show when={competitor().bih}>
                      <BihIndicator />
                    </Show>
                    <Show when={competitor().reserve}>
                      <ReserveIndicator />
                    </Show>
                  </div>
                  <span class="text-body-sm">
                    {`${i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DOG")}: ${details().name}`}
                  </span>
                  <span class="text-body-sm">{`${i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ORIGIN")}: ${details().origin}`}</span>
                  <span class="text-body-sm">
                    {`${i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.TEAM")}: ${details().team}`}{" "}
                    <CountryFlag country={details().country} />
                  </span>
                </div>
              }
              actions={competitorActions(competitor())}
            />
          );
        }}
      </Index>
    </div>
  );

  const tableContent = () => (
    <div
      class="event-competitors-section__table"
      ref={tableFill.ref}
      style={{ "--table-max-height": `${tableFill.height()}px` }}
    >
      <AtomTable<EventCompetitorDetail>
        data={sortedCompetitors()}
        columns={columns()}
        getRowId={(row) => row.dogIdentification}
      />
    </div>
  );

  const controls = createMemo(() => [
    {
      value: VIEW.LIST,
      text: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.LIST"),
      content: listContent,
    },
    {
      value: VIEW.TABLE,
      text: i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.TABLE"),
      content: tableContent,
    },
  ]);

  return (
    <section class="event-competitors-section">
      <Show when={props.isEditing && props.menuOpen}>
        <div class="floating-action floating-action--level-2">
          <button
            class="floating-action__trigger"
            onClick={() => {
              props.onAddCompetitor();
              setDialogOpen(true);
            }}
          >
            <span class="floating-action__label">
              {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ADD_COMPETITOR")}
            </span>
            <span class="floating-action__circle">
              <AtomSvgIcon
                src={plusIcon}
                alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ADD_COMPETITOR")}
                tinted
              />
            </span>
          </button>
        </div>
      </Show>
      <Show
        when={props.competitors.length > 0}
        fallback={
          <p>{i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.NO_COMPETITORS")}</p>
        }
      >
        <div class="event-competitors-section__filter">
          <AtomCheckbox
            label={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_PENDING")}
            checked={showUnverifiedOnly()}
            setChecked={toggleUnverifiedOnly}
          />
        </div>
        <AtomSegmentedControl
          title={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.COMPETITORS_BY")}
          control={view()}
          onControlChange={setView}
          controls={controls()}
        />
      </Show>
      <AtomDialog
        closeButtonText={i18n.t(
          "MY.COMPETITIONS.EVENT_COMPETITORS.CLOSE_DIALOG",
        )}
        content={
          <CompetitorEditorForm
            competitorDialogDraft={props.competitorDialogDraft}
            onCloseCompetitorEditor={() => {
              setDialogOpen(false);
            }}
            onCommitCompetitor={props.onCommitCompetitor}
            onCompetitorDraftChange={props.onCompetitorDraftChange}
            onCreateCompetitor={() => {
              props.onCreateCompetitor();
              setDialogOpen(false);
            }}
            orderBounds={competitorOrderBounds()}
            dogOptions={dogOptions()}
            dogsById={dogsById()}
            onDogSearchChange={setDogSearch}
            onLoadMoreDogs={loadMoreDogs}
            dogsHaveMore={dogPages().hasMore()}
            dogsAreLoadingMore={dogPages().state().isLoadingMore}
            displaySave={props.isCreatingCompetitor}
          />
        }
        onOpenChange={setDialogOpen}
        open={dialogOpen()}
        title={viewDialogTitle()}
      />
    </section>
  );
}
