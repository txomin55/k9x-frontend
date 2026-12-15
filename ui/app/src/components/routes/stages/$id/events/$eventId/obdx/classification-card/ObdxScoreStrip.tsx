import { For } from "solid-js";
import ScoreChip from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/score-chip/ScoreChip";
import {
  averageValue,
  exerciseShortCode,
} from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/classificationCard.utils";
import type { StageEventClassificationExerciseScoresResponseDTO } from "@/services/fetch-stages/fetchStages.types";
import "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/styles.css";

export type ObdxScoreStripProps = {
  exercises: StageEventClassificationExerciseScoresResponseDTO[];
};

export default function ObdxScoreStrip(props: ObdxScoreStripProps) {
  return (
    <div class="obdx-clf__strip">
      <For each={props.exercises}>
        {(exercise) => (
          <ScoreChip
            shape="mini"
            value={averageValue(exercise.scores)}
            rating={exercise.scoreRating}
            sublabel={exerciseShortCode(exercise.exercise.name)}
            hasYellowCard={exercise.yellowCards.length > 0}
            hasRedCard={exercise.redCard != null}
          />
        )}
      </For>
    </div>
  );
}
