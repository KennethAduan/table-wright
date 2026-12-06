import { expect, test, type Page } from "@playwright/test";
import { BASES, openGrid, tabTo, type Base } from "./bases";

// Playground grid: 100,000 rows × 50 columns. Col 1 ID, 2 Name (text), 3 Qty (number), 4 Status (select), 5 Due (date), 6 Done (checkbox).
const LAST_ROW = 100_001; // aria-rowindex counts the header row
const LAST_COL = 50;

/** A body cell by 0-based data row and 1-based column. Rows are virtualized, so only rendered ones match. */
const cell = (page: Page, row: number, col: number) =>
  page.locator(`[role=row][aria-rowindex="${row + 2}"] [role=gridcell][aria-colindex="${col}"]`);

/** Where DOM focus is, in the grid's own indexes (data rows start at aria-rowindex 2). */
const focusAt = (page: Page) =>
  page.evaluate(() => ({
    row: Number(document.activeElement?.closest("[role=row]")?.getAttribute("aria-rowindex")),
    col: Number(document.activeElement?.getAttribute("aria-colindex")),
  }));

const expectFocusAt = (page: Page, row: number, col: number) =>
  expect.poll(() => focusAt(page)).toEqual({ row: row + 2, col });

/** Tab into the grid, so the first cell (ID, row 0) has focus. */
async function enterGrid(page: Page, base: Base) {
  await openGrid(page, base);
  await tabTo(page, page.locator("[role=gridcell][data-active]"));
  await expectFocusAt(page, 0, 1);
}

