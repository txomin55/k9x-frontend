import { createMemo, createSignal, Index, Show } from "solid-js";
import AtomDialog from "library/src/components/atoms/dialog/AtomDialog";
import CompetitorEditorForm from "./CompetitorEditorForm";
import EventCompetitorRow from "./EventCompetitorRow";
import AtomCheckbox from "@lib/components/atoms/checkbox/AtomCheckbox";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import plusIcon from "@/assets/miscelaneous/plus.svg";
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
import "./styles.css";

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
  onDenyCompetitor: (dogIdentification: string) => void;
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
  const seenDogs = new Map<string, Dog>();
  const dogsById = createMemo(() => {
    for (const dog of [
      ...(dogsQuery.data ?? []),
      ...(dogSearchQuery.data ?? []),
    ]) {
      seenDogs.set(dog.identification, dog);
    }
    return new Map(seenDogs);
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

  const [dialogOpen, setDialogOpenSignal] = createSignal(false);
  const setDialogOpen = (open: boolean) => {
    if (!open) setDogSearch("");
    setDialogOpenSignal(open);
  };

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

  const competitorRow = (competitor: () => EventCompetitorDetail) => {
    const active = () => !competitor().notCompeting;
    const pending = () => canAcceptCompetitorEnroll(competitor().status);
    const isStarted = () => props.eventStatus === EVENT_STATUS.STARTED;
    const canRemove = () =>
      isStarted() || props.eventStatus === EVENT_STATUS.CREATED;
    const remove = () =>
      isStarted()
        ? props.onMarkCompetitorNotCompeting(competitor().dogIdentification)
        : props.onDeleteCompetitor(competitor().dogIdentification);
    const openScores = () =>
      openCompetitorCollection(
        params().eventId,
        competitor().dogIdentification,
      );
    const accept = () =>
      props.onAcceptCompetitor(competitor().dogIdentification);
    const canDeny = () =>
      !props.isEditing &&
      active() &&
      pending() &&
      props.eventStatus === EVENT_STATUS.CREATED;
    const deny = () => props.onDenyCompetitor(competitor().dogIdentification);

    return (
      <EventCompetitorRow
        competitor={competitor()}
        details={getCompetitorDetails(competitor())}
        pending={pending()}
        primaryLabel={
          props.isEditing
            ? i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.EDIT")
            : i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.SCORES")
        }
        onPrimary={
          !active()
            ? undefined
            : props.isEditing
              ? () => openCompetitorEditor(competitor())
              : canSeeCompetitorScores(props.eventStatus, props.stageStatus)
                ? openScores
                : undefined
        }
        onAccept={
          !props.isEditing && active() && pending() ? accept : undefined
        }
        removeLabel={
          canDeny()
            ? i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DENY_ENROLL")
            : isStarted()
              ? i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.NOT_PRESENTED")
              : i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.DELETE")
        }
        onRemove={
          props.isEditing && active() && canRemove()
            ? remove
            : canDeny()
              ? deny
              : undefined
        }
      />
    );
  };

  const listContent = () => (
    <div class="dense-row-list">
      <Index each={sortedCompetitors()}>
        {(competitor) => competitorRow(competitor)}
      </Index>
    </div>
  );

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
        {listContent()}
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
