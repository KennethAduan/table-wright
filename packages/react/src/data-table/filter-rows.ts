import type { FilterFn, Row, RowData } from "@tanstack/react-table";
import { evaluate, type FilterModel } from "@tablewright/core";
import { rangeDays } from "./date-range";
import type { DataTableFeatures, DataTableInstance } from "./use-data-table";

type DataRow<T extends RowData> = Row<DataTableFeatures, T>;

/** Core `evaluate` over one row. Values come from `row.getValue`, so they match what the cell shows (accessor index, grouped leaf columns). */
function matches<T extends RowData>(row: DataRow<T>, model: FilterModel) {
  // A date range that is malformed in the URL is ignored, not applied.
  const rules = model.rules.filter(
    (rule) =>
      !(
        rule.operator === "between" &&
        row.table.getColumn(rule.column)?.columnDef.meta?.kind === "date" &&
        !rangeDays(rule)
      ),
  );
  return evaluate(row, { ...model, rules }, (r, column) => r.getValue(column));
}

/**
 * `globalFilterFn` of the table, with the whole `FilterModel` as the filter value.
 * TanStack calls it once per column and keeps the row if any call says yes, so only the first column evaluates.
 */
export const filterByModel: <T extends RowData>(
  row: DataRow<T>,
  columnId: string,
  model: FilterModel,
  // Part of TanStack's `FilterFn`; a model filter has no meta to add.
  addMeta?: Parameters<FilterFn<DataTableFeatures, T>>[3],
) => boolean = (row, columnId, model) =>
  columnId === row.table.getAllLeafColumns().find((column) => column.getCanGlobalFilter())?.id &&
  matches(row, model);

/** Rows per value of one column, over the rows every other filter keeps (so this column's own rule does not zero the other options). */
export function facetCounts<T extends RowData>(
  table: DataTableInstance<T>,
  model: FilterModel,
  column: string,
) {
  const others = { ...model, rules: model.rules.filter((rule) => rule.column !== column) };
  // No prototype, so an option value like "constructor" is a plain key.
  const counts: Record<string, number> = Object.create(null);
  for (const row of table.getCoreRowModel().rows) {
    if (!matches(row, others)) continue;
    // The toolbar writes string options, so only strings are counted.
    const key = row.getValue(column);
    if (typeof key === "string") counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
