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
import type { ReactNode } from "react";
import { ariaSort, effectiveSortIds, sortPriority } from "../sort-state";
import { selectedPageRows, selectionText } from "../selection";
import type { DataTableInstance } from "../use-data-table";

interface DataTableProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Rendered above the table (toolbar slot). */
  children?: ReactNode;
  /** A `DataTableActionBar`. Rendered under the table only while a row on the page is selected. */
  actionBar?: ReactNode;
}

/** Renders a native `<table>` from a table instance. It does not fetch data. */
export function DataTable<TData extends RowData>({
  table,
  className,
  children,
  actionBar,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows;
  const selected = actionBar ? selectedPageRows(table).length : 0;
  const sortIds = effectiveSortIds(table);
  return (
    <div data-slot="data-table" className={cn("flex flex-col gap-2", className)}>
      {children}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    scope="col"
                    colSpan={header.colSpan}
                    aria-sort={header.isPlaceholder ? undefined : ariaSort(header.column, sortIds)}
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
                    <TableCell key={cell.id}>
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
