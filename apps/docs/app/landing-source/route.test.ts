import { expect, it } from "vitest";
import { GET } from "./route";

it("serves the minimal table, highlighted on the server, as static HTML", async () => {
  const response = GET();
  const res = await response;
  expect(res.headers.get("content-type")).toContain("text/html");
  const html = await res.text();
  expect(html).toContain("shiki");
  expect(html).toContain("useDataTable");
  // The example, not the demo: no toolbar, no demo-only helpers.
  expect(html).not.toContain("DataTableToolbar");
  expect(html).not.toContain("tasks-columns");
});
