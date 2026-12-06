import type { Column, RowData } from "@tanstack/react-table";
import { cycleSort } from "@tablewright/core";
import { Button } from "@repo/ui-radix/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui-radix/components/tooltip";
import { cn } from "@repo/ui-radix/lib/utils";
import { ArrowDown, ArrowUp, ChevronsUpDown, Plus } from "lucide-react";
import {
  addSortHint,
  addSortLabel,
  shownDirection,
  sortLabel,
  sortRank,
} from "../sort-state";
import type { DataTableFeatures } from "../use-data-table";

interface DataTableColumnHeaderProps<TData extends RowData> {
  column: Column<DataTableFeatures, TData, unknown>;
  title: string;
  /** `"end"` right-aligns the header (and puts the "+" button on its left): use it on numeric columns, whose cells are right-aligned. */
  align?: "start" | "end";
  className?: string;
}

/**
 * Sort button for a column. Click cycles none, ascending, descending and sorts by this column alone.
 * Shift-click, or the small "+" button next to it, adds the column to the sort and keeps the other sorted columns.
 */
export function DataTableColumnHeader<TData extends RowData>({
  column,
  title,
  align = "start",
  className,
}: DataTableColumnHeaderProps<TData>) {
  const end = align === "end";
  if (!column.getCanSort())
    return <span className={cn(end && "block text-end", className)}>{title}</span>;

  const label = sortLabel(column, title);
  const shown = shownDirection(column);
  const rank = sortRank(column);
  const Icon =
    shown === "asc" ? ArrowUp : shown === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <TooltipProvider>
      <div className={cn("flex items-center gap-0.5", end && "flex-row-reverse")}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(end ? "-mr-2" : "-ml-2", "max-sm:min-h-11", className)}
          aria-label={label}
          onClick={(event) =>
            column.table.setSorting((sort) =>
              cycleSort(sort, column.id, event.shiftKey),
            )
          }
        >
          {title}
          <Icon aria-hidden />
          {/* Visible order for a multi-sort. aria-hidden: the header's hidden priority text says it to screen readers. */}
          {rank && (
            <span
              aria-hidden
              className="text-xs tabular-nums text-muted-foreground"
            >
              {rank}
            </span>
          )}
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground max-sm:min-h-11 max-sm:min-w-11"
              aria-label={addSortLabel(column, title)}
              onClick={() =>
                column.table.setSorting((sort) =>
                  cycleSort(sort, column.id, true),
                )
              }
            >
              <Plus aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{addSortHint(column)}</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
