import type { RowData } from "@tanstack/react-table";
import { DataGridView, type DataGridProps } from "../data-grid-view";
import { CellEditor } from "./data-grid-cell-editors";
import { DataGridContextMenu } from "./data-grid-context-menu";

export type { DataGridProps };

/** Data Grid with the `radix` shadcn cell editors and context menu. See `../README.md`. */
export function DataGrid<TData extends RowData>(props: DataGridProps<TData>) {
  return <DataGridView {...props} Editor={CellEditor} Menu={DataGridContextMenu} />;
}
