"use client";

import { DataTable } from "@/components/tablewright/data-table/radix/data-table";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/radix/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/radix/data-table-pagination";
import { selectColumn } from "@/components/tablewright/data-table/radix/data-table-select-column";
import { DataTableViewOptions } from "@/components/tablewright/data-table/radix/data-table-view-options";
import { useDataTable } from "@/components/tablewright/data-table/use-data-table";
import { makeColumns, tasks } from "./tasks-columns";

// Module scope: TanStack needs stable `data` and `columns`.
const columns = makeColumns(
  selectColumn,
  (title) =>
    ({ column }) => <DataTableColumnHeader column={column} title={title} />,
);

export default function TasksTable() {
  const { table } = useDataTable({
    data: tasks,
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
