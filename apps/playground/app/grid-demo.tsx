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
  c7: number | null;
  c8: number | null;
  c9: number | null;
  c10: number | null;
  c11: number | null;
}

const NAMES = ["Ada", "Grace", "Linus", "Margaret", "Alan", "Edsger"];
const STATUSES = [
  { label: "Open", value: "open" },
  { label: "In progress", value: "in-progress" },
  { label: "Done", value: "done" },
];

// Column n (7-50) of row `id` shows (id * (n + 7)) % 10007.
const num = (id: number, n: number) => (id * (n + 7)) % 10007;

// Module scope: TanStack needs stable `data` and `columns`.
const initial: Row[] = Array.from({ length: 100_000 }, (_, id) => ({
  id,
  name: `${NAMES[id % NAMES.length]} ${id}`,
  qty: id % 97,
  status: STATUSES[id % STATUSES.length]!.value,
  due: `2026-${String((id % 12) + 1).padStart(2, "0")}-${String((id % 28) + 1).padStart(2, "0")}`,
  done: id % 3 === 0,
  c7: num(id, 7),
  c8: num(id, 8),
  c9: num(id, 9),
  c10: num(id, 10),
  c11: num(id, 11),
}));

// Columns 2-11 are editable (one per editor type, then five number columns), so a pasted block of ten columns is written in full.
// Columns 12-50 are read-only numbers.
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
  ...(["c7", "c8", "c9", "c10", "c11"] as const).map((key) => ({
    accessorKey: key,
    header: `Col ${key.slice(1)} (number)`,
    size: 120,
    meta: { editor: "number" as const, label: `Col ${key.slice(1)}` },
  })),
  ...Array.from({ length: 39 }, (_, i) => ({
    id: `c${i + 12}`,
    header: `Col ${i + 12}`,
    size: 120,
    accessorFn: (row: Row) => num(row.id, i + 12),
  })),
];

// Module scope: a new `getRowId` rebuilds every row.
const getRowId = (row: Row) => String(row.id);

// New rows get an id no record has: the ids of `initial` are 0..99,999.
const blank = (id: number): Row => ({ id, name: "", qty: null, status: "open", due: "", done: false, c7: null, c8: null, c9: null, c10: null, c11: null });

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
