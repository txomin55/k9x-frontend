import { type Accessor, Index, Show } from "solid-js";
import type { CompetitionResponseDTO } from "@/services/secured/competition-crud/competitionCrud.types";
import StageEditorForm from "@/components/routes/my/competitions/$id/stages-section/StageEditorForm";
import { formatStageDateRange } from "@/utils/date";
import AtomDialog from "@lib/components/atoms/dialog/AtomDialog";
import DenseRow, {
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
import type { StageEditorModel } from "@/services/secured/stage-crud/stageCrud.types";
import { canDeleteStage } from "@/utils/stage";
import { useI18n } from "@/stores/i18n/i18n";
import StatusBadge from "@/components/common/status-badge/StatusBadge";
import "./styles.css";

type StageItem = NonNullable<CompetitionResponseDTO["stages"]>[number];

type StagesSectionProps = {
  competitionId: string;
  draft: Accessor<StageEditorModel | null>;
  editingStageId: string | null;
  isEditing: boolean;
  onCloseStageEditor: () => void;
  onDeleteStage: (stageId: string) => void;
  onNavigateToStage: (stageId: string) => void;
  onOpenStageEditor: (stage: StageItem) => void;
  onSaveStageEditor: () => void;
  onUpdateStageDialogDraft: (
    updater: (current: StageEditorModel | null) => StageEditorModel | null,
  ) => void;
  stages?: CompetitionResponseDTO["stages"];
};

export default function StagesSection(props: StagesSectionProps) {
  const i18n = useI18n();

  const editingStage = () =>
    (props.stages ?? []).find((stage) => stage.id === props.editingStageId);

  return (
    <div class="stages-section">
      <Show
        when={(props.stages ?? []).length > 0}
        fallback={<p>{i18n.t("MY.COMPETITIONS.STAGES_SECTION.NO_STAGES")}</p>}
      >
        <div class="dense-row-list">
          <Index each={props.stages ?? []}>
            {(stage) => (
              <DenseRow
                title={stage().name}
                primaryLabel={
                  props.isEditing
                    ? i18n.t("MY.COMPETITIONS.STAGES_SECTION.EDIT")
                    : i18n.t("MY.COMPETITIONS.STAGES_SECTION.INFO")
                }
                onPrimary={() =>
                  props.isEditing
                    ? props.onOpenStageEditor(stage())
                    : props.onNavigateToStage(stage().id)
                }
                titleEnd={
                  <Show when={stage().status}>
                    {(status) => <StatusBadge status={status()} />}
                  </Show>
                }
                sub={`${formatStageDateRange(stage().dateFrom, stage().dateTo)} · ${i18n.t(
                  "MY.COMPETITIONS.STAGES_SECTION.EVENTS_COUNT",
                  { count: stage().events?.length ?? 0 },
                )}`}
                actions={
                  <Show
                    when={props.isEditing && canDeleteStage(stage().status)}
                  >
                    <DenseRowRemoveAction
                      label={i18n.t("MY.COMPETITIONS.STAGES_SECTION.DELETE")}
                      itemName={stage().name}
                      onConfirm={() => props.onDeleteStage(stage().id)}
                    />
                  </Show>
                }
              />
            )}
          </Index>
        </div>
      </Show>
      <AtomDialog
        closeButtonText={i18n.t("MY.COMPETITIONS.STAGES_SECTION.CLOSE_DIALOG")}
        content={
          <StageEditorForm
            draft={props.draft}
            onCancel={props.onCloseStageEditor}
            onDraftChange={props.onUpdateStageDialogDraft}
            onSave={props.onSaveStageEditor}
          />
        }
        onOpenChange={(isOpen) => {
          if (!isOpen) props.onCloseStageEditor();
        }}
        open={props.isEditing && Boolean(editingStage())}
        title={`${i18n.t("MY.COMPETITIONS.STAGES_SECTION.EDIT")} ${editingStage()?.name ?? ""}`}
      />
    </div>
  );
}
