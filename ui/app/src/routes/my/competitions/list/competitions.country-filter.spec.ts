import { expect } from "@playwright/test";
import { organizerTest } from "@test/utils/authFixtures";
import { openFilters } from "@test/utils/collapsibleFilters";

organizerTest.describe("My competitions - country filter", () => {
  organizerTest(
    "asks the API for the competitions of the chosen country",
    async ({ page }) => {
      const countries: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (
          url.pathname.endsWith("/secured/competitions") &&
          url.searchParams.has("country")
        ) {
          countries.push(url.searchParams.get("country") as string);
        }
      });

      await page.goto("/my/competitions/list");
      await expect(
        page.getByText("Barcelona Spring Trial", { exact: true }),
      ).toBeVisible({ timeout: 15000 });

      await openFilters(page);
      await page.getByRole("button", { name: /Country/ }).click();
      await page.getByRole("option", { name: "France" }).click();

      // Both mock competitions are Spanish, so filtering by France empties the list.
      await expect.poll(() => countries).toContain("fr");
      await expect(
        page.getByText("No results match the filter."),
      ).toBeVisible();

      // Folded again, the filters row still says which country is applied.
      const filters = page.getByRole("button", { name: /^Filters/ });
      await filters.click();
      await expect(filters).toHaveAttribute("aria-expanded", "false");
      await expect(filters).toContainText("FR");

      await openFilters(page);
      await page.getByRole("button", { name: /Country/ }).click();
      await page.getByRole("option", { name: "Spain" }).click();
      await expect(
        page.getByText("Barcelona Spring Trial", { exact: true }),
      ).toBeVisible();
    },
  );
});
