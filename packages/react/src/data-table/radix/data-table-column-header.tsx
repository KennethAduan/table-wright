import type { Column, RowData } from "@tanstack/react-table";
import { cycleSort } from "@tablewright/core";
import { Button } from "@repo/ui-radix/components/button";
import { cn } from "@repo/ui-radix/lib/utils";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { shownDirection, sortLabel } from "../sort-state";
import type { DataTableFeatures } from "../use-data-table";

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

  const label = sortLabel(column, title);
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
