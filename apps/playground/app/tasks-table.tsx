"use client";

import { DataTable } from "@tablewright/react/data-table/data-table";
import { DataTableColumnHeader } from "@tablewright/react/data-table/data-table-column-header";
import { DataTablePagination } from "@tablewright/react/data-table/data-table-pagination";
import { selectColumn } from "@tablewright/react/data-table/data-table-select-column";
import { DataTableViewOptions } from "@tablewright/react/data-table/data-table-view-options";
import {
  useDataTable,
  type DataTableColumnDef,
} from "@tablewright/react/data-table/use-data-table";
import { makeTasks, type Task } from "./tasks";

// Module scope: TanStack needs stable `data` and `columns`.
const data = makeTasks(200);

const header =
  (title: string): DataTableColumnDef<Task>["header"] =>
  ({ column }) => <DataTableColumnHeader column={column} title={title} />;

const columns: DataTableColumnDef<Task>[] = [
  selectColumn<Task>(),
  {
    accessorKey: "id",
    header: header("ID"),
    meta: { kind: "text", label: "ID" },
  },
  {
    accessorKey: "title",
    header: header("Title"),
    meta: { kind: "text", label: "Title" },
  },
  {
    accessorKey: "status",
    header: header("Status"),
    meta: { kind: "enum", label: "Status" },
  },
  {
    accessorKey: "priority",
    header: header("Priority"),
    meta: { kind: "enum", label: "Priority" },
  },
  {
    accessorKey: "createdAt",
    header: header("Created"),
    cell: ({ row }) => row.original.createdAt.toISOString().slice(0, 10),
    meta: { kind: "date", label: "Created" },
  },
  {
    accessorKey: "estimatedHours",
    header: header("Hours"),
    cell: ({ row }) => `${row.original.estimatedHours} h`,
    meta: { kind: "number", label: "Hours", unit: "h" },
  },
];

export function TasksTable() {
  const { table } = useDataTable({
    data,
    columns,
    mode: "client",
    getRowId: (task) => task.id,
  });
  return (
    <div className="flex flex-col gap-4">
      <DataTable table={table}>
        <DataTableViewOptions table={table} />
      </DataTable>
      <DataTablePagination table={table} />
    </div>
  );
}
