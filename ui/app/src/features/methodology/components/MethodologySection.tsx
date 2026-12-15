import type { JSX } from "solid-js";

type Props = {
  discipline: "k9x" | "obdx";
  eyebrow: string;
  title: string;
  lede: string;
  note: string;
  children: JSX.Element;
};

export default function MethodologySection(props: Props) {
  return (
    <section class="methodology-page__section">
      <div
        class={`methodology-page__eyebrow methodology-page__eyebrow--${props.discipline} text-caption-md`}
      >
        {props.eyebrow}
      </div>
      <h2 class="methodology-page__section-title text-heading-xs">
        {props.title}
      </h2>
      <p class="methodology-page__lede text-body-md">{props.lede}</p>
      {props.children}
      <p
        class={`methodology-page__note methodology-page__note--${props.discipline} text-body-sm`}
      >
        {props.note}
      </p>
    </section>
  );
}
