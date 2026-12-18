import { expect, test as base, type Page } from "@playwright/test";
import { tabTo } from "./bases";
import { FRAMEWORKS } from "./frameworks";

// Every test also fails on a console error or an uncaught exception, which is where a hydration mismatch shows up.
const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

// `title contains login` matches one of the demo's three tasks.
const FILTER_QUERY = `?filters=${encodeURIComponent('[{"id":"f1","column":"title","operator":"contains","value":"login"}]')}`;

const expectFiltered = async (page: Page) => {
  await expect(page.getByRole("cell", { name: "Fix login form" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Write release notes" })).toHaveCount(0);
};

for (const { name, port, ssr } of FRAMEWORKS) {
  test.describe(`framework: ${name}`, () => {
    test.use({ baseURL: `http://localhost:${port}` });

    /** A data cell exists only once the grid has hydrated, so this also means the click handlers are attached. */
    const open = async (page: Page, query = "") => {
      await page.goto(`/${query}`);
      await expect(page.getByRole("gridcell").first()).toBeVisible();
    };

    test("sorting goes to the URL, survives a reload and follows the back button", async ({ page }) => {
      await open(page);
      const title = page.getByRole("columnheader", { name: /Title/ });
      await expect(title).not.toHaveAttribute("aria-sort");

      await page.getByRole("button", { name: /^Sort by Title/ }).click();
      await expect(page).toHaveURL(/\?sort=title\.asc$/);
      await expect(title).toHaveAttribute("aria-sort", "ascending");

      await page.reload();
      await expect(page.getByRole("gridcell").first()).toBeVisible();
      await expect(page).toHaveURL(/\?sort=title\.asc$/);
      await expect(title).toHaveAttribute("aria-sort", "ascending");

      // A real history entry (the demo's nuqs `history: "push"` button): back must show the earlier URL again without a
      // reload (the marker survives only in the same document).
      await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
      await page.getByRole("button", { name: "Push sort" }).click();
      await expect(page).toHaveURL(/\?sort=title\.desc$/);
      await expect(title).toHaveAttribute("aria-sort", "descending");
      await page.goBack();
      await expect(page).toHaveURL(/\?sort=title\.asc$/);
      await expect(title).toHaveAttribute("aria-sort", "ascending");
      expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
    });

    test("filters in the URL show the matching rows, and a reload keeps them", async ({ page }) => {
      await open(page, FILTER_QUERY);
      await expectFiltered(page);
      await page.reload();
      await expect(page.getByRole("gridcell").first()).toBeVisible();
      expect(new URL(page.url()).searchParams.get("filters")).toContain("login");
      await expectFiltered(page);
    });

    test("the Data Grid renders and a cell takes keyboard focus", async ({ page }) => {
      await open(page);
      await expect(page.getByRole("grid", { name: "People" })).toBeVisible();
      const active = page.locator("[role=gridcell][data-active]");
      await tabTo(page, active);
      await expect(active).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(page.locator("[role=row][aria-rowindex='3'] [role=gridcell]").first()).toBeFocused();
    });

    if (ssr) {
      test("the server renders the sort from the URL, and it hydrates without an error", async ({ page, request }) => {
        const html = await (await request.get("/?sort=title.desc")).text();
        expect(html).toContain('aria-sort="descending"');
        await open(page, "?sort=title.desc");
        await expect(page.getByRole("columnheader", { name: /Title/ })).toHaveAttribute("aria-sort", "descending");
      });

      test("the server renders the filtered rows from the URL", async ({ request }) => {
        const html = await (await request.get(`/${FILTER_QUERY}`)).text();
        expect(html).toContain("Fix login form");
        expect(html).not.toContain("Write release notes");
      });
    }
  });
}
