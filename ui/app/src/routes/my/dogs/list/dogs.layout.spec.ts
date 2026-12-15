import { expect, type Page } from "@playwright/test";
import { competitorTest } from "@test/utils/authFixtures";
import { toDogsPage } from "@test/api-mocks/dogs";
import { setRouteResponses } from "@test/utils/playwrightMockingUtils";

// Short, long and very long names, so the rows that must keep the same height differ in content.
const NAMES = [
  "Rex",
  "Vallhunden Mr Hyde Junior",
  "Wonderful Life Del Mulino Prudenza Bella Absinth Catch Me If You Can",
];

const dogs = Array.from({ length: 60 }, (_, index) => ({
  identification: `dog-${index}`,
  name: `${NAMES[index % 3]} ${index}`,
  image: "",
  breed: { id: "labrador", name: "Labrador Retriever" },
  origin: index % 4 === 0 ? "" : `ES-DOG-${index}`,
  license: `LIC-${index}`,
  owner: "Carlos Competitor",
  handler: index % 5 === 0 ? "" : "Carlos Competitor",
  team: "Team Alpha",
  country: { id: "ES", name: "Spain" },
  sex: "MALE",
  withersCm: 50,
  owned: true,
  threeFciGenerationsConfirmed: false,
}));

const openList = async (page: Page) => {
  await setRouteResponses(page, {
    method: "GET",
    payload: (_match, request) => toDogsPage(dogs, request.url()),
    pathname: "/secured/dogs",
  });
  await page.goto("/my/dogs/list");
  await expect(page.getByText("Rex 0", { exact: true })).toBeVisible();
};

/** How much the page around the list scrolls: the list has the only scrollbar, so this must stay 0. */
const pageOverflow = (page: Page) =>
  page.evaluate(() => {
    const content = document.querySelector(
      ".app-layout__content",
    ) as HTMLElement;
    return content.scrollHeight - content.clientHeight;
  });

competitorTest.describe("My dogs - list layout", () => {
  competitorTest(
    "fits every row in its slot, whatever the name takes",
    async ({ page }) => {
      await openList(page);

      const overflowing = await page
        .locator(".virtual-card-grid .dense-row")
        .evaluateAll(
          (rows) =>
            rows.filter((row) => {
              const slot = row.parentElement as HTMLElement;
              return (
                row.getBoundingClientRect().height >
                slot.getBoundingClientRect().height + 1
              );
            }).length,
        );

      expect(overflowing).toBe(0);
    },
  );

  competitorTest("keeps the dog name on one line", async ({ page }) => {
    await openList(page);

    const lineCounts = await page
      .locator(".virtual-card-grid .dense-row__title-text")
      .evaluateAll((names) => [
        ...new Set(
          names.map((name) =>
            Math.round(
              name.getBoundingClientRect().height /
                parseFloat(getComputedStyle(name).lineHeight),
            ),
          ),
        ),
      ]);

    expect(lineCounts).toEqual([1]);
  });

  competitorTest("gives every row the same height", async ({ page }) => {
    await openList(page);

    const heights = await page
      .locator(".virtual-card-grid .dense-row")
      .evaluateAll((rows) => [
        ...new Set(
          rows.map((row) => Math.round(row.getBoundingClientRect().height)),
        ),
      ]);

    expect(heights).toHaveLength(1);
  });

  competitorTest(
    "scrolls the list without scrolling the page around it",
    async ({ page }) => {
      await openList(page);

      expect(await pageOverflow(page)).toBe(0);
    },
  );
});
