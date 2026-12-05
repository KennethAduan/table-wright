"use client";

import { DataTable } from "@/components/tablewright/data-table/base/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/base/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/base/data-table-pagination";
import {
  useDataTable,
  type DataTableColumnDef,
} from "@/components/tablewright/data-table/use-data-table";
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

export function TasksTable({ data, pageCount }: { data: Task[]; pageCount: number }) {
  // `shallow` defaults to false in server mode, so a sort or page change
  // updates the URL and Next.js re-renders the page above with new rows.
  const { table } = useDataTable({
    data,
    columns,
    mode: "server",
    pageCount,
    getRowId: (task) => task.id,
  });
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  );
}
