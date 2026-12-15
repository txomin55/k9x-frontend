import { createMemo, createSignal, Index, Show } from "solid-js";
import AtomDialog from "library/src/components/atoms/dialog/AtomDialog";
import ExerciseEditorForm from "./ExerciseEditorForm";
import DenseRow, {
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import AtomBadge from "library/src/components/atoms/badge/AtomBadge";
import plusIcon from "@/assets/miscelaneous/plus.svg";
import type {
  EventExerciseDetailResponseDTO,
  EventJudgeDetailResponseDTO,
} from "@/services/secured/event-crud/eventCrud.types";
import type { AtomSelectOption } from "library/src/components/atoms/select/AtomSelect";
import { useI18n } from "@/stores/i18n/i18n";
import { judgeDisplayName } from "@/utils/judge";

type EventExercisesSectionProps = {
  onCommitExercise: () => void;
  editingExerciseId: string | null;
  eventJudges: EventJudgeDetailResponseDTO[];
  exerciseDialogDraft: EventExerciseDetailResponseDTO | null;
  exercises: EventExerciseDetailResponseDTO[];
  exerciseCandidatesOptions: AtomSelectOption[];
  exerciseCatalogOptions: AtomSelectOption[];
  isCreatingExercise: boolean;
  isEditing: boolean;
  menuOpen: boolean;
  onAddExercise: () => void;
  onDeleteExercise: (exerciseId: string) => void;
  onExerciseDraftChange: (
    updater: (
      current: EventExerciseDetailResponseDTO | null,
    ) => EventExerciseDetailResponseDTO | null,
  ) => void;
  onOpenExerciseEditor: (exercise: EventExerciseDetailResponseDTO) => void;
  onCreateExercise: () => void;
};

export default function EventExercisesSection(
  props: EventExercisesSectionProps,
) {
  const i18n = useI18n();
  const getOrderValue = (exercise: EventExerciseDetailResponseDTO) =>
    exercise.position;
  const getExerciseName = (exercise: EventExerciseDetailResponseDTO) => {
    if (exercise.name) {
      return exercise.name;
    }

    return (
      props.exerciseCatalogOptions
        .find((option) => option.value === exercise.id)
        ?.label.replace(/^--/, "") ?? exercise.id
    );
  };

  const sortedExercises = createMemo(() =>
    [...props.exercises].toSorted(
      (a, b) => getOrderValue(a) - getOrderValue(b),
    ),
  );
  const exerciseOrderBounds = () => ({
    minValue: 1,
    maxValue: Math.max(
      1,
      props.exercises.length + (props.isCreatingExercise ? 1 : 0),
    ),
  });

  const [dialogOpen, setDialogOpen] = createSignal(false);

  const openExerciseEditor = (exercise: EventExerciseDetailResponseDTO) => {
    props.onOpenExerciseEditor(exercise);
    setDialogOpen(true);
  };

  const viewDialogTitle = () => {
    if (props.isCreatingExercise) {
      return i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.NEW_EXERCISE");
    }

    return i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.EDIT_EXERCISE");
  };

  const listContent = () => (
    <div class="dense-row-list">
      <Index each={sortedExercises()}>
        {(exercise) => (
          <DenseRow
            title={getExerciseName(exercise())}
            leading={`#${exercise().position}`}
            primaryLabel={i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.EDIT")}
            onPrimary={
              props.isEditing ? () => openExerciseEditor(exercise()) : undefined
            }
            titleEnd={
              <Index each={exercise().tags}>
                {(tag) => (
                  <AtomBadge textValue={tag()} colorByLabel>
                    {tag()}
                  </AtomBadge>
                )}
              </Index>
            }
            sub={exercise()
              .judges.map((judge) => judgeDisplayName(judge.name))
              .join(" · ")}
            remove={
              <Show when={props.isEditing}>
                <DenseRowRemoveAction
                  label={i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.DELETE")}
                  itemName={getExerciseName(exercise())}
                  onConfirm={() => props.onDeleteExercise(exercise().id)}
                />
              </Show>
            }
          />
        )}
      </Index>
    </div>
  );

  return (
    <section class="event-exercises-section">
      <Show when={props.isEditing && props.menuOpen}>
        <div class="floating-action floating-action--level-2">
          <button
            class="floating-action__trigger"
            disabled={props.eventJudges.length === 0}
            onClick={() => {
              props.onAddExercise();
              setDialogOpen(true);
            }}
          >
            <span class="floating-action__label">
              {i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.ADD_EXERCISE")}
            </span>
            <span class="floating-action__circle">
              <AtomSvgIcon
                src={plusIcon}
                alt={i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.ADD_EXERCISE")}
                tinted
              />
            </span>
          </button>
        </div>
      </Show>
      <Show
        when={props.exercises.length > 0}
        fallback={
          <p>{i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.NO_EXERCISES")}</p>
        }
      >
        {listContent()}
      </Show>
      <AtomDialog
        closeButtonText={i18n.t("MY.COMPETITIONS.EVENT_EXERCISES.CLOSE_DIALOG")}
        content={
          <Show when={props.exerciseDialogDraft}>
            {(draft) => (
              <ExerciseEditorForm
                draft={draft}
                eventJudges={props.eventJudges}
                onCommit={props.onCommitExercise}
                onDraftChange={props.onExerciseDraftChange}
                onCancel={() => {
                  setDialogOpen(false);
                }}
                onCreate={() => {
                  props.onCreateExercise();
                  setDialogOpen(false);
                }}
                orderBounds={exerciseOrderBounds()}
                exerciseOptions={props.exerciseCandidatesOptions}
                displaySave={props.isCreatingExercise}
              />
            )}
          </Show>
        }
        onOpenChange={setDialogOpen}
        open={dialogOpen()}
        title={viewDialogTitle()}
      />
    </section>
  );
}
