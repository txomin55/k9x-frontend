import type {
  CollectionScoreResponseDTO,
  ExerciseResponseDTO,
  UpdateCollectionScoreRequestDTO,
} from "@/services/secured/collection-crud/collectionCrud.types";
import {
  createEffect,
  createMemo,
  createSignal,
  Index,
  on,
  Show,
} from "solid-js";
import AtomNumberInput from "@lib/components/atoms/number-input/AtomNumberInput";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import yellowCardIcon from "@/assets/dogs/yellow-card.svg";
import i18n from "i18next";
import { showToast } from "@/stores/toast/toast";
import "./styles.css";

interface CollectionExerciseScoresProps {
  competitorId: string;
  eventId: string;
  exercise: ExerciseResponseDTO;
  yellowCardJudgeIds?: Set<string>;
  scores: CollectionScoreResponseDTO[];
  allowedValues: number[];
  disabled?: boolean;
  onCommitScore: (payload: UpdateCollectionScoreRequestDTO) => void;
}

function CollectionExerciseScoreInput(props: {
  competitorId: string;
  eventId: string;
  exerciseId: string;
  score: CollectionScoreResponseDTO;
  allowedValues: number[];
  disabled?: boolean;
  onCommitScore: (payload: UpdateCollectionScoreRequestDTO) => void;
}) {
  const [rawValue, setRawValue] = createSignal(props.score.score);

  createEffect(
    on(
      () => props.score.score,
      (score) => setRawValue(score),
      { defer: true },
    ),
  );

  const hasValue = () => Number.isFinite(rawValue());

  const sortedAllowedValues = createMemo(() =>
    [...props.allowedValues].sort((left, right) => left - right),
  );
  const isValidValue = createMemo(
    () =>
      !hasValue() ||
      sortedAllowedValues().length === 0 ||
      sortedAllowedValues().includes(rawValue() as number),
  );

  const handleBlur = (
    event: FocusEvent & { currentTarget: HTMLInputElement },
  ) => {
    const nextScore = rawValue();

    if (!Number.isFinite(nextScore) || !isValidValue()) {
      if (event.currentTarget.value.trim()) {
        showToast(i18n.t("MY.COLLECTIONS.DETAIL.SCORE_NOT_SAVED"));
      }
      setRawValue(props.score.score);
      return;
    }

    if (nextScore === props.score.score) {
      return;
    }

    props.onCommitScore({
      dogIdentification: props.competitorId,
      eventId: props.eventId,
      exerciseId: props.exerciseId,
      judgeId: props.score.judge.id,
      score: nextScore as number,
    });
  };

  const minValue = () => sortedAllowedValues().at(0);
  const maxValue = () => sortedAllowedValues().at(-1);
  return (
    <AtomNumberInput
      rawValue={rawValue() ?? NaN}
      onRawValueChange={setRawValue}
      onBlur={handleBlur}
      minValue={minValue()}
      maxValue={maxValue()}
      disabled={props.disabled}
      validationState={isValidValue() ? "valid" : "invalid"}
      errorMessage={`${i18n.t("MY.COLLECTIONS.DETAIL.ALLOWED_VALUES_BETWEEN")}: ${minValue()} - ${maxValue()}`}
    />
  );
}

export default (props: CollectionExerciseScoresProps) => {
  return (
    <div class="collection-exercise-scores">
      <span class="collection-exercise-scores__exercise">
        {props.exercise.name}
      </span>
      <Index each={props.scores}>
        {(score) => (
          <div class="collection-exercise-scores__score">
            <div class="collection-exercise-scores__score-box">
              <Show when={props.yellowCardJudgeIds?.has(score().judge.id)}>
                <span class="collection-exercise-scores__yellow-card">
                  <AtomSvgIcon
                    src={yellowCardIcon}
                    alt={i18n.t("MY.COLLECTIONS.DETAIL.YELLOW_CARD.BUTTON")}
                  />
                </span>
              </Show>
              <CollectionExerciseScoreInput
                competitorId={props.competitorId}
                eventId={props.eventId}
                exerciseId={props.exercise.id}
                score={score()}
                allowedValues={props.allowedValues}
                disabled={props.disabled}
                onCommitScore={props.onCommitScore}
              />
            </div>
          </div>
        )}
      </Index>
    </div>
  );
};
