import type { JSX } from "solid-js";
import "./styles.css";

type SummaryToggleProps = {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: JSX.Element;
};

export default function SummaryToggle(props: SummaryToggleProps) {
  return (
    <button
      type="button"
      class="summary-toggle text-caption-lg"
      aria-expanded={props.open}
      aria-label={props.label}
      onClick={() => props.onToggle()}
    >
      <span class="summary-toggle__text">
        {props.open ? props.label : props.children}
      </span>
      <span aria-hidden="true">{props.open ? "▾" : "▸"}</span>
    </button>
  );
}
