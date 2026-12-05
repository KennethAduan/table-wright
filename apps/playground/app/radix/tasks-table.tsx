"use client";

import { DataTable } from "@tablewright/react/data-table/radix/data-table";
import { DataTableColumnHeader } from "@tablewright/react/data-table/radix/data-table-column-header";
import { DataTablePagination } from "@tablewright/react/data-table/radix/data-table-pagination";
import { selectColumn } from "@tablewright/react/data-table/radix/data-table-select-column";
import { DataTableToolbar } from "@tablewright/react/data-table/radix/data-table-toolbar";
import { DataTableViewOptions } from "@tablewright/react/data-table/radix/data-table-view-options";
import { useDataTable } from "@tablewright/react/data-table/use-data-table";
import { makeColumns, tasks } from "../tasks-columns";

// Module scope: TanStack needs stable `data` and `columns`.
const columns = makeColumns(
  selectColumn,
  (title) =>
    ({ column }) => <DataTableColumnHeader column={column} title={title} />,
);

export function TasksTable() {
  const { table, filters } = useDataTable({
    data: tasks,
    columns,
    mode: "client",
    getRowId: (task) => task.id,
  });
  return (
    <div className="flex flex-col gap-4">
      <DataTable table={table}>
        <DataTableToolbar table={table} filters={filters} searchColumn="title">
          <DataTableViewOptions table={table} />
        </DataTableToolbar>
      </DataTable>
      <DataTablePagination table={table} />
    </div>
  );
}
