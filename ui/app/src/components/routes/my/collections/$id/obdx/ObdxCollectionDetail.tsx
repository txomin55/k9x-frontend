import { useNavigate, useParams, useSearch } from "@tanstack/solid-router";
import {
  updateCollectionScore,
  useCollectionById,
  useCollections,
} from "@/services/secured/collection-crud/collectionCrud";
import { updateApiEventNotCompeting } from "@/services/secured/event-crud/eventCrud";
import { getCachedCompetitions } from "@/services/secured/competition-crud/competitionCrud";
import AtomSelect, {
  type AtomSelectOption,
} from "@lib/components/atoms/select/AtomSelect";
import AtomButton, {
  BUTTON_TYPES,
} from "@lib/components/atoms/button/AtomButton";
import ConfirmActionButton from "@/components/common/confirm-action-button/ConfirmActionButton";
import YellowCardDialog from "@/components/routes/my/collections/$id/obdx/yellow-card/YellowCardDialog";
import RedCardDialog from "@/components/routes/my/collections/$id/obdx/red-card/RedCardDialog";
import { projectCollectionCompetitorDisqualified } from "@/services/secured/collection-crud/collectionCrudOfflineUtils";
import Page from "@/components/common/page/Page";
import { EVENT_STATUS } from "@/utils/event";
import { isDayAfterStageDateTo } from "@/utils/stage";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import { isOrganizer } from "@/stores/auth/auth";
import { isUnknownJudge, unknownJudgeShortLabel } from "@/utils/judge";
import { useI18n } from "@/stores/i18n/i18n";
import { showToast } from "@/stores/toast/toast";
import { reportError } from "@/utils/logger/errorReporter";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Index,
  on,
  Show,
} from "solid-js";
import { fetchYellowCards } from "@/services/secured/yellow-card-crud/yellowCardCrud";
import type { YellowCardResponseDTO } from "@/services/secured/yellow-card-crud/yellowCardCrud.types";
import ScoresCompetitorPreLabel from "@/components/routes/my/collections/$id/obdx/scores-competitor-pre-label/ScoresCompetitorPreLabel";
import DisciplineIcon from "@/components/common/discipline-icon/DisciplineIcon";
import CollectionExerciseScore from "@/components/routes/my/collections/$id/obdx/collection-exercise-scores/CollectionExerciseScores";
import type {
  CollectionScoreResponseDTO,
  ExerciseScoresResponseDTO,
  UpdateCollectionScoreRequestDTO,
} from "@/services/secured/collection-crud/collectionCrud.types";
import type { EventCompetitorResponseDTO } from "@/services/secured/event-crud/eventCrud.types";
import "./styles.css";

const getJudgeShortName = (name: string) => {
  if (isUnknownJudge(name)) {
    return unknownJudgeShortLabel(name);
  }

  const parts = name.trim().split(/\s+/);

  if (parts.length < 2) {
    return name.trim();
  }

  const [firstName, ...lastNames] = parts;

  return `${firstName.charAt(0)}. ${lastNames.join(" ")}`;
};

export const getCompetitorOptionLabel = ({
  dog,
  position,
}: Pick<EventCompetitorResponseDTO, "dog" | "position">) =>
  position > 0 ? `#${position} ${dog.name}` : dog.name;

const getPendingScoreKey = ({
  dogIdentification,
  exerciseId,
  judgeId,
}: {
  dogIdentification: string;
  exerciseId: string;
  judgeId: string;
}) => `${dogIdentification}:${exerciseId}:${judgeId}`;

const applyPendingScores = ({
  dogIdentification,
  exercises,
  pendingScores,
}: {
  dogIdentification: string;
  exercises: ExerciseScoresResponseDTO[];
  pendingScores: Record<string, number>;
}) =>
  exercises.map((exerciseScores) => ({
    ...exerciseScores,
    scores: exerciseScores.collectionScores.map((score) => {
      const pendingScore =
        pendingScores[
          getPendingScoreKey({
            dogIdentification,
            exerciseId: exerciseScores.exercise.id,
            judgeId: score.judge.id,
          })
        ];

      return pendingScore === undefined
        ? score
        : {
            ...score,
            score: pendingScore,
          };
    }),
  }));

const DISQUALIFYING_YELLOW_CARDS = 2;

