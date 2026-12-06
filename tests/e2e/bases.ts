import { expect, type Locator, type Page } from "@playwright/test";

/** The docs site is served on its own port, next to the playground (see playwright.config.ts). */
export const DOCS_PORT = 3101;

export const BASES = ["base", "radix", "aria"] as const;
export type Base = (typeof BASES)[number];

/** Opens a playground route and waits until hydration is done, so early clicks and keys are not lost. */
export async function openTable(page: Page, base: Base, query = "") {
  await page.goto(`/${base}${query}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("table")).toBeVisible();
}

/** Presses `key` (Tab by default) until `target` has focus. Fails if it is not reached, so a broken tab or arrow order is caught. */
export async function tabTo(page: Page, target: Locator, key = "Tab") {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

/** The faceted filter's choices. React Aria's Command renders them as `menuitemcheckbox`; cmdk renders `option`. */
export const facetOptions = (page: Page) =>
  page.getByRole("option").or(page.getByRole("menuitemcheckbox"));

/** The server renders only the header row, so a data cell exists only once the grid has hydrated and measured its viewport. */
const expectGridReady = (page: Page) => expect(page.getByRole("gridcell").first()).toBeVisible();

/** Opens a playground grid route (100,000 rows × 50 columns) and waits until it is ready. */
export async function openGrid(page: Page, base: Base) {
  await page.goto(`/${base}/grid`);
  await expect(page.getByRole("grid")).toBeVisible();
  await expectGridReady(page);
}

/** The docs site's live Data Grid demo, 10,000 rows. Fails if the page did not render the requested base. */
export async function openDocsGrid(page: Page, base: Base) {
  await page.goto(`http://localhost:${DOCS_PORT}/docs/data-grid?base=${base}`);
  await expect(page.locator(`[data-tw-grid-demo][data-tw-base="${base}"] [role=grid]`)).toBeVisible();
  await expectGridReady(page);
}
