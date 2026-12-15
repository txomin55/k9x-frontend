import { createMemo, For, Show } from "solid-js";
import { useI18n } from "@/stores/i18n/i18n";
import ScoreChip from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/score-chip/ScoreChip";
import ScoreFraction from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/score-fraction/ScoreFraction";
import TagList from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/tag-list/TagList";
import TotalBlock from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/total-block/TotalBlock";
import {
  judgeInitials,
  uniqueJudges,
} from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/classificationCard.utils";
import type { StageEventClassificationItemResponseDTO } from "@/services/fetch-stages/fetchStages.types";
import "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/styles.css";
import { judgeDisplayName } from "@/utils/judge";

export type ObdxExerciseDetailTableProps = {
  competitor: StageEventClassificationItemResponseDTO;
};

export default function ObdxExerciseDetailTable(
  props: ObdxExerciseDetailTableProps,
) {
  const { t } = useI18n();
  const judges = createMemo(() => uniqueJudges(props.competitor.exercises));

  return (
    <>
      <div class="obdx-clf__detail">
        <table
          class="obdx-clf__table"
          role="table"
          style={{ "--obdx-clf-judge-count": judges().length }}
        >
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader">
                {t("STAGES.CLASSIFICATION_CARD.EXERCISE")}
              </th>
              <For each={judges()}>
                {(judge) => (
                  <th role="columnheader" title={judgeDisplayName(judge.name)}>
                    {judgeInitials(judge.name)}
                  </th>
                )}
              </For>
              <th role="columnheader">
                {t("STAGES.CLASSIFICATION_CARD.SCORE")}
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            <For each={props.competitor.exercises}>
              {(exercise) => {
                const scoreByJudge = (judgeId: string) =>
                  exercise.scores.find((score) => score.judge.id === judgeId);
                return (
                  <>
                    <tr
                      role="row"
                      class="obdx-clf__ex-row"
                      classList={{ "is-last-line": exercise.tags.length === 0 }}
                    >
                      <td role="cell">
                        <span class="obdx-clf__ex-name text-body-sm">
                          {exercise.exercise.name}
                        </span>
                      </td>
                      <For each={judges()}>
                        {(judge) => {
                          const score = scoreByJudge(judge.id);
                          return (
                            <td role="cell">
                              <ScoreChip
                                shape="pill"
                                value={score?.value ?? null}
                                rating={score?.scoreRating ?? null}
                                hasYellowCard={exercise.yellowCards.some(
                                  (card) => card.judge.id === judge.id,
                                )}
                                hasRedCard={
                                  exercise.redCard?.judge.id === judge.id
                                }
                                applies={score?.applies}
                              />
                            </td>
                          );
                        }}
                      </For>
                      <td role="cell">
                        <ScoreFraction
                          score={exercise.exerciseScore}
                          max={exercise.totalScore}
                          rating={exercise.scoreRating}
                        />
                      </td>
                    </tr>
                    <Show when={exercise.tags.length > 0}>
                      <tr role="row" class="obdx-clf__tags-row">
                        <td role="cell">
                          <TagList tags={exercise.tags} />
                        </td>
                        <td role="cell" colSpan={judges().length + 1} />
                      </tr>
                    </Show>
                  </>
                );
              }}
            </For>
          </tbody>
        </table>
      </div>
      <div class="obdx-clf__total obdx-clf__total--row">
        <TotalBlock
          value={props.competitor.totalScore ?? null}
          qualification={props.competitor.qualification}
          layout="row"
        />
      </div>
    </>
  );
}
