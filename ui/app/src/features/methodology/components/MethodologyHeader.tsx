import type { JSX } from "solid-js";

type Props = {
  title: string;
  subtitle: string;
  children?: JSX.Element;
};

export default function MethodologyHeader(props: Props) {
  return (
    <header class="methodology-page__header">
      <h1 class="methodology-page__title">{props.title}</h1>
      <p class="methodology-page__subtitle text-body-md">{props.subtitle}</p>
      {props.children}
    </header>
  );
}
