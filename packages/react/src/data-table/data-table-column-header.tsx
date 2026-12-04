import type { Column, RowData } from "@tanstack/react-table";
import { cycleSort } from "@tablewright/core";
import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { DataTableFeatures } from "./use-data-table";

const FLIP = { asc: "desc", desc: "asc" } as const;

/** The direction rows are shown in for a sort state: `invertSorting` flips it, but only when TanStack sorts (client mode). */
export function shownDirection<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>,
  sorted = column.getIsSorted(),
) {
  const flips = column.columnDef.invertSorting && !column.table.options.manualSorting;
  return sorted && flips ? FLIP[sorted] : sorted;
}

interface DataTableColumnHeaderProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData, unknown>;
  title: string;
  className?: string;
}

/** Sort button for a column. Click cycles none, ascending, descending; Shift-click adds the column to the sort. */
export function DataTableColumnHeader<TData extends RowData>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData>) {
  if (!column.getCanSort()) return <span className={className}>{title}</span>;

  const sorted = column.getIsSorted();
  // The name says what a click does (state cycles none, asc, desc); `aria-sort` on the `<th>` says what is true now.
  const next = shownDirection(column, sorted === "asc" ? "desc" : "asc");
  const label =
    sorted === "desc"
      ? `Clear sort by ${title}`
      : `Sort by ${title}, ${next === "asc" ? "ascending" : "descending"}`;
  const shown = shownDirection(column);
  const Icon =
    shown === "asc" ? ArrowUp : shown === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("-ml-2", className)}
      aria-label={label}
      onClick={(event) =>
        column.table.setSorting((sort) =>
          cycleSort(sort, column.id, event.shiftKey),
        )
      }
    >
      {title}
      <Icon aria-hidden />
    </Button>
  );
}
