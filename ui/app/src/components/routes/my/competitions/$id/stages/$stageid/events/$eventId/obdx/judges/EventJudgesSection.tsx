import { createMemo, createSignal, Index, Show } from "solid-js";
import AtomDialog from "library/src/components/atoms/dialog/AtomDialog";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import plusIcon from "@/assets/miscelaneous/plus.svg";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import MainJudgeIndicator from "@/components/common/main-judge-indicator/MainJudgeIndicator";
import JudgeEditorForm from "./JudgeEditorForm";
import DenseRow, {
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
import { useJudges } from "@/services/secured/judge-crud/judgeCrud";
import type { EventJudgeDetailResponseDTO } from "@/services/secured/event-crud/eventCrud.types";
import { useI18n } from "@/stores/i18n/i18n";
import { isOffline } from "@/utils/local-first/localFirstPolicy";
import "./styles.css";
import { judgeDisplayName } from "@/utils/judge";

type EventJudgesSectionProps = {
  editingJudgeId: string | null;
  onCommitJudge: () => void;
  isCreatingJudge: boolean;
  isEditing: boolean;
  menuOpen: boolean;
  judgeDialogDraft: EventJudgeDetailResponseDTO | null;
  judges: EventJudgeDetailResponseDTO[];
  onAddJudge: () => void;
  onDeleteJudge: (judgeId: string) => void;
  onJudgeDraftChange: (
    updater: (
      current: EventJudgeDetailResponseDTO | null,
    ) => EventJudgeDetailResponseDTO | null,
  ) => void;
  onOpenJudgeEditor: (judge: EventJudgeDetailResponseDTO) => void;
  onCreateJudge: () => void;
};

export default function EventJudgesSection(props: EventJudgesSectionProps) {
  const i18n = useI18n();
  const judgesQuery = useJudges({
    refetchOnMount: !isOffline(),
    gcTime: 5 * 60 * 1000,
  });
  const judgeNameById = createMemo(() => {
    const map = new Map<string, string>();
    for (const judge of judgesQuery.data ?? []) {
      map.set(judge.id, judgeDisplayName(judge.name));
    }
    return map;
  });

  const judgeOptions = createMemo(() => {
    const addedJudgeIds = new Set(
      props.judges
        .filter((judge) => judge.id !== props.editingJudgeId)
        .map((judge) => judge.id),
    );

    return (judgesQuery.data ?? [])
      .filter((judge) => !addedJudgeIds.has(judge.id))
      .map((judge) => ({
        label: judgeDisplayName(judge.name),
        value: judge.id,
        preLabel: (
          <CountryFlag country={judge.country} alt={`${judge.country} flag`} />
        ),
      }));
  });

  const judgeCountryById = createMemo(() => {
    const map = new Map<string, string>();
    for (const judge of judgesQuery.data ?? []) {
      map.set(judge.id, judge.country);
    }
    return map;
  });

  const getJudgeName = (judgeId: string) =>
    judgeNameById().get(judgeId) ?? judgeId;
  const getJudgeCountry = (judgeId: string) =>
    judgeCountryById().get(judgeId) ?? "";

  const [dialogOpen, setDialogOpen] = createSignal(false);

  const openJudgeEditor = (judge: EventJudgeDetailResponseDTO) => {
    props.onOpenJudgeEditor(judge);
    setDialogOpen(true);
  };

  const viewDialogTitle = () => {
    if (props.isCreatingJudge) {
      return i18n.t("MY.COMPETITIONS.EVENT_JUDGES.NEW_JUDGE");
    }

    return i18n.t("MY.COMPETITIONS.EVENT_JUDGES.EDIT_JUDGE");
  };

  /**
   * Name of the judge already holding the main-judge box, if it is not the one being edited. The domain
   * rejects a second main judge, so the dialog blocks it instead of letting the save fail.
   */
  const mainJudgeTakenBy = (draft: EventJudgeDetailResponseDTO | null) => {
    const other = props.judges.find(
      (judge) => judge.mainJudge && judge.id !== draft?.id,
    );

    return other ? getJudgeName(other.id) : undefined;
  };

  const listContent = () => (
    <div class="dense-row-list">
      <Index each={props.judges}>
        {(judge) => (
          <DenseRow
            title={getJudgeName(judge().id)}
            primaryLabel={i18n.t("MY.COMPETITIONS.EVENT_JUDGES.EDIT")}
            onPrimary={
              props.isEditing ? () => openJudgeEditor(judge()) : undefined
            }
            titleStart={<CountryFlag country={getJudgeCountry(judge().id)} />}
            titleEnd={
              <Show when={judge().mainJudge}>
                <span
                  class="event-judges-section__judge-main text-caption-sm"
                  title={i18n.t("MY.COMPETITIONS.EVENT_JUDGES.MAIN_JUDGE")}
                >
                  <MainJudgeIndicator />
                  {i18n.t("MY.COMPETITIONS.EVENT_JUDGES.MAIN_JUDGE")}
                </span>
              </Show>
            }
            sub={judge().collectorEmail}
            remove={
              <Show when={props.isEditing}>
                <DenseRowRemoveAction
                  label={i18n.t("MY.COMPETITIONS.EVENT_JUDGES.DELETE")}
                  itemName={getJudgeName(judge().id)}
                  onConfirm={() => props.onDeleteJudge(judge().id)}
                />
              </Show>
            }
          />
        )}
      </Index>
    </div>
  );

  return (
    <section class="event-judges-section">
      <Show when={props.isEditing && props.menuOpen}>
        <div class="floating-action floating-action--level-2">
          <button
            class="floating-action__trigger"
            onClick={() => {
              props.onAddJudge();
              setDialogOpen(true);
            }}
          >
            <span class="floating-action__label">
              {i18n.t("MY.COMPETITIONS.EVENT_JUDGES.ADD_JUDGE")}
            </span>
            <span class="floating-action__circle">
              <AtomSvgIcon
                src={plusIcon}
                alt={i18n.t("MY.COMPETITIONS.EVENT_JUDGES.ADD_JUDGE")}
                tinted
              />
            </span>
          </button>
        </div>
      </Show>
      <Show
        when={props.judges.length > 0}
        fallback={<p>{i18n.t("MY.COMPETITIONS.EVENT_JUDGES.NO_JUDGES")}</p>}
      >
        {listContent()}
      </Show>
      <AtomDialog
        closeButtonText={i18n.t("MY.COMPETITIONS.EVENT_JUDGES.CLOSE_DIALOG")}
        content={
          <Show when={props.judgeDialogDraft}>
            {(draft) => (
              <JudgeEditorForm
                draft={draft}
                onCommit={props.onCommitJudge}
                onDraftChange={props.onJudgeDraftChange}
                onCancel={() => {
                  setDialogOpen(false);
                }}
                onCreate={() => {
                  props.onCreateJudge();
                  setDialogOpen(false);
                }}
                judgeOptions={judgeOptions()}
                displaySave={props.isCreatingJudge}
                mainJudgeTakenBy={mainJudgeTakenBy(draft())}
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
