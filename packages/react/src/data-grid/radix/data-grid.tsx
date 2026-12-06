import type { RowData } from "@tanstack/react-table";
import { DataGridView, type DataGridProps } from "../data-grid-view";
import { CellEditor } from "./data-grid-cell-editors";

export type { DataGridProps };

/** Data Grid with the `radix` shadcn cell editors. See `../README.md`. */
export function DataGrid<TData extends RowData>(props: DataGridProps<TData>) {
  return <DataGridView {...props} Editor={CellEditor} />;
}
