import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-base/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui-base/components/select";
import { cn } from "@repo/ui-base/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { pageSizeChoices } from "../page-sizes";
import type { DataTableInstance } from "../use-data-table";

interface DataTablePaginationProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  pageSizeOptions?: number[];
  className?: string;
}

export function DataTablePagination<TData extends RowData>({
  table,
  pageSizeOptions = [10, 20, 50, 100],
  className,
}: DataTablePaginationProps<TData>) {
  const { pageIndex, pageSize } = table.state.pagination;
  const sizes = pageSizeChoices(pageSizeOptions, pageSize);
  const pageRows = table.getRowModel().rows;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 text-sm max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11 max-sm:[&_[data-slot=select-trigger]]:min-h-11",
        className,
      )}
    >
      <div className="text-muted-foreground">
        {pageRows.filter((row) => row.getIsSelected()).length} of{" "}
        {pageRows.length} row(s) selected.
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span aria-hidden>Rows per page</span>
          <Select
            value={String(pageSize)}
            items={sizes.map((size) => ({ label: String(size), value: String(size) }))}
            onValueChange={(value) => value && table.setPageSize(Number(value))}
          >
            <SelectTrigger size="sm" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sizes.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div aria-live="polite">
          Page {pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to first page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.firstPage()}
          >
            <ChevronsLeft aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to last page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.lastPage()}
          >
            <ChevronsRight aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
