import { expect, test } from "@playwright/test";
import { BASES, facetOptions, openTable, tabTo } from "./bases";

for (const base of BASES) {
  test.describe(`keyboard /${base}`, () => {
    test("Enter on the Title sort button sorts", async ({ page }) => {
      await openTable(page, base);
      await tabTo(page, page.getByRole("button", { name: /^Sort by Title/ }));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/[?&]sort=title\.asc(&|$)/);
      await expect(page.getByRole("columnheader", { name: /Title/ })).toHaveAttribute(
        "aria-sort",
        "ascending",
      );
    });

    test("the + button adds a column to the sort without Shift", async ({ page }) => {
      await openTable(page, base);
      await page.getByRole("button", { name: /^Sort by Title/ }).click();
      await page.getByRole("button", { name: "Add ID to sort" }).click();
      await expect(page).toHaveURL(/[?&]sort=title\.asc(,|%2C)id\.asc(&|$)/);
    });

    test("the table scroll region can be focused from the keyboard when it overflows", async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await openTable(page, base);
      const region = page.getByRole("region", { name: "Table" });
      expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      await tabTo(page, region);
    });

    test("the table scroll region is not a tab stop when the table fits", async ({ page }) => {
      await openTable(page, base);
      const region = page.getByRole("region", { name: "Table" });
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(region).not.toHaveAttribute("tabindex");
    });

    test("faceted filter: open, choose, Escape returns focus", async ({ page }) => {
      await openTable(page, base);
      const trigger = page.getByRole("button", { name: "Status", exact: true });
      await tabTo(page, trigger);
      await page.keyboard.press("Enter");
      await expect(facetOptions(page).first()).toBeVisible();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/[?&]filters=/);
      await expect(page.getByRole("button", { name: /^Status: / })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(facetOptions(page)).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Status: / })).toBeFocused();
    });

    test("row checkbox shows the action bar; Escape clears and focuses the header checkbox", async ({ page }) => {
      await openTable(page, base);
      const bar = page.getByRole("group", { name: "Bulk actions" });
      await tabTo(page, page.getByRole("checkbox", { name: "Select row 1", exact: true }));
      await page.keyboard.press("Space");
      await expect(bar).toBeVisible();
      await tabTo(page, bar.getByRole("button", { name: "Mark done" }));
      await page.keyboard.press("Escape");
      await expect(bar).toBeHidden();
      await expect(page.getByRole("checkbox", { name: "Select all rows on this page" })).toBeFocused();
      await expect(page.getByRole("checkbox", { name: "Select row 1", exact: true })).not.toBeChecked();
    });
  });
}
