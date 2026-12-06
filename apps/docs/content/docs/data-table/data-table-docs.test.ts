import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const read = (path: string) => readFile(join(__dirname, "..", path), "utf8");

describe("the first table guide", () => {
  it("shows the live result before the two file blocks, with the sort URL beside it", async () => {
    const docs = await read("data-table/index.mdx");
    const first = docs.slice(docs.indexOf("## Your first table"), docs.indexOf("## The full demo"));
    expect(first.indexOf("<FirstTable />")).toBeGreaterThan(-1);
    expect(first.indexOf("<FirstTable />")).toBeLessThan(first.indexOf("<include"));
    expect(first).toContain("?sort=title.asc");
  });

  it("says beside both examples that the small table and the full demo share one URL, and points to Reset", async () => {
    for (const file of ["data-table/index.mdx", "index.mdx"]) {
      const docs = await read(file);
      expect(docs, file).toMatch(/share one URL, so they share sort, filters and page/);
      expect(docs, file).toContain("**Reset**");
    }
  });

  it("labels the demo source for what it shows", async () => {
    const docs = await read("data-table/index.mdx");
    expect(docs).toContain('<Accordion title="Base UI demo source (repo paths)">');
    expect(docs).not.toContain('title="Source of the full demo"');
  });
});

describe("empty results", () => {
  it("documents unfiltered and filtered empty states separately", async () => {
    const docs = await read("data-table/index.mdx");
    const section = docs.slice(docs.indexOf("## Empty results"));
    expect(section).toContain('"No results."');
    expect(section).toContain('"No rows match these filters"');
    expect(section).toContain('"Clear filters"');
    expect(section).toMatch(/Pass `filters`/);
  });
});

describe("introduction", () => {
  it("puts a live sortable example right after the install step, and the full demo lower", async () => {
    const docs = await read("index.mdx");
    expect(docs.indexOf("npx shadcn@latest add")).toBeLessThan(docs.indexOf("<FirstTable />"));
    expect(docs.indexOf("<FirstTable />")).toBeLessThan(docs.indexOf("## What works today"));
    expect(docs.indexOf("<FirstTable />")).toBeLessThan(docs.indexOf("<DocsDemo />"));
  });

  it("links the registry reference and a concrete item URL, not the bare /r path", async () => {
    const docs = await read("index.mdx");
    expect(docs).toContain("(/docs/installation/registry)");
    expect(docs).toContain("https://table-wright.vercel.app/r/react/base/data-table.json");
    expect(docs).not.toMatch(/`https:\/\/table-wright\.vercel\.app\/r`/);
  });
});

describe("accessibility page", () => {
  it("links the live checks by their anchor, with a label that names the evidence", async () => {
    const docs = await read("data-table/accessibility.mdx");
    expect(docs).toMatch(/\[live checks on the home page\]\(\/#live-checks\)/);
    expect(docs).not.toContain("#contract-title");
  });
});
