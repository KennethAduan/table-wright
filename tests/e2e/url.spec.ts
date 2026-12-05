import { expect, test } from "@playwright/test";
import { BASES, facetOptions, openTable } from "./bases";

for (const base of BASES) {
  test(`url round trip /${base}`, async ({ page }) => {
    await openTable(page, base);
    // Filter first: a filter change resets the page.
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await facetOptions(page).filter({ hasText: /^Todo/ }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Sort by Title/ }).click();
    await page.getByRole("button", { name: "Go to next page" }).click();

    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(/sort=title\.asc/);
    await expect(page).toHaveURL(/filters=/);
    const url = page.url();
    const firstRow = await page.getByRole("row").nth(1).innerText();

    await page.reload({ waitUntil: "networkidle" });

    expect(page.url()).toBe(url);
    await expect(page.getByText(/^Page 2 of/)).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Title/ })).toHaveAttribute("aria-sort", "ascending");
    await expect(page.getByRole("button", { name: /^Status: Todo/ })).toBeVisible();
    expect(await page.getByRole("row").nth(1).innerText()).toBe(firstRow);
  });
}
