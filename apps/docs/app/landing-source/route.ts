import { getHighlighter } from "fumadocs-core/highlight";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Built once at build time and served as a file. The landing fetches it when a visitor opens Source, so it is not in the page.
export const dynamic = "force-static";

const THEMES = { light: "github-light", dark: "github-dark" } as const;

/** The minimal table the docs' first-table guide shows, highlighted by Shiki on the server. */
export async function GET() {
  const source = await readFile(path.join(process.cwd(), "examples/data-table/minimal-table.tsx"), "utf8");
  const shiki = await getHighlighter("js", { langs: ["tsx"], themes: [THEMES.light, THEMES.dark] });
  const html = shiki.codeToHtml(source, { lang: "tsx", themes: THEMES, defaultColor: false });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
