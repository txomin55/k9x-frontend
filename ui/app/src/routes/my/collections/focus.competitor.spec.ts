import { expect } from "@playwright/test";
import { competitorTest } from "@test/utils/authFixtures";
import {
  defaultCollectionDetail,
  SINGLE_JUDGE,
  setupCollectionScoring,
} from "@test/api-mocks/collections";
import { dismissPendingCollections } from "@test/utils/pendingCollectionsDialog";
import type { CollectionResponseDTO } from "@/services/secured/collection-crud/collectionCrud.types";

const twoExerciseDetail: CollectionResponseDTO = structuredClone(
  defaultCollectionDetail,
);
twoExerciseDetail.obdx.competitors[0].exercises.push({
  exercise: { id: "ex-2", name: "Recall", position: 2 },
  collectionScores: [{ judge: SINGLE_JUDGE, score: null }],
});

const twoCompetitorDetail: CollectionResponseDTO =
  structuredClone(twoExerciseDetail);
const secondCompetitor = structuredClone(
  twoCompetitorDetail.obdx.competitors[0],
);
secondCompetitor.competitor = {
  ...secondCompetitor.competitor,
  dog: { id: "dog-2", name: "Luna" },
  position: 2,
  competitorNumber: 2,
  owner: "Luis Gomez",
  handler: "Luis Gomez",
};
twoCompetitorDetail.obdx.competitors.push(secondCompetitor);

competitorTest.describe("Collection scoring focus - competitor", () => {
  competitorTest(
    "keeps the next exercise focused when it is tapped right after typing a score",
    async ({ page }) => {
      await setupCollectionScoring(page, twoExerciseDetail);
      const savedScores: number[] = [];
      page.on("request", (request) => {
        if (request.method() === "PUT" && request.url().includes("/score")) {
          savedScores.push(request.postDataJSON().score);
        }
      });

      await page.goto("/my/collections/list");
      await dismissPendingCollections(page);
      await page.getByRole("button", { name: "Collect", exact: true }).click();
      await page.getByRole("button", { name: "Competitors" }).click();
      await page.keyboard.type("Ana Perez");
      await page.keyboard.press("Enter");

      const [firstScore, secondScore] = [
        page.getByRole("spinbutton").nth(0),
        page.getByRole("spinbutton").nth(1),
      ];
      await expect(secondScore).toBeVisible();

      await firstScore.click();
      await page.keyboard.type("8");
      await secondScore.click();
      await page.keyboard.type("7");

      await expect(secondScore).toBeFocused();
      await expect(secondScore).toHaveValue("7");
      await secondScore.blur();

      await expect(firstScore).toHaveValue("8");
      await expect.poll(() => savedScores).toEqual([8, 7]);
    },
  );

  competitorTest(
    "shows the next competitor's own empty scores after scoring the previous one",
    async ({ page }) => {
      await setupCollectionScoring(page, twoCompetitorDetail);
      const savedScores: { dog: string; score: number }[] = [];
      page.on("request", (request) => {
        if (request.method() === "PUT" && request.url().includes("/score")) {
          const body = request.postDataJSON();
          savedScores.push({ dog: body.dogIdentification, score: body.score });
        }
      });

      await page.goto("/my/collections/list");
      await dismissPendingCollections(page);
      await page.getByRole("button", { name: "Collect", exact: true }).click();
      const selectCompetitor = async (name: string) => {
        await page.getByRole("button", { name: "Competitors" }).click();
        await page.getByRole("option", { name }).click();
      };

      await selectCompetitor("#1 Rex");
      const firstScore = page.getByRole("spinbutton").nth(0);
      await firstScore.click();
      await page.keyboard.type("8");
      await firstScore.blur();
      await expect
        .poll(() => savedScores)
        .toEqual([{ dog: "dog-1", score: 8 }]);

      await selectCompetitor("#2 Luna");
      await expect(firstScore).toHaveValue("");
      await expect(page.getByRole("spinbutton").nth(1)).toHaveValue("");
      await firstScore.click();
      await page.keyboard.type("9");
      await firstScore.blur();

      await expect(firstScore).toHaveValue("9");
      await expect
        .poll(() => savedScores)
        .toEqual([
          { dog: "dog-1", score: 8 },
          { dog: "dog-2", score: 9 },
        ]);
    },
  );

  competitorTest(
    "clears the score and warns when the server rejects it",
    async ({ page }) => {
      await setupCollectionScoring(page, twoExerciseDetail);
      await page.route("**/secured/obdx/events/*/score", (route) =>
        route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ message: "Score rejected" }),
        }),
      );

      await page.goto("/my/collections/list");
      await dismissPendingCollections(page);
      await page.getByRole("button", { name: "Collect", exact: true }).click();
      await page.getByRole("button", { name: "Competitors" }).click();
      await page.getByRole("option", { name: "#1 Rex" }).click();

      const firstScore = page.getByRole("spinbutton").nth(0);
      await firstScore.click();
      await page.keyboard.type("8");
      await page.keyboard.press("Tab");

      await expect(page.getByRole("status")).toBeVisible();
      await expect(firstScore).toHaveValue("");
    },
  );
});
