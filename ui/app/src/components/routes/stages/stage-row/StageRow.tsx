import { For, Show } from "solid-js";
import { Link } from "@tanstack/solid-router";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import StatusBadge from "@/components/common/status-badge/StatusBadge";
import StageNotificationsToggle from "@/components/common/stage-notifications-toggle/StageNotificationsToggle";
import RankBadge from "@/components/common/rank-badge/RankBadge";
import AwardBadges from "@/components/common/award-badges/AwardBadges";
import type {
  ExtractionResponseDTO,
  StageEventSummaryResponseDTO,
} from "@/services/fetch-stages/fetchStages.types";
import { useI18n } from "@/stores/i18n/i18n";
import { useAuthUser } from "@/stores/auth/auth";
import { startGoogleInteractiveLogin } from "@/utils/google-auth/googleAuth";
import { canSeeClassification } from "@/utils/event";
import { isStageLive, STAGE_STATUS } from "@/utils/stage";
import { formatOptionalDate, formatStageDateRange } from "@/utils/date";
import "./styles.css";

export interface StageRowProps {
  id: string;
  name: string;
  country: string;
  status?: string;
  from: number;
  to: number;
  competitionName?: string;
  address?: string;
  events: StageEventSummaryResponseDTO[];
  includesRankings?: boolean;
  extraction?: ExtractionResponseDTO;
  onEnroll?: (eventId: string) => void;
}

export default function StageRow(props: StageRowProps) {
  const i18n = useI18n();
  const user = useAuthUser();

  const eventIds = () => props.events.map((event) => event.id);

  const meta = () =>
    [
      props.competitionName,
      formatStageDateRange(props.from, props.to),
      props.address,
    ].filter(Boolean);

  const enrollLabel = () =>
    user()
      ? i18n.t("STAGES.INFO.ENROLL")
      : i18n.t("STAGES.INFO.LOGIN_TO_ENROLL");

  const enrollTitle = (event: StageEventSummaryResponseDTO) =>
    event.enrollmentDeadline
      ? `${enrollLabel()} · ${formatOptionalDate(event.enrollmentDeadline)}`
      : enrollLabel();

  const enroll = (eventId: string) =>
    user() ? props.onEnroll?.(eventId) : startGoogleInteractiveLogin();

  const chipContent = (event: StageEventSummaryResponseDTO) => (
    <>
      <RankBadge rank={event.rank} />
      <span class="stage-row__event-name">{event.name}</span>
      <AwardBadges awards={event.awards} />
    </>
  );

  return (
    <article class="stage-row">
      <div class="stage-row__head">
        <Show
          when={props.status !== STAGE_STATUS.FINISHED && props.events.length}
        >
          <div class="stage-row__action">
            <StageNotificationsToggle eventIds={eventIds()} />
          </div>
        </Show>
        <div class="stage-row__title">
          <CountryFlag country={props.country} alt="" />
          <Link
            class="stage-row__name text-heading-xs"
            to="/stages/$id/info"
            params={{ id: props.id }}
          >
            {props.name}
          </Link>
          <Show when={props.includesRankings || Boolean(props.extraction)}>
            <span class="stage-row__marks">
              <Show when={props.includesRankings}>
                <span title={i18n.t("STAGES.STAGE_CARD.INCLUDES_RANKINGS")}>
                  *
                </span>
              </Show>
              <Show when={props.extraction}>
                <span title={i18n.t("COMMON.EXTRACTION_BANNER.MESSAGE_SHORT")}>
                  *
                </span>
              </Show>
            </span>
          </Show>
          <Show when={props.status && isStageLive(props.status)}>
            <StatusBadge status={props.status!} dotMode />
          </Show>
        </div>
        <span class="stage-row__chevron" aria-hidden="true">
          ›
        </span>
      </div>
      <span class="stage-row__meta text-caption-md">{meta().join(" · ")}</span>
      <Show when={props.events.length}>
        <div class="stage-row__events">
          <For each={props.events}>
            {(event) => (
              <span class="stage-row__event-group">
                <Show
                  when={canSeeClassification(event.status)}
                  fallback={
                    <span
                      class="stage-row__event"
                      classList={{
                        "stage-row__event--joined": event.enrollmentOpened,
                      }}
                    >
                      {chipContent(event)}
                    </span>
                  }
                >
                  <Link
                    class="stage-row__event stage-row__event--link"
                    classList={{
                      "stage-row__event--joined": event.enrollmentOpened,
                    }}
                    to="/stages/$id/events/$eventId/classification"
                    params={{ id: props.id, eventId: event.id }}
                    aria-label={`${i18n.t("STAGES.STAGE_CARD.SEE_CLASSIFICATION")}: ${event.name}`}
                  >
                    {chipContent(event)}
                    <span class="stage-row__event-chevron" aria-hidden="true">
                      ›
                    </span>
                  </Link>
                </Show>
                <Show when={event.enrollmentOpened}>
                  <button
                    type="button"
                    class="stage-row__enroll"
                    title={enrollTitle(event)}
                    aria-label={`${enrollLabel()}: ${event.name}`}
                    onClick={() => enroll(event.id)}
                  >
                    + {enrollLabel()}
                  </button>
                </Show>
              </span>
            )}
          </For>
        </div>
      </Show>
    </article>
  );
}
