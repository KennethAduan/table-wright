"use client";

import { DataGrid } from "@tablewright/react/data-grid/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@tablewright/react/data-grid/use-data-grid";

interface Row {
  id: number;
}

// Module scope: TanStack needs stable `data` and `columns`. Cell (row, col) shows (id * (col + 7)) % 10007, so the values are deterministic.
const data: Row[] = Array.from({ length: 100_000 }, (_, id) => ({ id }));
const columns: DataGridColumnDef<Row>[] = Array.from({ length: 50 }, (_, c) => ({
  id: `c${c}`,
  header: `Col ${c + 1}`,
  size: 120,
  accessorFn: (row: Row) => (row.id * (c + 7)) % 10007,
}));

export function GridDemo() {
  const grid = useDataGrid({ data, columns, getRowId: (row) => String(row.id) });
  return <DataGrid grid={grid} label="100,000 rows by 50 columns" className="h-[70vh]" />;
}
