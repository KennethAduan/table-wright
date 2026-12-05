"use client";

import { useEffect, useState } from "react";
import { DataTable } from "@/components/tablewright/data-table/base/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/base/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/base/data-table-pagination";
import { DataTableSkeleton } from "@/components/tablewright/data-table/base/data-table-skeleton";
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

  const [page, setPage] = useState<Page>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tasks?${search}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Page>;
      })
      .then((next) => {
        // A response for an older request must not overwrite the newer one.
        if (controller.signal.aborted) return;
        setPage(next);
        setFailed(false);
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [search]);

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
      {failed && <p role="alert">Could not load tasks.</p>}
      {/* Skeleton only while the first request is pending. After a failure, the error above is what the user needs. */}
      {page || failed ? <DataTable table={table} /> : <DataTableSkeleton columnCount={columns.length} />}
      <DataTablePagination table={table} />
    </>
  );
}
