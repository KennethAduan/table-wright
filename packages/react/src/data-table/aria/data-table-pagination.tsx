import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-aria/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui-aria/components/select";
import { cn } from "@repo/ui-aria/lib/utils";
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
            aria-label="Rows per page"
            value={String(pageSize)}
            onChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sizes.map((size) => (
                <SelectItem key={size} id={String(size)} textValue={String(size)}>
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
            isDisabled={!table.getCanPreviousPage()}
            onPress={() => table.firstPage()}
          >
            <ChevronsLeft aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to previous page"
            isDisabled={!table.getCanPreviousPage()}
            onPress={() => table.previousPage()}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to next page"
            isDisabled={!table.getCanNextPage()}
            onPress={() => table.nextPage()}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Go to last page"
            isDisabled={!table.getCanNextPage()}
            onPress={() => table.lastPage()}
          >
            <ChevronsRight aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
