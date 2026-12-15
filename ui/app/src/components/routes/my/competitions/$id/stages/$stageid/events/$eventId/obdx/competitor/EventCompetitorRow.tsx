import { Show } from "solid-js";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import checkIcon from "@/assets/miscelaneous/check.svg";
import trashIcon from "@/assets/miscelaneous/trash.svg";
import ConfirmActionButton from "@/components/common/confirm-action-button/ConfirmActionButton";
import BihIndicator from "@/components/common/bih-indicator/BihIndicator";
import ReserveIndicator from "@/components/common/reserve-indicator/ReserveIndicator";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import SexIcon from "@/components/common/sex-icon/SexIcon";
import NotCompetingIndicator from "@/components/common/not-competing-indicator/NotCompetingIndicator";
import type { EventCompetitorDetail } from "@/services/secured/event-crud/eventCrud.types";
import type { DogSex } from "@/services/secured/dog-crud/dogCrud.types";
import { useI18n } from "@/stores/i18n/i18n";
import "./styles.css";

export type EventCompetitorRowDetails = {
  name: string;
  handler: string;
  origin: string;
  team: string;
  country: string;
  sex?: DogSex;
};

type EventCompetitorRowProps = {
  competitor: EventCompetitorDetail;
  details: EventCompetitorRowDetails;
  primaryLabel?: string;
  onPrimary?: () => void;
  pending: boolean;
  onAccept?: () => void;
  removeLabel?: string;
  onRemove?: () => void;
};

export default function EventCompetitorRow(props: EventCompetitorRowProps) {
  const i18n = useI18n();

  const sub = () =>
    [props.details.handler, props.details.team, props.details.origin]
      .filter(Boolean)
      .join(" · ");

  return (
    <article
      class="event-competitor-row"
      classList={{
        "event-competitor-row--not-competing": props.competitor.notCompeting,
      }}
    >
      <Show when={props.onPrimary}>
        <button
          type="button"
          class="event-competitor-row__primary"
          aria-label={`${props.primaryLabel}: ${props.details.name}`}
          onClick={() => props.onPrimary?.()}
        />
      </Show>
      <span class="event-competitor-row__order text-heading-xs">
        #{props.competitor.position}
      </span>
      <div class="event-competitor-row__main">
        <span class="event-competitor-row__name text-body-md">
          <Show when={props.details.country}>
            <CountryFlag country={props.details.country} />
          </Show>
          <span class="event-competitor-row__dog">{props.details.name}</span>
          <Show when={props.details.sex}>
            <SexIcon sex={props.details.sex} />
          </Show>
          <Show when={props.competitor.notCompeting}>
            <NotCompetingIndicator />
          </Show>
          <Show when={props.competitor.bih}>
            <BihIndicator />
          </Show>
          <Show when={props.competitor.reserve}>
            <ReserveIndicator />
          </Show>
          <Show when={props.pending}>
            <span class="event-competitor-row__pending text-caption-sm">
              {i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.PENDING")}
            </span>
          </Show>
        </span>
        <span class="event-competitor-row__sub text-caption-md">{sub()}</span>
      </div>
      <div class="event-competitor-row__actions">
        <Show when={props.onAccept}>
          <button
            type="button"
            class="event-competitor-row__icon-action event-competitor-row__icon-action--accept"
            title={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_ENROLL")}
            onClick={() => props.onAccept?.()}
          >
            <AtomSvgIcon
              src={checkIcon}
              alt={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_ENROLL")}
              tinted
            />
          </button>
        </Show>
        <Show when={props.onRemove}>
          <ConfirmActionButton
            text={props.details.handler}
            onConfirm={() => props.onRemove?.()}
            triggerClass="event-competitor-row__icon-action"
          >
            <AtomSvgIcon src={trashIcon} alt={props.removeLabel ?? ""} tinted />
          </ConfirmActionButton>
        </Show>
        <span class="event-competitor-row__chevron" aria-hidden="true">
          <Show when={props.onPrimary}>›</Show>
        </span>
      </div>
    </article>
  );
}
