import { Skeleton } from "@repo/ui-aria/components/skeleton";
import { cn } from "@repo/ui-aria/lib/utils";

// Same classes as `aria/data-table.tsx`: native table elements, not `@repo/ui-aria`'s `role="grid"` table.
const ROW =
  "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-primary/5";
const HEAD =
  "h-9 max-sm:h-11 px-2 text-left align-middle font-medium whitespace-nowrap text-muted-foreground aria-[sort=ascending]:text-foreground aria-[sort=descending]:text-foreground";
const CELL = "px-2 py-1.5 max-sm:py-3 align-middle whitespace-nowrap";

interface DataTableSkeletonProps {
  /** Number of columns, for example `columns.length`. */
  columnCount: number;
  /** Rows to show. Default 10, the default page size. */
  rowCount?: number;
  className?: string;
}

/**
 * Placeholder for a `DataTable` that is loading. Same markup and row height as `DataTable` for one-line cells,
 * so the real rows do not move the page when the loaded row count matches `rowCount`. Column widths are not matched: the real columns size to their content.
 */
export function DataTableSkeleton({
  columnCount,
  rowCount = 10,
  className,
}: DataTableSkeletonProps) {
  const columns = Array.from({ length: columnCount }, (_, i) => i);
  return (
    <div data-slot="data-table" className={cn("flex flex-col gap-2", className)}>
      <div className="rounded-md border">
        <div data-slot="table-container" className="relative w-full overflow-x-auto">
          <table data-slot="table" aria-busy="true" className="w-full caption-bottom text-sm">
            <caption className="sr-only">Loading</caption>
            <thead data-slot="table-header" className="[&_tr]:border-b">
              <tr data-slot="table-row" className={ROW}>
              {columns.map((i) => (
                <th data-slot="table-head" className={HEAD} key={i} scope="col">
                  <Skeleton className="h-4 w-16" />
                </th>
              ))}
              </tr>
            </thead>
            <tbody data-slot="table-body" className="[&_tr:last-child]:border-0">
              {Array.from({ length: rowCount }, (_, row) => (
                <tr data-slot="table-row" className={ROW} key={row}>
                  {columns.map((i) => (
                    <td data-slot="table-cell" className={CELL} key={i}>
                      <Skeleton className="h-5 w-full min-w-16" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
