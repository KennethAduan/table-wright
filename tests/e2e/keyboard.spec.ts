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

    test("row checkbox shows the action bar; Escape clears and focuses Select all", async ({ page }) => {
      await openTable(page, base);
      const bar = page.getByRole("group", { name: "Bulk actions" });
      await tabTo(page, page.getByRole("checkbox", { name: "Select row 1", exact: true }));
      await page.keyboard.press("Space");
      await expect(bar).toBeVisible();
      await tabTo(page, bar.getByRole("button", { name: "Mark done" }));
      await page.keyboard.press("Escape");
      await expect(bar).toBeHidden();
      await expect(page.getByRole("checkbox", { name: "Select all" })).toBeFocused();
      await expect(page.getByRole("checkbox", { name: "Select row 1", exact: true })).not.toBeChecked();
    });
  });
}
