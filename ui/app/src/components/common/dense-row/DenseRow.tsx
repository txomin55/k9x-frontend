import { type JSX, Show } from "solid-js";
import AtomSvgIcon from "@lib/components/atoms/svg-icon/AtomSvgIcon";
import trashIcon from "@/assets/miscelaneous/trash.svg";
import ConfirmActionButton from "@/components/common/confirm-action-button/ConfirmActionButton";
import "./styles.css";

type DenseRowProps = {
  title: string;
  titleStart?: JSX.Element;
  titleEnd?: JSX.Element;
  sub?: JSX.Element;
  leading?: JSX.Element;
  trailing?: JSX.Element;
  actions?: JSX.Element;
  remove?: JSX.Element;
  primaryLabel?: string;
  onPrimary?: () => void;
  muted?: boolean;
  expanded?: boolean;
  detail?: JSX.Element;
};

export default function DenseRow(props: DenseRowProps) {
  const expandable = () => props.expanded !== undefined;

  return (
    <article
      class="dense-row"
      classList={{
        "dense-row--muted": props.muted,
        "dense-row--expandable": expandable(),
        "dense-row--expanded": props.expanded,
      }}
    >
      <Show when={props.onPrimary}>
        <button
          type="button"
          class="dense-row__primary"
          aria-label={`${props.primaryLabel}: ${props.title}`}
          aria-expanded={expandable() ? props.expanded : undefined}
          onClick={() => props.onPrimary?.()}
        />
      </Show>
      <Show when={props.remove}>
        <div class="dense-row__remove">{props.remove}</div>
      </Show>
      <Show when={props.leading}>
        <span class="dense-row__leading text-heading-xs">{props.leading}</span>
      </Show>
      <div class="dense-row__main">
        <span class="dense-row__title text-body-md">
          {props.titleStart}
          <span class="dense-row__title-text">{props.title}</span>
          {props.titleEnd}
        </span>
        <Show when={props.sub}>
          <span class="dense-row__sub text-caption-md">{props.sub}</span>
        </Show>
      </div>
      <Show when={props.trailing}>
        <div class="dense-row__trailing">{props.trailing}</div>
      </Show>
      <div class="dense-row__actions">
        {props.actions}
        <span class="dense-row__chevron" aria-hidden="true">
          <Show when={props.onPrimary}>
            {expandable() ? (props.expanded ? "▾" : "▸") : "›"}
          </Show>
        </span>
      </div>
      <Show when={props.expanded && props.detail}>
        <div class="dense-row__detail">{props.detail}</div>
      </Show>
    </article>
  );
}

export function DenseRowRemoveAction(props: {
  label: string;
  itemName: string;
  onConfirm: () => void;
}) {
  return (
    <ConfirmActionButton
      text={props.itemName}
      confirmText={props.label}
      onConfirm={props.onConfirm}
      triggerClass="dense-row__icon-action dense-row__icon-action--destructive"
    >
      <AtomSvgIcon src={trashIcon} alt={props.label} tinted />
    </ConfirmActionButton>
  );
}

export function DenseRowIconAction(props: {
  label: string;
  icon: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      class="dense-row__icon-action"
      classList={{ "dense-row__icon-action--primary": props.primary }}
      onClick={() => props.onClick()}
    >
      <AtomSvgIcon src={props.icon} alt={props.label} tinted />
    </button>
  );
}
