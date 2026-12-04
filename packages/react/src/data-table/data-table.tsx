import type { Column, RowData } from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { cn } from "@repo/ui/lib/utils";
import type { ReactNode } from "react";
import { shownDirection } from "./data-table-column-header";
import type { DataTableFeatures, DataTableInstance } from "./use-data-table";

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

type AnyColumn<TData extends RowData> = Column<DataTableFeatures, TData, unknown>;

/** Sort ids that match a real sortable column, in priority order. Stale URL ids are skipped. */
function effectiveSortIds<TData extends RowData>(table: DataTableInstance<TData>) {
  const sortable = new Set(
    table.getAllLeafColumns().filter((c) => c.getCanSort()).map((c) => c.id),
  );
  return table.state.sorting.map((s) => s.id).filter((id) => sortable.has(id));
}

// `aria-sort` belongs to the primary sort only; other sorted columns get a hidden priority note.
function ariaSort<TData extends RowData>(column: AnyColumn<TData>, sortIds: string[]) {
  const sorted = shownDirection(column);
  return sorted && sortIds.indexOf(column.id) === 0 ? ARIA_SORT[sorted] : undefined;
}

function sortPriority<TData extends RowData>(column: AnyColumn<TData>, sortIds: string[]) {
  const sorted = shownDirection(column);
  const index = sortIds.indexOf(column.id);
  return sorted && index > 0 ? `(sort priority ${index + 1}, ${ARIA_SORT[sorted]})` : null;
}

interface DataTableProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Rendered above the table (toolbar slot). */
  children?: ReactNode;
}

/** Renders a native `<table>` from a table instance. It does not fetch data. */
export function DataTable<TData extends RowData>({
  table,
  className,
  children,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows;
  const sortIds = effectiveSortIds(table);
  return (
    <div className={cn("flex flex-col gap-2", className)}>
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
    </div>
  );
}
