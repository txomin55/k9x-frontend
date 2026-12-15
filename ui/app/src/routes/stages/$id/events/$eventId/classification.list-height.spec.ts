import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { loggedOutTest } from "@test/utils/authFixtures";
import { setRouteResponses } from "@test/utils/playwrightMockingUtils";
import type {
  StageEventClassificationItemResponseDTO,
  StageEventClassificationResponseDTO,
} from "@/services/fetch-stages/fetchStages.types";

const CLASSIFICATION_URL = "/stages/stage-1/events/evt-1/classification";
const COMPETITOR_COUNT = 8;
const HEIGHT_TOLERANCE = 4;

const makeCompetitor = (
  position: number,
): StageEventClassificationItemResponseDTO => ({
  country: { id: "ES", name: "Spain" },
  dog: { id: `dog-${position}`, name: `Dog ${position}` },
  exercises: [
    {
      exercise: { id: "ex-1", name: "Heel work" },
      scores: [
        {
          judge: { id: "judge-1", name: "Maria Lopez" },
          value: 8,
          scoreRating: 1,
          applies: true,
        },
      ],
      exerciseScore: 8,
      scoreRating: 1,
      totalScore: 8,
      tags: [],
      yellowCards: [],
      redCard: null,
    },
  ],
  owner: `Owner ${position}`,
  handler: `Handler ${position}`,
  position,
  competitorNumber: position,
  scoreRating: 1,
  status: "COMPLETED",
  team: `Team ${position}`,
  totalScore: 300 - position,
  tied: false,
  startOrder: COMPETITOR_COUNT + 1 - position,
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
    competitors: Array.from({ length: COMPETITOR_COUNT }, (_, index) =>
      makeCompetitor(index + 1),
    ),
  },
};

const mockClassification = (page: Page) =>
  setRouteResponses(page, {
    method: "GET",
    payload: classification,
    pathname: "/events/*/classification",
  });

const headerToggle = (page: Page) =>
  page
    .locator(".classification__mobile-collapsible-row")
    .getByRole("button")
    .first();

/** The list must run all the way down to the bottom of the page area, no more, no less. */
const expectListFillsViewport = async (page: Page) => {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const list = document.querySelector<HTMLElement>(".obdx-clf__list");
          const shell = document.querySelector<HTMLElement>(".app-shell");
          if (!list || !shell) return null;
          const shellStyle = getComputedStyle(shell);
          const available =
            shell.getBoundingClientRect().bottom -
            parseFloat(shellStyle.paddingBottom);
          return Math.abs(list.getBoundingClientRect().bottom - available);
        }),
      { timeout: 4_000 },
    )
    .toBeLessThanOrEqual(HEIGHT_TOLERANCE);
};

/** Nothing outside the list may scroll: the page itself must stay inside the viewport. */
const expectNoPageScroll = async (page: Page) => {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const content = document.querySelector<HTMLElement>(
          ".app-layout__content",
        );
        if (!content) return null;
        return [
          content.scrollHeight - content.clientHeight,
          document.documentElement.scrollHeight - window.innerHeight,
        ];
      }),
    )
    .toEqual([0, 0]);
};

loggedOutTest.describe("Classification list height", () => {
  loggedOutTest(
    "keeps the list at the full available height while the header collapses and expands",
    async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        if (text.includes("Failed to load resource")) return;
        pageErrors.push(text);
      });

      await mockClassification(page);
      await page.goto(CLASSIFICATION_URL);

      await expect(
        page.locator(".obdx-clf__list .obdx-clf__position").first(),
      ).toBeVisible();
      await expectListFillsViewport(page);
      await expectNoPageScroll(page);

      await headerToggle(page).click();
      await expectListFillsViewport(page);
      await expectNoPageScroll(page);

      await headerToggle(page).click();
      await expectListFillsViewport(page);
      await expectNoPageScroll(page);

      expect(pageErrors).toEqual([]);
    },
  );

  loggedOutTest(
    "keeps the list at the full available height after pinning and expanding a competitor",
    async ({ page }) => {
      await mockClassification(page);
      await page.goto(CLASSIFICATION_URL);

      const firstCard = page.locator(".obdx-clf__list > .card").first();
      await expect(firstCard).toBeVisible();

      await firstCard.getByRole("button", { name: "Pin", exact: true }).click();
      await expect(page.locator(".obdx-clf__pinned")).toBeVisible();
      await expectListFillsViewport(page);

      const pinned = page.locator(".obdx-clf__pinned");
      await pinned.getByRole("button", { name: "Show scores" }).click();
      await pinned.getByRole("button", { name: "See detail" }).click();
      await expectListFillsViewport(page);
      await expectNoPageScroll(page);
    },
  );

  loggedOutTest(
    "keeps the list scrollable with several pins at 380px",
    async ({ page }) => {
      await page.setViewportSize({ width: 380, height: 760 });
      await mockClassification(page);
      await page.goto(`${CLASSIFICATION_URL}?pinned=dog-1,dog-2,dog-3,dog-4`);

      const pinned = page.locator(".obdx-clf__pinned");
      await expect(pinned.locator(".obdx-clf-pinned-row")).toHaveCount(4);

      await expect
        .poll(() =>
          pinned.locator(".obdx-clf__pinned-list").evaluate((list) => {
            const rows = list.querySelectorAll(".obdx-clf-pinned-row");
            const third = rows[2].getBoundingClientRect();
            return {
              fitsThreeRows:
                Math.abs(
                  list.getBoundingClientRect().bottom - third.bottom,
                ) <= 2,
              scrolls: list.scrollHeight > list.clientHeight,
            };
          }),
        )
        .toEqual({ fitsThreeRows: true, scrolls: true });

      const listHeight = await page
        .locator(".obdx-clf__list")
        .evaluate((element) => element.clientHeight);
      expect(listHeight).toBeGreaterThan(250);
      await expectListFillsViewport(page);
      await expectNoPageScroll(page);

      await pinned.getByRole("button", { name: /Pinned \(4\)/ }).click();
      await expect(pinned.locator(".obdx-clf-pinned-row")).toHaveCount(0);
      await expectListFillsViewport(page);
    },
  );
});
