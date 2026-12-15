import { createSignal, Show } from "solid-js";
import type { StageEventClassificationItemResponseDTO } from "@/services/fetch-stages/fetchStages.types";
import type { TrendDirection } from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/classificationCard.utils";
import ObdxCompetitorHeader from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/ObdxCompetitorHeader";
import ObdxClassificationContent from "@/components/routes/stages/$id/events/$eventId/obdx/ObdxClassificationContent";
import PinButton from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/pin-button/PinButton";
import { useI18n } from "@/stores/i18n/i18n";
import "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/styles.css";

type ObdxPinnedRowProps = {
  competitor: StageEventClassificationItemResponseDTO;
  trend?: TrendDirection;
  pinDisabled: boolean;
  onTogglePin: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function ObdxPinnedRow(props: ObdxPinnedRowProps) {
  const { t } = useI18n();
  const [detailOpen, setDetailOpen] = createSignal(false);

  const toggle = () => props.onOpenChange(!props.open);

  const handleHeadClick = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    toggle();
  };

  return (
    <div
      class="obdx-clf-pinned-row"
      classList={{ "obdx-clf-pinned-row--open": props.open }}
    >
      <div class="obdx-clf-pinned-row__head" onClick={handleHeadClick}>
        <div class="obdx-clf-pinned-row__competitor">
          <ObdxCompetitorHeader
            competitor={props.competitor}
            trend={props.trend}
          />
        </div>
        <Show when={!props.open}>
          <span class="obdx-clf-pinned-row__total text-heading-xs">
            {props.competitor.totalScore ?? "—"}
          </span>
        </Show>
        <PinButton
          pinned
          disabled={props.pinDisabled}
          onToggle={props.onTogglePin}
        />
        <button
          type="button"
          class="obdx-clf-pinned-row__expander"
          aria-label={
            props.open
              ? t("STAGES.CLASSIFICATION_CARD.CLOSE")
              : t("STAGES.CLASSIFICATION_CARD.SEE_MORE")
          }
          aria-expanded={props.open}
          onClick={toggle}
        >
          {props.open ? "▾" : "▸"}
        </button>
      </div>
      <Show when={props.open}>
        <div class="obdx-clf-pinned-row__content">
          <ObdxClassificationContent
            competitor={props.competitor}
            open={detailOpen()}
            onOpenChange={setDetailOpen}
          />
        </div>
      </Show>
    </div>
  );
}
