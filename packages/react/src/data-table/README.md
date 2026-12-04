# data-table

React Data Table on TanStack Table v9 (`@tanstack/react-table` 9.3.1, pinned) with page, page size and sort in the URL through nuqs. The URL format comes from `@tablewright/core/url`.

Components render a real `<table>`. State is in `data-*` attributes (`data-state="selected"` on a row) and `aria-sort` on the `<th>`.

> Components import shadcn/ui from `@repo/ui/components/<name>` and `cn` from `@repo/ui/lib/utils`. The registry build will rewrite these to the user's own aliases.

## Public API

- `useDataTable({ data, columns, mode, pageCount?, getRowId? })` returns `{ table }` (`use-data-table.ts`)
  - `mode: "client"`: `data` is every row; TanStack sorts and pages it. `getRowId` is optional; `pageCount` is ignored. A page in the URL beyond the last page is clamped to it while rendering (`?page=9` with 3 pages shows page 3; the URL is not rewritten).
  - `mode: "server"`: `data` is one page, already sorted by the server. `pageCount` and `getRowId` are **required** (the options type enforces it): without `getRowId`, selection follows row position, so a selected row 0 would stay selected on the next page. Sorting and paging are manual and the URL update is not shallow (`shallow: false`), so a Server Component refetches. The hook does not correct the page: the server must clamp `page` itself, and the `pageCount` it returns drives the "Page x of y" label.
  - URL keys: `page`, `perPage`, `sort` (and `filters`, `join`, which are kept but have no UI yet). Defaults are left out: `?page=2&sort=title.asc`. A sort or page size change goes back to page 1. Page size is capped at core `MAX_PER_PAGE` (100): larger values are never written and `DataTablePagination` does not offer them. A page size that is not a whole number from 1 is ignored, page included (TanStack itself turns sizes below 1 into 1). A stale page from the URL (shown clamped) is cleared when sort or page size changes. Several table updates in one batch (two `nextPage()` calls) build on each other, and only the URL keys that changed are written.
  - Needs `NuqsAdapter` in the root layout.
- `DataTable({ table, className?, children? })`: the `<table>` (hidden columns are removed from header and body), an empty-state row, and a slot above it for a toolbar. With a multi-sort, `aria-sort` is only on the primary sort column (unsorted headers have none; sort ids that match no sortable column are skipped; `invertSorting` columns announce the direction the rows are shown in); other sorted columns get visually hidden text such as "(sort priority 2, descending)" (`data-table.tsx`)
- `DataTableColumnHeader({ column, title })`: sort button; click cycles none, asc, desc, Shift-click adds a column. Name: "Sort by Title, ascending" (`data-table-column-header.tsx`)
- `DataTablePagination({ table, pageSizeOptions? })`: page size select, "Page x of y", first/previous/next/last, and "N of M row(s) selected" counted on the current page only, like the header checkbox (`data-table-pagination.tsx`)
- `DataTableViewOptions({ table })`: column visibility menu; labels come from `meta.label` (`data-table-view-options.tsx`)
- `selectColumn()`: checkbox column, "Select all" (indeterminate when partial) and "Select row N" (`data-table-select-column.tsx`)
- Types: `DataTableColumnDef<TData>`, `DataTableInstance<TData>`, `DataTableFeatures`

All action buttons are `type="button"`, so the table works inside a `<form>`.

Limits:

- Client sorting uses TanStack's sort functions, not core `compareRows`, so null ordering can differ from the server's. Use core `sortRows` on the server side if both must match.
- Selection and column visibility are not in the URL.

## Example

```tsx
"use client";

import { DataTable } from "./data-table";
import { DataTableColumnHeader } from "./data-table-column-header";
import { DataTablePagination } from "./data-table-pagination";
import { useDataTable, type DataTableColumnDef } from "./use-data-table";

interface Task {
  id: string;
  title: string;
}

// Keep `data` and `columns` stable (module scope or memo).
const columns: DataTableColumnDef<Task>[] = [
  {
    accessorKey: "title",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Title" />
    ),
  },
];

export function Tasks({ data }: { data: Task[] }) {
  const { table } = useDataTable({ data, columns, mode: "client" });
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  );
}
```
