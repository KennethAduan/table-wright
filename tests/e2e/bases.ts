import { expect, type Locator, type Page } from "@playwright/test";

export const BASES = ["base", "radix", "aria"] as const;
export type Base = (typeof BASES)[number];

/** Opens a playground route and waits until hydration is done, so early clicks and keys are not lost. */
export async function openTable(page: Page, base: Base, query = "") {
  await page.goto(`/${base}${query}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("table")).toBeVisible();
}

/** Presses Tab until `target` has focus. Fails if it is not reached, so a broken tab order is caught. */
export async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

/** The faceted filter's choices. React Aria's Command renders them as `menuitemcheckbox`; cmdk renders `option`. */
export const facetOptions = (page: Page) =>
  page.getByRole("option").or(page.getByRole("menuitemcheckbox"));
