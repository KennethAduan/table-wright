import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { BASES, facetOptions, openDocsGrid, openGrid, openTable } from "./bases";

/** A known violation, by rule id: true for the targets (axe's selectors) that are a known, explained exception. */
type Known = Record<string, (target: string[]) => boolean | Promise<boolean>>;

/** Scans the whole page with every rule on. Only the nodes `known` accepts are dropped, so any other node of the same rule still fails. */
async function expectNoViolations(page: Page, known: Known = {}) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const left: { id: string; targets: string[][] }[] = [];
  for (const v of violations) {
    const targets: string[][] = [];
    for (const node of v.nodes) {
      const target = node.target.map(String);
      if (!(await known[v.id]?.(target))) targets.push(target);
    }
    if (targets.length) left.push({ id: v.id, targets });
  }
  expect(left).toEqual([]);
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

// A menu or listbox is portaled to <body>, outside <main>. That is the ARIA pattern for popups, but axe's best-practice
// `region` rule ("content must be inside a landmark") flags it in Base UI and Radix. Known: a node outside <main> that is, or is inside, an open popup.
const portaledPopup = (page: Page) => (target: string[]) =>
  target.length === 1 &&
  page.evaluate((selector) => {
    const el = document.querySelector(selector);
    const popup = "[role=menu], [role=listbox], [data-radix-popper-content-wrapper]";
    return !!el && !document.querySelector("main")?.contains(el) && !!(el.closest(popup) ?? el.querySelector(popup));
  }, target[0]!);

// Radix's modal menu and select also set `aria-hidden` on <main> while open (the dialog pattern). Axe then flags the hidden <main> itself
// (its active cell has tabindex="0"; the focus trap is tested in data-grid.spec.ts) and the page, which has no visible main landmark or h1.
// Known: only the <main> node for the first rule, only the <html> node for the other two. Every other node of these rules still fails.
const hiddenMain = (target: string[]) => target.length === 1 && target[0] === "main";
const wholePage = (target: string[]) => target.length === 1 && target[0] === "html";

async function expectOverlayClean(page: Page, base: string) {
  const known: Known = { region: portaledPopup(page) };
  if (base === "radix") {
    await expect(page.locator("main")).toHaveAttribute("aria-hidden", "true"); // the premise of the exceptions below
    Object.assign(known, { "aria-hidden-focus": hiddenMain, "landmark-one-main": wholePage, "page-has-heading-one": wholePage });
  }
  await expectNoViolations(page, known);
}

for (const base of BASES) {
  test.describe(`axe /${base}/grid`, () => {
    test("initial page", async ({ page }) => {
      await openGrid(page, base);
      await expectNoViolations(page);
    });

    test("cell editor open", async ({ page }) => {
      await openGrid(page, base);
      await page.locator("[role=gridcell][aria-colindex='2']").first().dblclick();
      await expect(page.getByRole("textbox", { name: "Name" })).toBeVisible();
      await expectNoViolations(page);
    });

    test("select editor open", async ({ page }) => {
      await openGrid(page, base);
      await page.locator("[role=gridcell][aria-colindex='4']").first().dblclick();
      await expect(page.getByRole("listbox")).toBeVisible();
      await expectOverlayClean(page, base);
    });

    test("context menu open", async ({ page }) => {
      await openGrid(page, base);
      await page.locator("[role=gridcell][aria-colindex='2']").first().click({ button: "right" });
      await expect(page.getByRole("menu")).toBeVisible();
      await expectOverlayClean(page, base);
    });
  });
}

// The whole docs page. Known: Fumadocs' own table of contents trips axe's `region` rule (its nodes sit in #nd-toc, outside any landmark).
const inDocsToc = (page: Page) => (target: string[]) =>
  target.length === 1 && page.evaluate((selector) => !!document.querySelector(selector)?.closest("#nd-toc"), target[0]!);

for (const base of BASES) {
  test(`axe docs /docs/data-grid?base=${base}`, async ({ page }) => {
    await openDocsGrid(page, base); // fails unless the demo rendered this base, so a broken ?base= switch cannot audit the default three times
    await expectNoViolations(page, { region: inDocsToc(page) });
  });
}
