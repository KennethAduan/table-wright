import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { BASES, facetOptions, openTable } from "./bases";

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

for (const base of BASES) {
  test.describe(`axe /${base}`, () => {
    test("initial page", async ({ page }) => {
      await openTable(page, base);
      await expectNoViolations(page);
    });

    test("faceted filter open", async ({ page }) => {
      await openTable(page, base);
      await page.getByRole("button", { name: "Status", exact: true }).click();
      await expect(facetOptions(page).first()).toBeVisible();
      await expectNoViolations(page);
    });

    test("advanced filter open", async ({ page }) => {
      await openTable(page, base);
      await page.getByRole("button", { name: "Advanced filters" }).click();
      await page.getByRole("button", { name: "Add filter" }).click();
      await expectNoViolations(page);
    });

    test("mobile drawer open", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await openTable(page, base);
      await page.getByRole("button", { name: "Filters", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      // Wait for the drawer's slide-in to finish, or axe measures contrast mid-animation.
      await expect(page.getByRole("button", { name: "Show results" })).toBeInViewport({ ratio: 1 });
      await expectNoViolations(page);
    });

    test("action bar shown", async ({ page }) => {
      await openTable(page, base);
      // force: React Aria's checkbox is a visually hidden input under a label, so a plain click never gets through actionability.
      await page.getByRole("checkbox", { name: "Select row 1", exact: true }).check({ force: true });
      await expect(page.getByRole("group", { name: "Bulk actions" })).toBeVisible();
      await expectNoViolations(page);
    });
  });
}
