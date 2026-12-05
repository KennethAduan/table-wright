"use client";

import { Button } from "@repo/ui-radix/components/button";
import { DataTable } from "@/components/tablewright/data-table/radix/data-table";
import { DataTableActionBar } from "@/components/tablewright/data-table/radix/data-table-action-bar";
import { DataTableAdvancedFilter } from "@/components/tablewright/data-table/radix/data-table-advanced-filter";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/radix/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/radix/data-table-pagination";
import { selectColumn } from "@/components/tablewright/data-table/radix/data-table-select-column";
import { DataTableToolbar } from "@/components/tablewright/data-table/radix/data-table-toolbar";
import { DataTableViewOptions } from "@/components/tablewright/data-table/radix/data-table-view-options";
import { selectedPageRows } from "@/components/tablewright/data-table/selection";
import { useDataTable } from "@/components/tablewright/data-table/use-data-table";
import { makeColumns, tasks } from "./tasks-columns";

// Module scope: TanStack needs stable `data` and `columns`.
const columns = makeColumns(
  selectColumn,
  (title) =>
    ({ column }) => <DataTableColumnHeader column={column} title={title} />,
);

export default function TasksTable() {
  const { table, filters } = useDataTable({
    data: tasks,
    columns,
    mode: "client",
    getRowId: (task) => task.id,
  });
  return (
    <div className="flex flex-col gap-4">
      <DataTable
        table={table}
        actionBar={
          <DataTableActionBar table={table}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                navigator.clipboard.writeText(
                  selectedPageRows(table).map((row) => row.original.id).join("\n"),
                )
              }
            >
              Copy IDs
            </Button>
          </DataTableActionBar>
        }
      >
        <DataTableToolbar table={table} filters={filters} searchColumn="title">
          <DataTableAdvancedFilter table={table} filters={filters} />
          <DataTableViewOptions table={table} />
        </DataTableToolbar>
      </DataTable>
      <DataTablePagination table={table} />
    </div>
  );
}
