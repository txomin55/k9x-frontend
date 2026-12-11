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
});