export default function ObdxCollectionDetail() {
  const i18n = useI18n();
  const params = useParams({ from: "/my/collections/$id" });
  const search = useSearch({ from: "/my/collections/$id" });
  const navigate = useNavigate({ from: "/my/collections/$id" });

  const collectionData = useCollectionById(params().id);
  const collectionsList = useCollections({
    refetchOnMount: !isOffline(),
    gcTime: 5 * 60 * 1000,
  });
  const eventStatus = createMemo(
    () =>
      collectionsList.data?.find((entry) => entry.eventId === params()?.id)
        ?.status ?? "",
  );

  const stageDateTo = createMemo(
    () =>
      getCachedCompetitions()
        ?.flatMap((competition) => competition.stages)
        .find((stage) =>
          stage.events.some((event) => event.id === params()?.id),
        )?.dateTo,
  );

  const isPastStageEditWindow = createMemo(() =>
    isDayAfterStageDateTo(stageDateTo()),
  );
  const [pendingScores, setPendingScores] = createSignal<
    Record<string, number>
  >({});

  const [seenCompetitors, setSeenCompetitors] = createSignal<string[]>([]);

  const collectionCompetitors = createMemo<AtomSelectOption[]>(() => {
    if (!collectionData.data?.obdx.competitors) {
      return [];
    }

    return collectionData.data.obdx.competitors
      .toSorted(
        (a, b) => (a.competitor.position ?? 0) - (b.competitor.position ?? 0),
      )
      .flatMap((c) => {
        return [
          {
            label: getCompetitorOptionLabel(c.competitor),
            value: c.competitor.dog.id,
            preLabel: (
              <ScoresCompetitorPreLabel
                competitor={c.competitor}
                seen={seenCompetitors().includes(c.competitor.dog.id)}
              />
            ),
          },
        ];
      });
  });

  const [selectedCompetitor, setSelectedCompetitor] = createSignal(
    collectionCompetitors().find(
      (option) => option.value === search().competitorId,
    ),
  );

  const isSelectedCompetitorNotCompeting = createMemo(
    () =>
      collectionData.data?.obdx.competitors.find(
        (c) => c.competitor.dog.id === selectedCompetitor()?.value,
      )?.competitor.notCompeting ?? false,
  );

  const isSelectedCompetitorScoresAllowed = createMemo(
    () =>
      collectionData.data?.obdx.competitors.find(
        (c) => c.competitor.dog.id === selectedCompetitor()?.value,
      )?.competitor.scoresAllowed !== false,
  );

  const [yellowCardsByCompetitor, setYellowCardsByCompetitor] = createSignal<
    Record<string, YellowCardResponseDTO[]>
  >({});

  const addYellowCards = (
    competitorId: string,
    cards: YellowCardResponseDTO[],
  ) =>
    setYellowCardsByCompetitor((current) => {
      const merged = [...(current[competitorId] ?? [])];

      for (const card of cards) {
        const exists = merged.some(
          (existing) =>
            existing.exercise.id === card.exercise.id &&
            existing.judge.id === card.judge.id,
        );

        if (!exists) {
          merged.push(card);
        }
      }

      return { ...current, [competitorId]: merged };
    });

  createEffect(
    on(
      () => selectedCompetitor()?.value,
      (competitorId) => {
        if (!competitorId || isOffline()) {
          return;
        }

        fetchYellowCards(params().id, competitorId)
          .then((cards) => addYellowCards(competitorId, cards))
          .catch(() => undefined);
      },
    ),
  );

  const yellowCardJudgesByExercise = createMemo(() => {
    const byExercise = new Map<string, Set<string>>();
    for (const card of yellowCardsByCompetitor()[
      selectedCompetitor()?.value ?? ""
    ] ?? []) {
      const judges = byExercise.get(card.exercise.id) ?? new Set<string>();
      judges.add(card.judge.id);
      byExercise.set(card.exercise.id, judges);
    }
    return byExercise;
  });

  const markCompetitorAsSeen = (opt: AtomSelectOption | null) => {
    if (!opt) {
      return;
    }

    setSeenCompetitors([...seenCompetitors(), opt.value]);
    setSelectedCompetitor(opt);
    void navigate({
      search: (prev) => ({ ...prev, competitorId: opt.value }),
    });
  };

  const handleMarkNotCompeting = () => {
    const competitor = selectedCompetitor();

    if (!competitor) {
      return;
    }

    updateApiEventNotCompeting(params().id, {
      dogIdentification: competitor.value,
      notCompeting: true,
    });
  };

  createEffect(
    on(
      () => [search().competitorId, collectionCompetitors()] as const,
      ([competitorId, options]) => {
        if (!competitorId || selectedCompetitor()?.value === competitorId) {
          return;
        }
        const match = options.find((option) => option.value === competitorId);
        if (match) {
          setSelectedCompetitor(match);
        }
      },
    ),
  );

  createEffect(() => {
    if (selectedCompetitor()) {
      return;
    }

    const options = collectionCompetitors();
    if (options.length === 0) {
      return;
    }

    const match = search().competitorId
      ? options.find((option) => option.value === search().competitorId)
      : undefined;
    const next = match ?? options[0];

    setSelectedCompetitor(next);

    if (next.value !== search().competitorId) {
      void navigate({
        search: (prev) => ({ ...prev, competitorId: next.value }),
        replace: true,
      });
    }
  });

  createEffect(() => {
    if (collectionData.data?.obdx.competitors) {
      const seen: string[] = [];
      for (const c of collectionData.data.obdx.competitors) {
        const dogIdentification = c.competitor.dog.id;

        for (const e of c.exercises) {
          const touched = e.collectionScores.some(
            (s) => s.score != null && s.score !== 0,
          );

          if (touched && dogIdentification) {
            seen.push(dogIdentification);
            break;
          }
        }
      }

      setSeenCompetitors(seen);
    }
  });

  const collectionExercises = createMemo(() => {
    if (!selectedCompetitor() || !collectionData.data?.obdx.competitors) {
      return [];
    }

    const competitorScores = collectionData.data.obdx.competitors.find(
      (c) => c.competitor.dog.id === selectedCompetitor()?.value,
    );

    if (!competitorScores) {
      return [];
    }

    return applyPendingScores({
      dogIdentification: competitorScores.competitor.dog.id ?? "",
      exercises: competitorScores.exercises,
      pendingScores: pendingScores(),
    });
  });

  const filterByEligibleJudges = (score: CollectionScoreResponseDTO) => {
    if (search().judgesIds.length) {
      return search().judgesIds.includes(score.judge.id);
    }
    return true;
  };

  const collectionJudges = createMemo(() => {
    if (!collectionExercises()[0]?.scores) {
      return [];
    }
    return collectionExercises()[0]?.scores.filter(filterByEligibleJudges);
  });

  const exercisesGridTemplate = createMemo(() => {
    const judgesCount = collectionJudges().length;

    return `2fr repeat(${judgesCount}, 1.25fr)`;
  });

  const handleCommitScore = (payload: UpdateCollectionScoreRequestDTO) => {
    const scoreKey = getPendingScoreKey(payload);

    setPendingScores((currentScores) => ({
      ...currentScores,
      [scoreKey]: payload.score,
    }));
    const discardPendingScore = () =>
      setPendingScores((currentScores) => {
        if (currentScores[scoreKey] !== payload.score) {
          return currentScores;
        }
        const nextScores = { ...currentScores };
        delete nextScores[scoreKey];
        return nextScores;
      });

    updateCollectionScore(params().id, payload).then(
      (outcome) => {
        if (outcome === "rolled-back") {
          discardPendingScore();
        }
      },
      (error) => {
        discardPendingScore();
        reportError(error);
        showToast(i18n.t("MY.COLLECTIONS.DETAIL.SCORE_NOT_SAVED"));
      },
    );
  };

  createEffect(() => {
    const currentCollection = collectionData.data;
    const currentPendingScores = pendingScores();

    if (!currentCollection || Object.keys(currentPendingScores).length === 0) {
      return;
    }

    const committedScoreKeys = new Set<string>();

    currentCollection.obdx.competitors.forEach((competitorScores) => {
      competitorScores.exercises.forEach((exerciseScores) => {
        exerciseScores.collectionScores.forEach((score) => {
          const scoreKey = getPendingScoreKey({
            dogIdentification: competitorScores.competitor.dog.id ?? "",
            exerciseId: exerciseScores.exercise.id,
            judgeId: score.judge.id,
          });

          if (currentPendingScores[scoreKey] === score.score) {
            committedScoreKeys.add(scoreKey);
          }
        });
      });
    });

    if (committedScoreKeys.size === 0) {
      return;
    }

    setPendingScores((currentScores) => {
      const nextScores = { ...currentScores };

      committedScoreKeys.forEach((scoreKey) => {
        delete nextScores[scoreKey];
      });

      return nextScores;
    });
  });

  return (
    <Page>
      <Show when={collectionData.data}>
        {(collection) => (
          <div class="obdx-collection-detail__names">
            <span class="text-heading-sm">{collection().competitionName}</span>
            <span class="text-caption-sm">{collection().eventName}</span>
          </div>
        )}
      </Show>

      <div class="obdx-collection-detail__discipline">
        <DisciplineIcon disciplineId={collectionData.data?.discipline.id} />
        <span class="text-caption-sm">
          {collectionData.data?.configuration?.description}
        </span>
      </div>

      <Show
        when={
          selectedCompetitor() &&
          eventStatus() === EVENT_STATUS.STARTED &&
          !isSelectedCompetitorNotCompeting()
        }
      >
        <ConfirmActionButton
          text={selectedCompetitor()?.label ?? ""}
          onConfirm={handleMarkNotCompeting}
        >
          <AtomButton
            type={BUTTON_TYPES.DESTRUCTIVE}
            disabled={
              isPastStageEditWindow() || !isSelectedCompetitorScoresAllowed()
            }
          >
            {i18n.t("MY.COLLECTIONS.DETAIL.NOT_PRESENTED")}
          </AtomButton>
        </ConfirmActionButton>
      </Show>

      <div
        class="obdx-collection-detail__sticky"
        style={{
          "--collection-detail-exercises-columns": exercisesGridTemplate(),
        }}
      >
        <div class="obdx-collection-detail__competitor">
          <AtomSelect
            label={i18n.t("MY.COLLECTIONS.DETAIL.COMPETITORS")}
            placeholder={i18n.t("MY.COLLECTIONS.DETAIL.SELECT_COMPETITOR")}
            options={collectionCompetitors()}
            value={selectedCompetitor()}
            onChange={markCompetitorAsSeen}
          />

          <YellowCardDialog
            eventId={params().id}
            competitorId={
              isSelectedCompetitorScoresAllowed()
                ? (selectedCompetitor()?.value ?? "")
                : ""
            }
            competitors={collectionData.data?.obdx.competitors ?? []}
            judgesIds={search().judgesIds}
            canChooseJudge={isOrganizer()}
            disabled={
              isPastStageEditWindow() || !isSelectedCompetitorScoresAllowed()
            }
            onRegistered={(card) => {
              const competitorId = selectedCompetitor()?.value ?? "";
              addYellowCards(competitorId, [card]);

              if (
                (yellowCardsByCompetitor()[competitorId]?.length ?? 0) >=
                DISQUALIFYING_YELLOW_CARDS
              ) {
                projectCollectionCompetitorDisqualified(
                  params().id,
                  competitorId,
                );
              }
            }}
          />

          <RedCardDialog
            eventId={params().id}
            competitorId={
              isSelectedCompetitorScoresAllowed()
                ? (selectedCompetitor()?.value ?? "")
                : ""
            }
            competitors={collectionData.data?.obdx.competitors ?? []}
            judgesIds={search().judgesIds}
            canChooseJudge={isOrganizer()}
            disabled={
              isPastStageEditWindow() || !isSelectedCompetitorScoresAllowed()
            }
          />
        </div>

        <Show when={selectedCompetitor()}>
          <div class="collection-detail__exercises--headers">
            <span>{i18n.t("MY.COLLECTIONS.DETAIL.EXERCISE")}</span>
            <For each={collectionJudges()}>
              {(score) => <span>{getJudgeShortName(score.judge.name)}</span>}
            </For>
          </div>
        </Show>
      </div>

      <Show when={selectedCompetitor()}>
        <Show
          when={isPastStageEditWindow()}
          fallback={
            <Show when={!isSelectedCompetitorScoresAllowed()}>
              <div class="collection-detail__scores-banner collection-detail__scores-banner--warning">
                {i18n.t("MY.COLLECTIONS.DETAIL.SCORES_NOT_ALLOWED")}
              </div>
            </Show>
          }
        >
          <div class="collection-detail__scores-banner collection-detail__scores-banner--info">
            {i18n.t("MY.COLLECTIONS.DETAIL.EDIT_WINDOW_CLOSED")}
          </div>
        </Show>
        <div
          class="collection-detail__exercises"
          style={{
            "--collection-detail-exercises-columns": exercisesGridTemplate(),
          }}
        >
          <div class="collection-detail__exercises--rows">
            <Show when={selectedCompetitor()?.value} keyed>
              {(competitorId) => (
                <Index each={collectionExercises()}>
                  {(exerciseScores) => (
                    <Show when={collectionData.data?.configuration}>
                      {(configuration) => (
                        <CollectionExerciseScore
                          competitorId={competitorId}
                          eventId={params().id}
                          exercise={exerciseScores().exercise}
                          yellowCardJudgeIds={yellowCardJudgesByExercise().get(
                            exerciseScores().exercise.id,
                          )}
                          scores={exerciseScores().scores.filter(
                            filterByEligibleJudges,
                          )}
                          allowedValues={configuration().allowedValues}
                          disabled={
                            !isSelectedCompetitorScoresAllowed() ||
                            isPastStageEditWindow()
                          }
                          onCommitScore={handleCommitScore}
                        />
                      )}
                    </Show>
                  )}
                </Index>
              )}
            </Show>
          </div>
        </div>
      </Show>
    </Page>
  );
}
