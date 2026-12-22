import { expect } from "@playwright/test";
import { organizerTest } from "@test/utils/authFixtures";
import { openFilters } from "@test/utils/collapsibleFilters";
import { setRouteResponses } from "@test/utils/playwrightMockingUtils";
import { defaultCompetitions } from "@test/api-mocks/competitions";
import { COMPETITION_STATUS } from "@/utils/competition";

organizerTest.describe("My competitions - finished filter", () => {
  organizerTest(
    "hides finished competitions until they are asked for",
    async ({ page }) => {
      await setRouteResponses(page, {
        method: "GET",
        payload: [
          ...defaultCompetitions,
          {
            ...defaultCompetitions[1],
            id: "comp-finished-1",
            name: "Granada Past Cup",
            status: COMPETITION_STATUS.FINISHED,
          },
        ],
        pathname: "/secured/competitions",
      });

      await page.goto("/my/competitions/list");
      await expect(
        page.getByText("Barcelona Spring Trial", { exact: true }),
      ).toBeVisible({ timeout: 15000 });
      await expect(
        page.getByText("Granada Past Cup", { exact: true }),
      ).toHaveCount(0);

      await openFilters(page);
      const showFinished = page.getByRole("checkbox", {
        name: "Show finished",
      });
      await expect(showFinished).not.toBeChecked();

      await showFinished.check();
      await expect(
        page.getByText("Granada Past Cup", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Barcelona Spring Trial", { exact: true }),
      ).toBeVisible();
      await expect(page).toHaveURL(/finished=true/);

      await openFilters(page);
      await page.getByRole("checkbox", { name: "Show finished" }).uncheck();
      await expect(
        page.getByText("Granada Past Cup", { exact: true }),
      ).toHaveCount(0);
    },
  );
});
