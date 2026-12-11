import { expect } from "@playwright/test";
import { competitorTest } from "@test/utils/authFixtures";
import { setupCollectionYellowCard } from "@test/api-mocks/collections";
import { verifyLocalFirstWrite } from "@test/utils/localFirst";
import { dismissPendingCollections } from "@test/utils/pendingCollectionsDialog";

competitorTest.describe("Collection yellow card (write) - collector", () => {
  competitorTest(
    "registers a yellow card with the collector's own judge, queues it offline, and flushes on reconnect",
    async ({ page, context }) => {
      await setupCollectionYellowCard(page);

      await page.goto("/my/collections/list");
      await dismissPendingCollections(page);
      await page.getByRole("button", { name: "Collect", exact: true }).click();

      const yellowCardButton = page
        .getByRole("button", { name: "Yellow card" })
        .first();
      await expect(yellowCardButton).toBeVisible();
      const dialog = page.getByRole("dialog");

      await verifyLocalFirstWrite(page, context, {
        mutation: { method: "PUT", urlIncludes: "/yellow-card" },
        entityType: "yellow-card",
        performMutation: async () => {
          await page.getByRole("button", { name: "Competitors" }).click();
          await page.keyboard.press("ArrowDown");
          await page.keyboard.press("Enter");

          await yellowCardButton.click();

          await dialog.getByRole("button", { name: "Exercise" }).click();
          await page.keyboard.press("ArrowDown");
          await page.keyboard.press("Enter");

          await dialog
            .getByRole("button", { name: "Register", exact: true })
            .click();
        },
        assertOptimistic: async () => {
          await expect(dialog).toBeHidden();
          await expect(page.getByText("Yellow card registered")).toBeVisible();
          await expect(
            page
              .locator(".collection-exercise-scores")
              .getByRole("img", { name: "Yellow card" }),
          ).toBeVisible();
        },
        assertRehydrated: async () => {
          await dismissPendingCollections(page);
          await expect(yellowCardButton).toBeVisible();
        },
      });
    },
  );
});
