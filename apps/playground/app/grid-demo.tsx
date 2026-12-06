"use client";

import type { DataGrid as DataGridComponent } from "@tablewright/react/data-grid/base/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@tablewright/react/data-grid/use-data-grid";
import { useRef, useState } from "react";

interface Row {
  id: number;
  name: string;
  qty: number | null;
  status: string;
  due: string;
  done: boolean;
}

const NAMES = ["Ada", "Grace", "Linus", "Margaret", "Alan", "Edsger"];
const STATUSES = [
  { label: "Open", value: "open" },
  { label: "In progress", value: "in-progress" },
  { label: "Done", value: "done" },
];

// Module scope: TanStack needs stable `data` and `columns`.
const initial: Row[] = Array.from({ length: 100_000 }, (_, id) => ({
  id,
  name: `${NAMES[id % NAMES.length]} ${id}`,
  qty: id % 97,
  status: STATUSES[id % STATUSES.length]!.value,
  due: `2026-${String((id % 12) + 1).padStart(2, "0")}-${String((id % 28) + 1).padStart(2, "0")}`,
  done: id % 3 === 0,
}));

// Columns 1-6 are editable, one per editor type. Columns 7-50 are read-only numbers:
// cell (row, col) shows (id * (col + 7)) % 10007.
const columns: DataGridColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name (text)", size: 160, meta: { editor: "text", label: "Name" } },
  { accessorKey: "qty", header: "Qty (number)", size: 120, meta: { editor: "number", label: "Qty" } },
  {
    accessorKey: "status",
    header: "Status (select)",
    size: 150,
    cell: ({ getValue }) => STATUSES.find((s) => s.value === getValue())?.label,
    meta: { editor: "select", label: "Status", options: STATUSES },
  },
  { accessorKey: "due", header: "Due (date)", size: 130, meta: { editor: "date", label: "Due" } },
  {
    accessorKey: "done",
    header: "Done (checkbox)",
    size: 130,
    meta: { editor: "checkbox", label: "Done" },
  },
  ...Array.from({ length: 44 }, (_, i) => ({
    id: `c${i + 7}`,
    header: `Col ${i + 7}`,
    size: 120,
    accessorFn: (row: Row) => (row.id * (i + 14)) % 10007,
  })),
];

// Module scope: a new `getRowId` rebuilds every row.
const getRowId = (row: Row) => String(row.id);

// New rows get an id no record has: the ids of `initial` are 0..99,999.
const blank = (id: number): Row => ({ id, name: "", qty: null, status: "open", due: "", done: false });

export function GridDemo({ DataGrid }: { DataGrid: typeof DataGridComponent }) {
  // Local demo state: edits show, a reload resets them.
  const [data, setData] = useState(initial);
  const nextId = useRef(initial.length);
  const grid = useDataGrid({
    data,
    columns,
    getRowId,
    // One call per edit, paste or clear. By record id, not row index: the rows can move before the edit lands.
    onCellsEdit: (edits) =>
      setData((rows) => {
        const changes = new Map<string, Record<string, unknown>>();
        for (const { rowId, columnId, value } of edits) changes.set(rowId, { ...changes.get(rowId), [columnId]: value });
        return rows.map((r) => {
          const change = changes.get(String(r.id));
          return change ? { ...r, ...change } : r;
        });
      }),
    onRowInsert: (index) => {
      const row = blank(nextId.current++); // outside the updater: React can run it twice
      setData((rows) => [...rows.slice(0, index), row, ...rows.slice(index)]);
    },
    onRowsDelete: (deleted) => {
      const ids = new Set(deleted.map((d) => d.rowId));
      setData((rows) => rows.filter((r) => !ids.has(String(r.id))));
    },
  });
  return <DataGrid grid={grid} label="100,000 rows by 50 columns" className="h-[70vh]" />;
}