for (const base of BASES) {
  test.describe(`data grid keyboard /${base}`, () => {
    test("Tab lands on one cell (roving tabindex) and the next Tab leaves the grid", async ({ page }) => {
      await enterGrid(page, base);
      await expect(page.locator("[role=gridcell][tabindex='0']")).toHaveCount(1);
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest("[role=grid]"))).toBe(false);
    });

    test("arrows, Home, End, Ctrl+Home, Ctrl+End move the active cell", async ({ page }) => {
      await enterGrid(page, base);
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowDown");
      await expectFocusAt(page, 1, 2);
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowUp");
      await expectFocusAt(page, 0, 1);
      await page.keyboard.press("End");
      await expect.poll(() => focusAt(page)).toEqual({ row: 2, col: LAST_COL });
      await page.keyboard.press("Home");
      await expectFocusAt(page, 0, 1);
      await page.keyboard.press("ControlOrMeta+End");
      await expect.poll(() => focusAt(page)).toEqual({ row: LAST_ROW, col: LAST_COL });
      await page.keyboard.press("ControlOrMeta+Home");
      await expectFocusAt(page, 0, 1);
    });

    test("PageDown and PageUp move by the rows the viewport shows below the header, minus one", async ({ page }) => {
      await enterGrid(page, base);
      // The grid's rule (use-data-grid.ts): floor(clientHeight / row height) - 1 rows (36 px rows).
      const pageRows = await page.getByRole("grid").evaluate((el) => Math.floor(el.clientHeight / 36) - 1);
      expect(pageRows).toBeGreaterThan(1);
      await page.keyboard.press("PageDown");
      await expectFocusAt(page, pageRows, 1);
      await page.keyboard.press("PageDown");
      await expectFocusAt(page, 2 * pageRows, 1);
      await page.keyboard.press("PageUp");
      await expectFocusAt(page, pageRows, 1);
      await page.keyboard.press("PageUp");
      await expectFocusAt(page, 0, 1);
    });

    test("Shift+arrows extend aria-selected and keep the active cell", async ({ page }) => {
      await enterGrid(page, base);
      await page.keyboard.press("Shift+ArrowRight");
      await page.keyboard.press("Shift+ArrowDown");
      await expect(page.locator("[role=gridcell][aria-selected=true]")).toHaveCount(4);
      await expectFocusAt(page, 0, 1);
    });

    test("typing, Enter and F2 start editing; Enter, Tab and Escape commit, move or cancel", async ({ page }) => {
      await enterGrid(page, base);
      await page.keyboard.press("ArrowRight"); // Name, row 0: "Ada 0"
      await page.keyboard.press("F2");
      await expect(cell(page, 0, 2)).toHaveAttribute("data-editing", "true");
      await page.keyboard.type("x");
      await page.keyboard.press("Escape");
      await expect(cell(page, 0, 2)).not.toHaveAttribute("data-editing");
      await expect(cell(page, 0, 2)).toHaveText("Ada 0");
      await expectFocusAt(page, 0, 2);

      await page.keyboard.type("Zed"); // a printable key replaces the value
      await expect(cell(page, 0, 2)).toHaveAttribute("data-editing", "true");
      await page.keyboard.press("Enter"); // commit, move down
      await expect(cell(page, 0, 2)).toHaveText("Zed");
      await expectFocusAt(page, 1, 2);

      await page.keyboard.press("Enter"); // current value, caret at the end
      await page.keyboard.type("!");
      await page.keyboard.press("Tab"); // commit, move right
      await expect(cell(page, 1, 2)).toHaveText("Grace 1!");
      await expectFocusAt(page, 1, 3);
    });

    test("a committed edit survives scrolling away and back", async ({ page }) => {
      await enterGrid(page, base);
      await page.keyboard.press("ArrowRight");
      await page.keyboard.type("Kept");
      await page.keyboard.press("Enter");
      // The active cell is now far away, so row 0 is not the pinned active row: it must leave the DOM.
      await page.keyboard.press("ControlOrMeta+End");
      await expect.poll(() => focusAt(page)).toEqual({ row: LAST_ROW, col: LAST_COL });
      await expect(cell(page, 0, 2)).toHaveCount(0);
      await page.keyboard.press("ControlOrMeta+Home");
      await expect(cell(page, 0, 2)).toHaveText("Kept");
    });

    test("copy a range, then paste it lower down", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await enterGrid(page, base);
      await page.keyboard.press("ArrowRight"); // Name
      await page.keyboard.press("Shift+ArrowRight"); // Name + Qty
      await page.keyboard.press("Shift+ArrowDown"); // rows 0-1
      await page.keyboard.press("ControlOrMeta+c");
      for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
      await expectFocusAt(page, 4, 2);
      await page.keyboard.press("ControlOrMeta+v");
      await expect(cell(page, 4, 2)).toHaveText("Ada 0");
      await expect(cell(page, 4, 3)).toHaveText("0");
      await expect(cell(page, 5, 2)).toHaveText("Grace 1");
      await expect(cell(page, 5, 3)).toHaveText("1");
      await expect(page.locator("[role=gridcell][aria-selected=true]")).toHaveCount(4); // the pasted range is selected
    });

    test("Shift+F10 opens the context menu; Escape returns focus to the cell; a menu item runs from the keyboard", async ({ page }) => {
      await enterGrid(page, base);
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Shift+F10");
      await expect(page.getByRole("menu")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expectFocusAt(page, 0, 2);

      await page.keyboard.press("Shift+F10");
      await expect(page.getByRole("menu")).toBeVisible();
      await tabTo(page, page.getByRole("menuitem", { name: /Insert row below/ }), "ArrowDown"); // focus is inside the menu and arrows walk it
      await page.keyboard.press("Enter");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", String(LAST_ROW + 1));
      await expect(cell(page, 1, 2)).toHaveText(""); // the new blank row
      await expect(cell(page, 2, 2)).toHaveText("Grace 1");
      await expect(cell(page, 0, 2)).toHaveText("Ada 0");
    });
  });
}

// Radix's menu and select are modal: they trap focus and hide the page behind them with aria-hidden (axe.spec.ts relies on that).
test.describe("data grid Radix modal popups", () => {
  const inside = (page: Page, popup: string) => page.evaluate((sel) => !!document.activeElement?.closest(sel), popup);

  test("the menu takes focus, keeps it on Tab and Shift+Tab, and Escape returns it to the cell", async ({ page }) => {
    await enterGrid(page, "radix");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+F10");
    await expect(page.getByRole("menu")).toBeVisible();
    await expect.poll(() => inside(page, "[role=menu]")).toBe(true);
    for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      expect(await inside(page, "[role=menu]"), `after ${key}`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expectFocusAt(page, 0, 2);
  });

  test("the select list takes focus and Escape returns it to the cell", async ({ page }) => {
    await enterGrid(page, "radix");
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight"); // Status
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await expect.poll(() => inside(page, "[role=listbox]")).toBe(true);
    await page.keyboard.press("ArrowDown");
    expect(await inside(page, "[role=listbox]")).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expectFocusAt(page, 0, 4);
  });

  test("Tab in the select list commits the choice and moves to the next cell, as in every base", async ({ page }) => {
    await enterGrid(page, "radix");
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expectFocusAt(page, 0, 5);
  });
});
