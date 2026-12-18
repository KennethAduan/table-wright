import { expect, test } from "@playwright/test";
import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { siteUrl } from "../../apps/docs/lib/shared";
import { DOCS_PORT } from "./bases";

const docs = `http://localhost:${DOCS_PORT}`;
const content = join(import.meta.dirname, "../../apps/docs/content/docs");

const pages = (readdirSync(content, { recursive: true, encoding: "utf8" }) as string[]).filter((file) => file.endsWith(".mdx"));
/** The title of every docs page, read from its frontmatter. */
const titles = pages.map((file) => /^title: (.+)$/m.exec(readFileSync(join(content, file), "utf8"))![1]!);
/** The `.md` URL of every docs page: `data-grid/index.mdx` is `/docs/data-grid.md`, the root index is `/docs.md`. */
const mdUrls = pages.map((file) => `/${["docs", ...file.replace(/\.mdx$/, "").split("/").filter((part) => part !== "index")].join("/")}.md`);

test("a docs page is served as Markdown, code blocks included", async ({ request }) => {
  const res = await request.get(`${docs}/docs/installation.md`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/markdown");
  const text = await res.text();
  expect(text).toMatch(/^# Installation\n/);
  expect(text).toContain("```npm\nnpx shadcn@latest info --json\n```");
  expect(text).not.toContain("<OpenBaseTab");
});

/** The code blocks a CommonMark parser finds in a page's Markdown, as an agent extracting commands would. */
const codeBlocks = (markdown: string) =>
  fromMarkdown(markdown)
    .children.filter((node) => node.type === "code")
    .map((node) => node.value);

for (const [page, item] of [
  ["installation", "data-table"],
  ["data-grid", "data-grid"],
] as const) {
  test(`/docs/${page}.md has the install command of every base as a code block`, async ({ request }) => {
    const blocks = codeBlocks(await (await request.get(`${docs}/docs/${page}.md`)).text());
    for (const base of ["base", "radix", "aria"]) {
      expect(blocks, base).toContain(`npx shadcn@latest add ${siteUrl}/r/react/${base}/${item}.json`);
    }
  });
}

// One block per setup in the nuqs adapter step: file title, the adapter import and the JSX that wraps the app.
test("/docs/installation.md has the nuqs adapter of every setup as a code block", async ({ request }) => {
  const blocks = codeBlocks(await (await request.get(`${docs}/docs/installation.md`)).text());
  for (const [adapter, wrapped] of [
    ["next/app", "<NuqsAdapter>{children}</NuqsAdapter>"],
    ["next/pages", "<Component {...pageProps} />"],
    ["react", "<App />"],
    ["tanstack-router", "<Outlet />"],
    ["tanstack-router", "<NuqsAdapter>{children}</NuqsAdapter>"],
    ["react-router/v7", "<Outlet />"],
  ] as const) {
    const block = blocks.find((code) => code.includes(`import { NuqsAdapter } from "nuqs/adapters/${adapter}";`) && code.includes(wrapped));
    expect(block, `${adapter} around ${wrapped}`).toBeDefined();
  }
});

/** The link and definition nodes a CommonMark parser finds in a page's Markdown, as an agent following links would. */
const links = (root: Nodes) => {
  const found: { type: string; url: string; text: string }[] = [];
  const walk = (node: Nodes) => {
    if (node.type === "link") found.push({ type: node.type, url: node.url, text: toString(node) });
    if (node.type === "definition") found.push({ type: node.type, url: node.url, text: node.identifier });
    if ("children" in node) node.children.forEach(walk);
  };
  walk(root);
  return found;
};

test("/docs.md has real links: the live demos, the cards and the in-text links, all absolute", async ({ request }) => {
  const text = await (await request.get(`${docs}/docs.md`)).text();
  const found = links(fromMarkdown(text));
  const url = (label: string) => found.filter((link) => link.text.startsWith(label)).map((link) => link.url);
  expect(url("Live demo")).toEqual([`${siteUrl}/docs`, `${siteUrl}/docs`]);
  // The Installation card, not an in-text link with the same label: it must be a list item of its own.
  const cards: string[] = [];
  const walkCards = (node: Nodes) => {
    if (node.type === "listItem") cards.push(...links(node).filter((link) => link.text === "Installation").map((link) => link.url));
    if ("children" in node) node.children.forEach(walkCards);
  };
  walkCards(fromMarkdown(text));
  expect(cards).toEqual([`${siteUrl}/docs/installation`]);
  expect(url("Data Table")).toContain(`${siteUrl}/docs/data-table`);
  expect(url("nuqs adapter")).toEqual([`${siteUrl}/docs/installation#add-the-nuqs-adapter`]);
  expect(found.every((link) => !link.url.startsWith("/"))).toBe(true);
  expect(text).not.toMatch(/<Cards?\b|<Callout\b|<FirstTable|<DocsDemo|<AgentPrompt/);
});

test("/docs/data-table.md has the nuqs prerequisite as a blockquote with a link", async ({ request }) => {
  const text = await (await request.get(`${docs}/docs/data-table.md`)).text();
  const quote = fromMarkdown(text).children.find((node) => node.type === "blockquote" && toString(node).includes("nuqs requires an adapter"));
  expect(quote && links(quote).map((link) => link.url)).toContain(`${siteUrl}/docs/installation#add-the-nuqs-adapter`);
  expect(text).not.toMatch(/<Callout\b/);
});

test("the docs index and a nested page have a .md URL, and an unknown one is a 404", async ({ request }) => {
  expect((await request.get(`${docs}/docs.md`)).status()).toBe(200);
  expect((await request.get(`${docs}/docs/data-grid/editing.md`)).status()).toBe(200);
  expect((await request.get(`${docs}/docs/nope.md`)).status()).toBe(404);
});

test("/llms-full.txt has every docs page", async ({ request }) => {
  const res = await request.get(`${docs}/llms-full.txt`);
  expect(res.status()).toBe(200);
  const text = await res.text();
  for (const title of titles) expect(text, title).toMatch(new RegExp(`^# ${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m"));
  expect(text.match(/^Source: /gm)).toHaveLength(titles.length);
  // Every page's whole body, not only its title: each section is the page's own `.md` response.
  for (const url of mdUrls) {
    const page = (await (await request.get(`${docs}${url}`)).text()).trim();
    expect(page.length, url).toBeGreaterThan(200);
    expect(text, url).toContain(page);
  }
});

test("/llms.txt points at /llms-full.txt and the .md URLs", async ({ request }) => {
  const text = await (await request.get(`${docs}/llms.txt`)).text();
  expect(text).toContain("/llms-full.txt");
  expect(text).toContain("/docs/installation.md");
});

test("a docs page has the page actions and the agent prompt", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`${docs}/docs/installation`, { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Copy Markdown" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied Markdown" })).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^# Installation\n/);

  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("link", { name: /Open in Claude/ })).toBeVisible();

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Copy prompt for your agent" }).click();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain("/llms.txt");
  expect(prompt).not.toContain("npx tablewright");
});
