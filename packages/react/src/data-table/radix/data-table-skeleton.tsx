import { Skeleton } from "@repo/ui-radix/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui-radix/components/table";
import { cn } from "@repo/ui-radix/lib/utils";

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
        <Table aria-busy="true">
          <caption className="sr-only">Loading</caption>
          <TableHeader>
            <TableRow>
              {columns.map((i) => (
                <TableHead key={i} scope="col" className="h-9 max-sm:h-11">
                  <Skeleton className="h-4 w-16" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: rowCount }, (_, row) => (
              <TableRow key={row}>
                {columns.map((i) => (
                  <TableCell key={i} className="py-1.5 max-sm:py-3">
                    <Skeleton className="h-5 w-full min-w-16" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
