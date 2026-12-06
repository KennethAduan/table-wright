"use client";

import { DataTable } from "@tablewright/react/data-table/radix/data-table";
import { DataTableAdvancedFilter } from "@tablewright/react/data-table/radix/data-table-advanced-filter";
import { DataTableColumnHeader } from "@tablewright/react/data-table/radix/data-table-column-header";
import { DataTablePagination } from "@tablewright/react/data-table/radix/data-table-pagination";
import { selectColumn } from "@tablewright/react/data-table/radix/data-table-select-column";
import { DataTableToolbar } from "@tablewright/react/data-table/radix/data-table-toolbar";
import { DataTableViewOptions } from "@tablewright/react/data-table/radix/data-table-view-options";
import { useDataTable } from "@tablewright/react/data-table/use-data-table";
import { OPTION_ICONS, makeColumns, tasks } from "../tasks-columns";
import { TaskActions } from "./task-actions";
import { useState } from "react";

// Module scope: TanStack needs stable `data` and `columns`.
const columns = makeColumns(
  selectColumn,
  (title, align) =>
    ({ column }) => <DataTableColumnHeader column={column} title={title} align={align} />,
);

export function TasksTable() {
  // Local demo state: the actions below edit it, a reload resets it.
  const [rows, setRows] = useState(tasks);
  const { table, filters } = useDataTable({
    data: rows,
    columns,
    mode: "client",
    getRowId: (task) => task.id,
  });
  return (
    <div className="flex flex-col gap-4">
      <DataTable
        table={table}
        filters={filters}
        actionBar={
          <TaskActions
            table={table}
            onMarkDone={(ids) =>
              setRows((prev) =>
                prev.map((task) => (ids.includes(task.id) ? { ...task, status: "done" } : task)),
              )
            }
            onDelete={(ids) => {
              setRows((prev) => prev.filter((task) => !ids.includes(task.id)));
              // Only the deleted rows: a selection on another page stays.
              table.setRowSelection((selection) =>
                Object.fromEntries(Object.entries(selection).filter(([id]) => !ids.includes(id))),
              );
              // The Delete button is gone: move focus to a control that is still there, after the dialog restores it.
              setTimeout(() => document.querySelector<HTMLElement>('[aria-label="Select all rows on this page"]')?.focus());
            }}
          />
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
