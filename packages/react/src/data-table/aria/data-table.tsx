import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-aria/components/button";
import { cn } from "@repo/ui-aria/lib/utils";
import { ChevronRight, Inbox, MoveHorizontal, SearchX } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { ariaSort, effectiveSortIds, sortPriority } from "../sort-state";
import { selectedPageRows, selectionText } from "../selection";
import { useScrollEdges } from "../use-scroll-edges";
import type { DataTableFilters, DataTableInstance } from "../use-data-table";

const ROW =
  "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-primary/5";
// React Aria's checkbox is a native input, so `[role=checkbox]` from shadcn's classes is `[data-slot=checkbox]` here.
const HEAD =
  "h-9 max-sm:h-11 px-2 text-left align-middle font-medium whitespace-nowrap text-muted-foreground aria-[sort=ascending]:text-foreground aria-[sort=descending]:text-foreground [&:has([data-slot=checkbox])]:pr-0";
const CELL =
  "px-2 py-1.5 max-sm:py-3 align-middle whitespace-nowrap [&:has([data-slot=checkbox])]:pr-0";

interface DataTableProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Rendered above the table (toolbar slot). */
  children?: ReactNode;
  /** A `DataTableActionBar`. Rendered under the table only while a row on the page is selected. */
  actionBar?: ReactNode;
  /** `filters` from `useDataTable`. With it, a table that filters hide every row says so and offers "Clear filters". */
  filters?: DataTableFilters;
  /** Accessible name of the table's scroll region, which a keyboard user can focus and scroll with the arrow keys. Default "Table". */
  label?: string;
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
  filters,
  label = "Table",
}: DataTableProps<TData>) {
  const { ref, start, end } = useScrollEdges<HTMLDivElement>();
  const rows = table.getRowModel().rows;
  const selected = actionBar ? selectedPageRows(table).length : 0;
  const sortIds = effectiveSortIds(table);
  const root = useRef<HTMLDivElement>(null);
  const filtered = !!filters && filters.model.rules.length > 0;
  // The button leaves with the empty state, so focus goes to the search box (as the toolbar's Reset does), else the first sort button.
  const clearFilters = () => {
    filters?.reset();
    root.current?.querySelector<HTMLElement>(
      "input[type=search], thead button:not([role=checkbox])",
    )?.focus();
  };
  return (
    <div
      ref={root}
      data-slot="data-table"
      className={cn("flex flex-col gap-2", className)}
    >
      {children}
      {(start || end) && (
        // Touch cue only: a keyboard user gets the focusable, named scroll region instead.
        <p
          aria-hidden
          className="flex items-center gap-1.5 text-xs text-muted-foreground sm:hidden"
        >
          <MoveHorizontal className="size-3.5" />
          Swipe for more columns
        </p>
      )}
      <div className="relative rounded-md border">
        {/* The scroll region itself: named, the only element that scrolls sideways, and a tab stop only while it overflows. */}
        <div
          ref={ref}
          role="region"
          aria-label={label}
          tabIndex={start || end ? 0 : undefined}
          className="overflow-x-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 [&_[data-slot=table-container]]:overflow-visible"
        >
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
                        <td
                          data-slot="table-cell"
                          className={CELL}
                          key={cell.id}
                        >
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
                      className={cn(CELL, "h-32 text-center")}
                    >
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        {filtered ? (
                          <SearchX aria-hidden className="size-6" />
                        ) : (
                          <Inbox aria-hidden className="size-6" />
                        )}
                        <p>{filtered ? "No rows match these filters" : "No results."}</p>
                        {filtered && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-foreground"
                            onPress={clearFilters}
                          >
                            Clear filters
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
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
