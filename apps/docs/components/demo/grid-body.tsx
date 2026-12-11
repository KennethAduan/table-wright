"use client";

import { Button } from "@repo/ui-base/components/button";
import { RotateCcw } from "lucide-react";
import { useRef, useState, type ComponentType } from "react";
import type { DataGridProps } from "@/components/tablewright/data-grid/data-grid-view";
import { useDataGrid, type CellEdit } from "@/components/tablewright/data-grid/use-data-grid";
import { getGridRowId, gridColumns, makeGridRows, type GridRow } from "./grid-data";

// Module scope: TanStack needs stable `data`, and the seed is the same on the server and the client.
const initialRows = makeGridRows(10_000);

/** The demo's state and layout. The three per-base files only pass their own `DataGrid`. */
export function GridBody({ Grid }: { Grid: ComponentType<DataGridProps<GridRow>> }) {
  const [rows, setRows] = useState(initialRows);
  const inserted = useRef(0);
  const grid = useDataGrid({
    data: rows,
    columns: gridColumns,
    getRowId: getGridRowId,
    // One call per edit, paste or clear. Match by `rowId`: the index is only the row's position at that moment.
    onCellsEdit: (edits: CellEdit<GridRow>[]) => {
      const byRow = new Map<string, Record<string, unknown>>();
      for (const { rowId, columnId, value } of edits) byRow.set(rowId, { ...byRow.get(rowId), [columnId]: value });
      setRows((prev) => prev.map((row) => (byRow.has(row.id) ? { ...row, ...byRow.get(row.id) } : row)));
    },
    onRowInsert: (index) => {
      const blank: GridRow = { id: `NEW-${++inserted.current}`, title: "", status: null, estimate: null, due: null, billable: false };
      setRows((prev) => [...prev.slice(0, index), blank, ...prev.slice(index)]);
    },
    onRowsDelete: (gone) => {
      const ids = new Set(gone.map((row) => row.rowId));
      setRows((prev) => prev.filter((row) => !ids.has(row.id)));
    },
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted-foreground">
          {rows.length.toLocaleString("en-US")} rows. Right-click a cell, or press Shift+F10 on a cell, to insert or delete rows.
        </p>
        <Button type="button" variant="outline" size="sm" className="max-sm:min-h-11" onClick={() => setRows(initialRows)}>
          <RotateCcw aria-hidden />
          Reset rows
        </Button>
      </div>
      {/* `DataGrid` has its own box around the scroller; a one-cell grid sizes it, so the scroller gets a height and a width. */}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1">
        <Grid grid={grid} label="Tasks" className="h-full" />
      </div>
    </div>
  );
}
