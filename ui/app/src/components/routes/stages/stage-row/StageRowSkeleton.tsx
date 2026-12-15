import { For } from "solid-js";
import AtomSkeleton from "@lib/components/atoms/skeleton/AtomSkeleton";
import "./styles.css";

export default function StageRowSkeleton(props: { count?: number }) {
  return (
    <For each={Array.from({ length: props.count ?? 3 })}>
      {() => (
        <div class="stage-row" aria-hidden="true">
          <div class="stage-row__head">
            <div class="stage-row__title">
              <AtomSkeleton
                variant="rectangular"
                width="var(--unit-3)"
                height="var(--unit-2)"
                radius="var(--radius-sm)"
              />
              <AtomSkeleton width="55%" height="var(--text-heading-xs)" />
            </div>
          </div>
          <AtomSkeleton width="75%" />
          <div class="stage-row__events">
            <AtomSkeleton
              variant="rectangular"
              width="var(--unit-10)"
              height="var(--unit-4)"
              radius="var(--radius-full)"
            />
            <AtomSkeleton
              variant="rectangular"
              width="var(--unit-10)"
              height="var(--unit-4)"
              radius="var(--radius-full)"
            />
          </div>
        </div>
      )}
    </For>
  );
}
