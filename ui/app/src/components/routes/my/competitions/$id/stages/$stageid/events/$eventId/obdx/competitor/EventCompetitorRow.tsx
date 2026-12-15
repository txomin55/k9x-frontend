import { Show } from "solid-js";
import checkIcon from "@/assets/miscelaneous/check.svg";
import DenseRow, {
  DenseRowIconAction,
  DenseRowRemoveAction,
} from "@/components/common/dense-row/DenseRow";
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
    <DenseRow
      title={props.details.name}
      leading={`#${props.competitor.position}`}
      muted={props.competitor.notCompeting}
      primaryLabel={props.primaryLabel}
      onPrimary={props.onPrimary}
      sub={sub()}
      titleStart={
        <Show when={props.details.country}>
          <CountryFlag country={props.details.country} />
        </Show>
      }
      titleEnd={
        <>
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
        </>
      }
      actions={
        <>
          <Show when={props.onAccept}>
            <DenseRowIconAction
              label={i18n.t("MY.COMPETITIONS.EVENT_COMPETITORS.ACCEPT_ENROLL")}
              icon={checkIcon}
              positive
              onClick={() => props.onAccept?.()}
            />
          </Show>
          <Show when={props.onRemove}>
            <DenseRowRemoveAction
              label={props.removeLabel ?? ""}
              itemName={props.details.handler}
              onConfirm={() => props.onRemove?.()}
            />
          </Show>
        </>
      }
    />
  );
}
