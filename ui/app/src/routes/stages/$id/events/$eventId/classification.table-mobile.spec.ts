import { expect } from "@playwright/test";
import { loggedOutTest } from "@test/utils/authFixtures";
import { setRouteResponses } from "@test/utils/playwrightMockingUtils";
import type {
  StageEventClassificationItemResponseDTO,
  StageEventClassificationResponseDTO,
} from "@/services/fetch-stages/fetchStages.types";

const makeCompetitor = (
  position: number,
): StageEventClassificationItemResponseDTO => ({
  country: { id: "ES", name: "Spain" },
  dog: {
    id: `dog-${position}`,
    name: `Copper's Sparkling Fix You Kamikaze ${position}`,
  },
  exercises: [],
  owner: `Owner ${position}`,
  handler: `Handler ${position}`,
  position,
  competitorNumber: position,
  scoreRating: 1,
  status: "COMPLETED",
  team: `Team ${position}`,
  totalScore: 300 - position,
  tied: false,
  startOrder: position,
  bih: false,
  reserve: false,
  awards: [],
  qualification: "Excellent",
});

const classification: StageEventClassificationResponseDTO = {
  event: { id: "evt-1", name: "Qualification 1" },
  competitionName: "Qualifications",
  discipline: { id: "disc-1", name: "OBDX" },
  rank: "A",
  stage: { id: "stage-1", name: "Qualifications" },
  configuration: { id: "config-1", name: "FCI Grade 3" },
  lastUpdated: 1_730_050_000_000,
  status: "COMPLETED",
  obdx: {
    scoreCalculation: "AVG",
    judges: [{ id: "judge-1", name: "Maria Lopez" }],
    competitors: Array.from({ length: 3 }, (_, i) => makeCompetitor(i + 1)),
  },
};

loggedOutTest.describe("Classification table view - on a phone", () => {
  loggedOutTest(
    "shows the handler under the dog and never scrolls sideways",
    async ({ page }) => {
      await setRouteResponses(page, {
        method: "GET",
        payload: classification,
        pathname: "/events/*/classification",
      });

      await page.goto("/stages/stage-1/events/evt-1/classification");
      await page.getByText("Table", { exact: true }).click();
      await expect(page.getByRole("radio", { name: "Table" })).toBeChecked();

      const firstRow = page.locator(".obdx-clf-table tbody tr").first();
      await expect(firstRow.getByText("Handler 1")).toBeVisible();

      const overflow = await page.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>(
          ".obdx-clf-table .atom-table__scroller",
        );
        return scroller ? scroller.scrollWidth - scroller.clientWidth : -1;
      });
      expect(overflow).toBe(0);
    },
  );
});
