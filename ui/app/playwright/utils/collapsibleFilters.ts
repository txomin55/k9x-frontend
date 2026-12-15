import type { Page } from "@playwright/test";

/**
 * On a phone the list filters start folded behind a "Filters" row that lists the active ones. Unfolds them
 * when they are folded and leaves them alone otherwise, so it can run before any filter interaction.
 */
export const openFilters = async (page: Page) => {
  const trigger = page.getByRole("button", { name: /^Filters/ });
  await trigger.waitFor();
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click();
  }
};
