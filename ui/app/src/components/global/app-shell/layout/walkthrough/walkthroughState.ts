import { createSignal } from "solid-js";

const WALKTHROUGH_DISABLED_KEY = "k9x_walkthrough_disabled";
const WALKTHROUGH_REQUESTED_KEY = "k9x_walkthrough_requested";

export const isWalkthroughDisabled = () =>
  Boolean(globalThis.localStorage?.getItem(WALKTHROUGH_DISABLED_KEY));

const isWalkthroughRequested = () =>
  Boolean(globalThis.sessionStorage?.getItem(WALKTHROUGH_REQUESTED_KEY));

const [isWalkthroughPending, setIsWalkthroughPending] = createSignal(
  isWalkthroughRequested() && !isWalkthroughDisabled(),
);

export const requestWalkthrough = () => {
  if (isWalkthroughDisabled()) return;
  globalThis.sessionStorage.setItem(WALKTHROUGH_REQUESTED_KEY, "true");
  setIsWalkthroughPending(true);
};

export const completeWalkthrough = () => {
  globalThis.sessionStorage?.removeItem(WALKTHROUGH_REQUESTED_KEY);
  setIsWalkthroughPending(false);
};

export { isWalkthroughPending };
