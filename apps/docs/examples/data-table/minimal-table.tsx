"use client";

import { DataTable } from "@/components/tablewright/data-table/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/data-table-pagination";
import {
  useDataTable,
  type DataTableColumnDef,
} from "@/components/tablewright/data-table/use-data-table";

interface Task {
  id: string;
  title: string;
  status: string;
}

// Module scope: TanStack needs stable `data` and `columns`.
const tasks: Task[] = [
  { id: "1", title: "Fix login form", status: "todo" },
  { id: "2", title: "Write release notes", status: "done" },
  { id: "3", title: "Review the sort header", status: "in-progress" },
];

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

export function TasksTable() {
  const { table } = useDataTable({
    data: tasks,
    columns,
    mode: "client",
    getRowId: (task) => task.id,
  });
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  );
}
