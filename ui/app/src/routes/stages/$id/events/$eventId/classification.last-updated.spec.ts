import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { loggedOutTest } from "@test/utils/authFixtures";
import { defaultClassification } from "@test/api-mocks/classification";
import { setRouteResponses } from "@test/utils/playwrightMockingUtils";

const CLASSIFICATION_URL = "/stages/stage-1/events/evt-1/classification";

const mockClassification = (page: Page, lastUpdated: number) =>
  setRouteResponses(page, {
    method: "GET",
    payload: { ...defaultClassification, lastUpdated },
    pathname: "/events/*/classification",
  });

loggedOutTest.describe("Classification last update", () => {
  loggedOutTest("shows when the scores were last updated", async ({ page }) => {
    await mockClassification(page, Date.UTC(2026, 11, 12, 10, 30));
    await page.goto(CLASSIFICATION_URL);

    await expect(page.getByText("Last updated")).toBeVisible();
    await expect(page.getByText(/Dec 12, 2026/)).toBeVisible();
  });

  loggedOutTest(
    "leaves the last update out while there are no scores yet",
    async ({ page }) => {
      await mockClassification(page, 0);
      await page.goto(CLASSIFICATION_URL);

      await expect(page.getByText("Rex", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("Last updated")).toHaveCount(0);
      await expect(page.getByText(/1970/)).toHaveCount(0);
    },
  );
});
