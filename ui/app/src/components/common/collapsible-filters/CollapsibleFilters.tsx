import AtomCollapsible from "@lib/components/atoms/collapsible/AtomCollapsible";
import { createSignal, For, on, createEffect, Show, type JSX } from "solid-js";
import CountryFlag from "@/components/common/country-flag/CountryFlag";
import { useI18n } from "@/stores/i18n/i18n";
import { useDeviceType } from "@/utils/media-query/useDeviceType";
import "./styles.css";

type CollapsibleFiltersProps = {
  class?: string;
  active: Array<JSX.Element | false | null | undefined | "">;
  children: JSX.Element;
};

export function textFilterChip(value: string) {
  const text = value.trim();
  return text ? `“${text}”` : "";
}

export function countryFilterChip(country: string) {
  return country ? (
    <>
      <CountryFlag country={country} alt="" />
      {country.toUpperCase()}
    </>
  ) : (
    ""
  );
}

function chipKey(chip: unknown): string {
  if (Array.isArray(chip)) return chip.map(chipKey).join("");
  if (chip instanceof Node) return chip.textContent ?? "";
  return chip ? String(chip) : "";
}

function isTyping() {
  const el = document.activeElement;
  return (
    el instanceof HTMLInputElement &&
    (el.type === "text" || el.type === "search")
  );
}

export default function CollapsibleFilters(props: CollapsibleFiltersProps) {
  const i18n = useI18n();
  const device = useDeviceType();
  const active = () => props.active.filter(Boolean) as JSX.Element[];
  const [open, setOpen] = createSignal(false);

  createEffect(
    on(
      () => props.active.map(chipKey).join("\u0000"),
      () => {
        if (!isTyping()) setOpen(false);
      },
      { defer: true },
    ),
  );

  const collapseOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !isTyping()) return;
    (document.activeElement as HTMLElement).blur();
    setOpen(false);
  };

  return (
    <Show
      when={device() === "mobile"}
      fallback={<div class={props.class}>{props.children}</div>}
    >
      <div class="collapsible-filters">
        <AtomCollapsible
          size="sm"
          open={open()}
          onOpenChange={setOpen}
          trigger={
            <span class="collapsible-filters__trigger">
              <span class="text-caption-lg">
                {i18n.t("COMMON.FILTERS.TITLE")}
              </span>
              <For each={active()}>
                {(chip) => (
                  <span class="collapsible-filters__chip text-caption-md">
                    {chip}
                  </span>
                )}
              </For>
            </span>
          }
          content={
            <div class={props.class} onKeyDown={collapseOnEnter}>
              {props.children}
            </div>
          }
        />
      </div>
    </Show>
  );
}
