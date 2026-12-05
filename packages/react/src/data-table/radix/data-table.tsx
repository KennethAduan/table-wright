import type { RowData } from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui-radix/components/table";
import { cn } from "@repo/ui-radix/lib/utils";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ariaSort, effectiveSortIds, sortPriority } from "../sort-state";
import { selectedPageRows, selectionText } from "../selection";
import { useScrollEdges } from "../use-scroll-edges";
import type { DataTableInstance } from "../use-data-table";

interface DataTableProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Rendered above the table (toolbar slot). */
  children?: ReactNode;
  /** A `DataTableActionBar`. Rendered under the table only while a row on the page is selected. */
  actionBar?: ReactNode;
  /** Accessible name of the table's scroll region, which a keyboard user can focus and scroll with the arrow keys. Default "Table". */
  label?: string;
}

/** Renders a native `<table>` from a table instance. It does not fetch data. */
export function DataTable<TData extends RowData>({
  table,
  className,
  children,
  actionBar,
  label = "Table",
}: DataTableProps<TData>) {
  const { ref, start, end } = useScrollEdges<HTMLDivElement>();
  const rows = table.getRowModel().rows;
  const selected = actionBar ? selectedPageRows(table).length : 0;
  const sortIds = effectiveSortIds(table);
  return (
    <div
      data-slot="data-table"
      className={cn("flex flex-col gap-2", className)}
    >
      {children}
      <div className="relative rounded-md border">
        {/* The scroll region itself: named, the only element that scrolls sideways, and a tab stop only while it overflows. */}
        <div
          ref={ref}
          role="region"
          aria-label={label}
          tabIndex={start || end ? 0 : undefined}
          className="overflow-x-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 [&_[data-slot=table-container]]:overflow-visible"
        >
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      scope="col"
                      className="max-sm:h-11"
                      colSpan={header.colSpan}
                      aria-sort={
                        header.isPlaceholder
                          ? undefined
                          : ariaSort(header.column, sortIds)
                      }
                    >
                      {header.isPlaceholder ? null : (
                        <>
                          <table.FlexRender header={header} />
                          {sortPriority(header.column, sortIds) && (
                            <span className="sr-only">
                              {" "}
                              {sortPriority(header.column, sortIds)}
                            </span>
                          )}
                        </>
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="max-sm:py-3">
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={table.getVisibleLeafColumns().length}
                    className="h-24 text-center"
                  >
                    No results.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 start-0 w-6 rounded-s-md bg-linear-to-r rtl:bg-linear-to-l from-foreground/15 to-transparent transition-opacity ${start ? "opacity-100" : "opacity-0"}`}
        />
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 end-0 flex w-10 items-center justify-end rounded-e-md bg-linear-to-l rtl:bg-linear-to-r from-foreground/15 to-transparent pe-1 transition-opacity ${end ? "opacity-100" : "opacity-0"}`}
        >
          <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
        </span>
      </div>
      {actionBar && (
        // Always mounted, so screen readers announce the text when it changes.
        <div role="status" className="sr-only">
          {selected > 0 && selectionText(table, selected)}
        </div>
      )}
      {selected > 0 && actionBar}
    </div>
  );
}
