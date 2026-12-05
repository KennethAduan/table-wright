import type { Column, RowData } from "@tanstack/react-table";
import type { DataTableFeatures, DataTableInstance } from "./use-data-table";

export const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

const FLIP = { asc: "desc", desc: "asc" } as const;

type AnyColumn<TData extends RowData> = Column<DataTableFeatures, TData, unknown>;

/** The direction rows are shown in for a sort state: `invertSorting` flips it, but only when TanStack sorts (client mode). */
export function shownDirection<TData extends RowData>(
  column: AnyColumn<TData>,
  sorted = column.getIsSorted(),
) {
  const flips = column.columnDef.invertSorting && !column.table.options.manualSorting;
  return sorted && flips ? FLIP[sorted] : sorted;
}

/** Sort ids that match a real sortable column, in priority order. Stale URL ids are skipped. */
export function effectiveSortIds<TData extends RowData>(table: DataTableInstance<TData>) {
  const sortable = new Set(
    table.getAllLeafColumns().filter((c) => c.getCanSort()).map((c) => c.id),
  );
  return table.state.sorting.map((s) => s.id).filter((id) => sortable.has(id));
}

/** `aria-sort` belongs to the primary sort only. */
export function ariaSort<TData extends RowData>(column: AnyColumn<TData>, sortIds: string[]) {
  const sorted = shownDirection(column);
  return sorted && sortIds.indexOf(column.id) === 0 ? ARIA_SORT[sorted] : undefined;
}

/** Hidden note for sorted columns that are not the primary sort. */
export function sortPriority<TData extends RowData>(column: AnyColumn<TData>, sortIds: string[]) {
  const sorted = shownDirection(column);
  const index = sortIds.indexOf(column.id);
  return sorted && index > 0 ? `(sort priority ${index + 1}, ${ARIA_SORT[sorted]})` : null;
}

/** Accessible name of the sort button: says what a click does (state cycles none, asc, desc). */
export function sortLabel<TData extends RowData>(column: AnyColumn<TData>, title: string) {
  const sorted = column.getIsSorted();
  const next = shownDirection(column, sorted === "asc" ? "desc" : "asc");
  return sorted === "desc"
    ? `Clear sort by ${title}`
    : `Sort by ${title}, ${next === "asc" ? "ascending" : "descending"}`;
}

/** Accessible name of the "add to sort" button, the visible way to do what Shift-click does. */
export function addSortLabel<TData extends RowData>(column: AnyColumn<TData>, title: string) {
  const sorted = column.getIsSorted();
  if (!sorted) return `Add ${title} to sort`;
  // The click makes the state "desc"; say the order the user will see.
  return sorted === "asc" ? `Change ${title} to ${shownDirection(column, "desc") === "asc" ? "ascending" : "descending"}, keep other sorts` : `Remove ${title} from sort`;
}

/** Place in the sort order (1 is primary), shown next to the icon, but only while more than one column is sorted. Stale ids do not count. */
export function sortRank<TData extends RowData>(column: AnyColumn<TData>) {
  if (!column.getIsSorted()) return null;
  const sorted = column.table.getAllLeafColumns().filter((c) => c.getCanSort() && c.getIsSorted());
  return sorted.length > 1 ? sorted.filter((c) => c.getSortIndex() < column.getSortIndex()).length + 1 : null;
}

/** Visible tooltip of the "add to sort" button: short, and true to what a click does next. */
export function addSortHint<TData extends RowData>(column: AnyColumn<TData>) {
  const sorted = column.getIsSorted();
  return !sorted ? "Add to sort" : sorted === "asc" ? "Reverse, keep other sorts" : "Remove from sort";
}
