import type { DataGridColumnDef } from "@/components/tablewright/data-grid/use-data-grid";

export const GRID_STATUSES = [
  { label: "Backlog", value: "backlog" },
  { label: "Todo", value: "todo" },
  { label: "In progress", value: "in-progress" },
  { label: "Done", value: "done" },
];

export interface GridRow {
  id: string;
  title: string;
  status: string | null;
  estimate: number | null;
  /** `yyyy-mm-dd`, what the date editor commits. */
  due: string | null;
  billable: boolean;
}

const VERBS = ["Fix", "Design", "Write", "Review", "Refactor", "Ship", "Test", "Document"];
const NOUNS = ["login form", "billing page", "search index", "email digest", "dashboard", "API client", "onboarding", "export job"];

/** Seeded, so the server and the client render the same rows. */
export function makeGridRows(count: number): GridRow[] {
  let seed = 7;
  const next = (max: number) => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return seed % max;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: `ROW-${String(i + 1).padStart(5, "0")}`,
    title: `${VERBS[next(VERBS.length)]} ${NOUNS[next(NOUNS.length)]}`,
    status: GRID_STATUSES[next(GRID_STATUSES.length)]!.value,
    estimate: next(40) + 1,
    due: `2026-${String(next(12) + 1).padStart(2, "0")}-${String(next(28) + 1).padStart(2, "0")}`,
    billable: next(2) === 1,
  }));
}

export const getGridRowId = (row: GridRow) => row.id;

/** One column per editor, plus a read-only id. Module scope: TanStack needs stable `columns`. */
export const gridColumns: DataGridColumnDef<GridRow>[] = [
  { accessorKey: "id", header: "ID", size: 110 },
  { accessorKey: "title", header: "Title", size: 240, meta: { editor: "text", label: "Title" } },
  {
    accessorKey: "status",
    header: "Status",
    size: 150,
    // A cell shows the stored value; a select column shows the option label through `cell`.
    cell: ({ getValue }) => GRID_STATUSES.find((status) => status.value === getValue())?.label ?? "",
    meta: { editor: "select", options: GRID_STATUSES, label: "Status" },
  },
  { accessorKey: "estimate", header: "Hours", size: 100, meta: { editor: "number", label: "Hours" } },
  { accessorKey: "due", header: "Due", size: 150, meta: { editor: "date", label: "Due" } },
  { accessorKey: "billable", header: "Billable", size: 110, meta: { editor: "checkbox", label: "Billable" } },
];
