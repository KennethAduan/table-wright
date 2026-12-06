import { describe, expect, it } from "vitest";
import { gridColumns, makeGridRows } from "./grid-data";

describe("grid demo data", () => {
  it("is seeded, with unique ids", () => {
    const rows = makeGridRows(500);
    expect(makeGridRows(500)).toEqual(rows);
    expect(new Set(rows.map((row) => row.id)).size).toBe(500);
  });

  it("has one column for each editor, and a read-only id", () => {
    const editors = gridColumns.map((column) => (column.meta as { editor?: string } | undefined)?.editor);
    expect(editors).toEqual([undefined, "text", "select", "number", "date", "checkbox"]);
  });

  it("shows the option label in the Status column, not the stored value", () => {
    const { cell } = gridColumns.find((column) => "accessorKey" in column && column.accessorKey === "status")!;
    const show = (value: string) => (cell as (ctx: { getValue: () => string }) => string)({ getValue: () => value });
    expect(show("in-progress")).toBe("In progress");
    expect(show("backlog")).toBe("Backlog");
  });
});
