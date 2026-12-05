import type { RowData } from "@tanstack/react-table";
import { cn } from "@repo/ui-aria/lib/utils";
import type { ReactNode } from "react";
import { ariaSort, effectiveSortIds, sortPriority } from "../sort-state";
import { selectedPageRows, selectionText } from "../selection";
import type { DataTableInstance } from "../use-data-table";

const ROW =
  "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted";
// React Aria's checkbox is a native input, so `[role=checkbox]` from shadcn's classes is `[data-slot=checkbox]` here.
const HEAD =
  "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([data-slot=checkbox])]:pr-0";
const CELL =
  "p-2 align-middle whitespace-nowrap [&:has([data-slot=checkbox])]:pr-0";

interface DataTableProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Rendered above the table (toolbar slot). */
  children?: ReactNode;
  /** A `DataTableActionBar`. Rendered under the table only while a row on the page is selected. */
  actionBar?: ReactNode;
}

/**
 * Renders a native `<table>` from a table instance. It does not fetch data.
 * Native elements, not `@repo/ui-aria`'s table: that one is React Aria's `role="grid"`, which §2 rule 1 reserves for the Data Grid.
 * Classes and `data-slot`s are copied from shadcn's table, so styling matches the other bases.
 */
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
        <div
          data-slot="table-container"
          className="relative w-full overflow-x-auto"
        >
          <table data-slot="table" className="w-full caption-bottom text-sm">
            <thead data-slot="table-header" className="[&_tr]:border-b">
              {table.getHeaderGroups().map((group) => (
                <tr data-slot="table-row" className={ROW} key={group.id}>
                  {group.headers.map((header) => (
                    <th
                      data-slot="table-head"
                      className={HEAD}
                      key={header.id}
                      scope="col"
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
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody
              data-slot="table-body"
              className="[&_tr:last-child]:border-0"
            >
              {rows.length ? (
                rows.map((row) => (
                  <tr
                    data-slot="table-row"
                    className={ROW}
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td data-slot="table-cell" className={CELL} key={cell.id}>
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr data-slot="table-row" className={ROW}>
                  <td
                    data-slot="table-cell"
                    colSpan={table.getVisibleLeafColumns().length}
                    className={cn(CELL, "h-24 text-center")}
                  >
                    No results.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
