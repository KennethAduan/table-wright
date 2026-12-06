"use client";

import { Button } from "@repo/ui-radix/components/button";
import { Check, Copy } from "lucide-react";
import { DataTable } from "@/components/tablewright/data-table/radix/data-table";
import { DataTableActionBar } from "@/components/tablewright/data-table/radix/data-table-action-bar";
import { DataTableAdvancedFilter } from "@/components/tablewright/data-table/radix/data-table-advanced-filter";
import { DataTableColumnHeader } from "@/components/tablewright/data-table/radix/data-table-column-header";
import { DataTablePagination } from "@/components/tablewright/data-table/radix/data-table-pagination";
import { selectColumn } from "@/components/tablewright/data-table/radix/data-table-select-column";
import { DataTableToolbar } from "@/components/tablewright/data-table/radix/data-table-toolbar";
import { DataTableViewOptions } from "@/components/tablewright/data-table/radix/data-table-view-options";
import { selectedPageRows } from "@/components/tablewright/data-table/selection";
import { useDataTable, type DataTableInstance } from "@/components/tablewright/data-table/use-data-table";
import type { Task } from "./tasks";
import { CopyIdsStatus, useCopyIds } from "./copy-ids";
import { OPTION_ICONS, makeColumns, tasks } from "./tasks-columns";

// Module scope: TanStack needs stable `data` and `columns`.
const columns = makeColumns(
  selectColumn,
  (title, align) =>
    ({ column }) => <DataTableColumnHeader column={column} title={title} align={align} />,
);

/** A bulk action: copies the IDs of the selected rows on this page, and says if it worked. */
function CopyIds({ table }: { table: DataTableInstance<Task> }) {
  const copy = useCopyIds(() => selectedPageRows(table).map((row) => row.original.id));
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={copy.copy}>
        {copy.status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        Copy IDs
      </Button>
      <CopyIdsStatus status={copy.status} ids={copy.ids} />
    </>
  );
}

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
        filters={filters}
        label="Tasks"
        actionBar={
          <DataTableActionBar table={table}>
            <CopyIds table={table} />
          </DataTableActionBar>
        }
      >
        <DataTableToolbar table={table} filters={filters} searchColumn="title" optionIcons={OPTION_ICONS}>
          <DataTableAdvancedFilter table={table} filters={filters} />
          <DataTableViewOptions table={table} />
        </DataTableToolbar>
      </DataTable>
      <DataTablePagination table={table} />
    </div>
  );
}
