import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const read = (path: string) => readFile(join(__dirname, "..", path), "utf8");

describe("the Data Grid docs", () => {
  it("is listed after the Data Table, and its own pages exist", async () => {
    const root = JSON.parse(await read("meta.json")) as { pages: string[] };
    expect(root.pages.indexOf("data-grid")).toBe(root.pages.indexOf("data-table") + 1);
    const section = JSON.parse(await read("data-grid/meta.json")) as { pages: string[] };
    for (const page of section.pages) await expect(read(`data-grid/${page}.mdx`)).resolves.toContain("title:");
  });

  it("shows the live demo and installs the data-grid item for every base", async () => {
    const docs = await read("data-grid/index.mdx");
    expect(docs).toContain("<DocsGridDemo />");
    for (const base of ["base", "radix", "aria"]) expect(docs).toContain(`/r/react/${base}/data-grid.json`);
  });

  it("documents the options of useDataGrid", async () => {
    const docs = await read("data-grid/use-data-grid.mdx");
    for (const option of ["data", "columns", "getRowId", "rowHeight", "onCellsEdit", "onRowInsert", "onRowsDelete"]) {
      expect(docs).toContain(`| \`${option}\``);
    }
  });

  it("says what is not built, and the registry reference lists the items", async () => {
    expect(await read("data-grid/accessibility.mdx")).toContain("Left-to-right only");
    const registry = await read("installation/registry.mdx");
    expect(registry).toContain("| `use-data-grid` |");
    expect(registry).toContain("| `data-grid` |");
  });
});
