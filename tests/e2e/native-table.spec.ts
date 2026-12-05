import { expect, test } from "@playwright/test";
import { BASES, openTable } from "./bases";

for (const base of BASES) {
  test(`native table /${base}`, async ({ page }) => {
    await openTable(page, base);
    await expect(page.locator("table")).toHaveCount(1);
    await expect(page.locator("[role=grid], [role=gridcell]")).toHaveCount(0);
    const headers = page.locator("table thead th");
    expect(await headers.count()).toBeGreaterThan(0);
    for (const scope of await headers.evaluateAll((ths) => ths.map((th) => th.getAttribute("scope")))) {
      expect(scope).toBe("col");
    }
  });
}
