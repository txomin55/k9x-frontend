import { Show } from "solid-js";
import { Link } from "@tanstack/solid-router";
import type { StageEventClassificationItemResponseDTO } from "@/services/fetch-stages/fetchStages.types";
import {
  hasScoreDetail,
  isLive,
  type TrendDirection,
} from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/classificationCard.utils";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import BihIndicator from "@/components/common/bih-indicator/BihIndicator";
import ReserveIndicator from "@/components/common/reserve-indicator/ReserveIndicator";
import NotCompetingIndicator from "@/components/common/not-competing-indicator/NotCompetingIndicator";
import AwardBadges from "@/components/common/award-badges/AwardBadges";
import PositionBadge from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/position-badge/PositionBadge";
import ObdxScoreStrip from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/ObdxScoreStrip";
import ObdxExerciseDetailTable from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/ObdxExerciseDetailTable";
import PinButton from "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/atoms/pin-button/PinButton";
import { useI18n } from "@/stores/i18n/i18n";
import "@/components/routes/stages/$id/events/$eventId/obdx/classification-card/styles.css";

type ObdxClassificationRowProps = {
  competitor: StageEventClassificationItemResponseDTO;
  trend?: TrendDirection;
  pinned: boolean;
  pinDisabled: boolean;
  onTogglePin: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showScores?: boolean;
};

export default function ObdxClassificationRow(
  props: ObdxClassificationRowProps,
) {
  const { t } = useI18n();
  const hasDetail = () => hasScoreDetail(props.competitor);
  const canOpen = () => hasDetail() || !props.showScores;
  const showStrip = () =>
    props.open ||
    (props.showScores && (props.competitor.exercises?.length ?? 0) > 0);

  const chevron = () => (
    <span
      class="obdx-clf-row__chevron"
      classList={{ "obdx-clf-row__chevron--hidden": !canOpen() }}
      aria-hidden="true"
    >
      {props.open ? "▾" : "▸"}
    </span>
  );

  return (
    <article
      class="obdx-clf-row"
      classList={{ "obdx-clf-row--open": props.open }}
    >
      <div class="obdx-clf-row__summary">
        <Show when={canOpen()}>
          <button
            type="button"
            class="obdx-clf-row__toggle"
            aria-label={
              props.open
                ? t("STAGES.CLASSIFICATION_CARD.CLOSE")
                : t("STAGES.CLASSIFICATION_CARD.SEE_DETAIL")
            }
            aria-expanded={props.open}
            onClick={() => props.onOpenChange(!props.open)}
          />
        </Show>
        <div class="obdx-clf-row__head">
          <div class="obdx-clf-row__position">
            <PositionBadge
              position={props.competitor.position}
              tied={props.competitor.tied}
              live={isLive(props.competitor.status)}
              trend={props.trend}
            />
          </div>
          <div class="obdx-clf-row__main">
            <span class="obdx-clf-row__name text-body-md">
              <Show when={props.competitor.country}>
                <CountryFlag country={props.competitor.country.id} />
              </Show>
              <Link
                class="obdx-clf-row__dog list-table__link"
                to="/dogs/$identification"
                params={{ identification: props.competitor.dog.id }}
              >
                {props.competitor.dog.name}
              </Link>
              <Show when={props.competitor.bih}>
                <BihIndicator />
              </Show>
              <Show when={props.competitor.reserve}>
                <ReserveIndicator />
              </Show>
              <Show when={props.competitor.notCompeting}>
                <NotCompetingIndicator />
              </Show>
              <AwardBadges awards={props.competitor.awards} />
            </span>
            <span class="obdx-clf-row__sub text-caption-md">
              <Show when={props.competitor.handler}>
                <span class="obdx-clf-row__handler">
                  {props.competitor.handler}
                </span>
              </Show>
              <Show when={props.competitor.competitorNumber}>
                <span class="obdx-clf-row__number">
                  #{props.competitor.competitorNumber}
                </span>
              </Show>
            </span>
          </div>
          <div class="obdx-clf-row__score">
            <span class="obdx-clf-row__total-value text-body-md">
              {props.competitor.totalScore ?? "—"}
            </span>
            <Show when={props.competitor.qualification}>
              <span class="obdx-clf-row__qualification text-caption-sm">
                {props.competitor.qualification}
              </span>
            </Show>
          </div>
          <div class="obdx-clf-row__pin">
            <PinButton
              pinned={props.pinned}
              disabled={props.pinDisabled}
              onToggle={props.onTogglePin}
            />
            <Show when={!props.showScores}>{chevron()}</Show>
          </div>
        </div>
        <Show when={showStrip()}>
          <div class="obdx-clf-row__scores">
            <ObdxScoreStrip exercises={props.competitor.exercises} />
            <Show when={props.showScores}>{chevron()}</Show>
          </div>
        </Show>
      </div>
      <Show when={props.open && hasDetail()}>
        <div class="obdx-clf-row__detail">
          <ObdxExerciseDetailTable competitor={props.competitor} />
        </div>
      </Show>
    </article>
  );
}
