import AtomCollapsible from "@lib/components/atoms/collapsible/AtomCollapsible";
import { For, Show, type JSX } from "solid-js";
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

export default function CollapsibleFilters(props: CollapsibleFiltersProps) {
  const i18n = useI18n();
  const device = useDeviceType();
  const active = () => props.active.filter(Boolean) as JSX.Element[];

  return (
    <Show
      when={device() === "mobile"}
      fallback={<div class={props.class}>{props.children}</div>}
    >
      <div class="collapsible-filters">
        <AtomCollapsible
          size="sm"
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
          content={<div class={props.class}>{props.children}</div>}
        />
      </div>
    </Show>
  );
}
