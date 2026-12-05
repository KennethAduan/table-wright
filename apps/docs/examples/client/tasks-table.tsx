"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/tablewright/data-table/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/data-table-pagination";
import { DataTableSkeleton } from "@/components/tablewright/data-table/data-table-skeleton";
import {
  useDataTable,
  useDataTableQuery,
  type DataTableColumnDef,
} from "@/components/tablewright/data-table/use-data-table";
import { serialize } from "@/lib/tablewright";
import type { Task } from "@/lib/tasks";

const columns: DataTableColumnDef<Task>[] = [
  {
    accessorKey: "title",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Title" />,
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
  },
];

// A stable empty array: TanStack needs a stable `data` reference.
const NO_ROWS: Task[] = [];

interface Page {
  rows: Task[];
  pageCount: number;
}

export function TasksTable() {
  const { state } = useDataTableQuery();
  // The same keys as the page URL (`?page=2&sort=title.asc`), as one comparable string.
  const search = new URLSearchParams(serialize(state)).toString();

  // `loaded` remembers which request the rows answer, so we can tell when they are out of date.
  const [loaded, setLoaded] = useState<{ search: string; page: Page }>();
  // Retry bumps `attempt`, which starts a new request. A failure belongs to one attempt, so the next attempt clears it.
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tasks?${search}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Page>;
      })
      .then((page) => {
        // A response for an older request must not overwrite the newer one.
        if (!controller.signal.aborted) setLoaded({ search, page });
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => {
      controller.abort();
      setFailed(false);
    };
  }, [attempt, search]);

  const page = loaded?.page;
  // Showing the previous rows while the next request is pending.
  const updating = !failed && loaded !== undefined && loaded.search !== search;

  const { table } = useDataTable({
    data: page?.rows ?? NO_ROWS,
    columns,
    mode: "server",
    pageCount: page?.pageCount ?? 1,
    // Fetching on the client: do not make Next.js re-render the server page on every change.
    shallow: true,
    getRowId: (task) => task.id,
  });
  return (
    <>
      {failed && (
        <div role="alert" className="mb-2 flex items-center gap-3 text-sm">
          <p>Could not load tasks.</p>
          <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </Button>
        </div>
      )}
      <p role="status" className="mb-2 min-h-5 text-sm text-muted-foreground">
        {updating ? "Updating rows…" : null}
      </p>
      {/* Skeleton only while the first request is pending. After a failure, the error above is what the user needs. */}
      {page || failed ? (
        <div aria-busy={updating} className={updating ? "opacity-60" : undefined}>
          <DataTable table={table} />
        </div>
      ) : (
        <DataTableSkeleton columnCount={columns.length} />
      )}
      <DataTablePagination table={table} />
    </>
  );
}
