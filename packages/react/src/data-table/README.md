# data-table

React Data Table on TanStack Table v9 (`@tanstack/react-table` 9.3.1, pinned) with page, page size and sort in the URL through nuqs. The URL format comes from `@tablewright/core/url`.

Components render a real `<table>`. State is in `data-*` attributes (`data-state="selected"` on a row) and `aria-sort` on the `<th>`.

## Primitive bases

The Data Table works with all three shadcn bases: Base UI (`base`, the default), Radix (`radix`) and React Aria (`aria`).

| Files | Where | Why |
|---|---|---|
| `use-data-table.ts`, `sort-state.ts`, `page-sizes.ts` | shared, `data-table/` | No UI. One copy, so behavior cannot drift. |
| `data-table.tsx`, `data-table-column-header.tsx`, `data-table-pagination.tsx`, `data-table-select-column.tsx`, `data-table-view-options.tsx` | one copy each in `base/`, `radix/`, `aria/` | The primitives differ: checkbox, select, menu and button APIs (React Aria uses `onPress`, `isDisabled`, `isSelected`/`onChange` and `selectedKeys`). `data-table.tsx` and `data-table-column-header.tsx` are identical in `base/` and `radix/`. |

Every copy has the same file names, exported names and props, and imports only its own `@repo/ui-<base>/components/<name>` and `@repo/ui-<base>/lib/utils`. The Vitest suite runs against all three. The registry and CLI will copy only the user's base and rewrite `@repo/ui-<base>/...` to the user's own aliases. `components.json` has no raw `base` field, so the CLI resolves the base from shadcn's normalized config: the `style` value (`base-nova`, `radix-nova`, `aria-nova`).

The table is a native `<table>` in every base, with `<th scope="col">`, `colSpan` for grouped headers and `aria-sort` (spec §2 rule 1 and §13). `aria/data-table.tsx` does not use `@repo/ui-aria`'s table: that is React Aria's `role="grid"`, reserved for the future Data Grid. It copies the classes and `data-slot`s of shadcn's table instead, and uses React Aria only for the buttons, checkbox, select and menu. Grouped columns work in all bases.

In this repo import by base: `@tablewright/react/data-table/base/data-table`, `@tablewright/react/data-table/radix/data-table`, `@tablewright/react/data-table/aria/data-table`. `use-data-table` stays at `@tablewright/react/data-table/use-data-table`.

## Public API

- `useDataTable({ data, columns, mode, pageCount?, shallow?, getRowId? })` returns `{ table, query }` (`use-data-table.ts`). `query` is core `toQuery` of the URL state (client mode: with the clamped page; server mode: unclamped). It keeps its identity while the URL does not change.
  - `mode: "client"`: `data` is every row; TanStack sorts and pages it. `getRowId` is optional; `pageCount` is ignored. A page in the URL beyond the last page is clamped to it while rendering (`?page=9` with 3 pages shows page 3; the URL is not rewritten).
  - `mode: "server"`: `data` is one page, already sorted by the server. `pageCount` and `getRowId` are **required** (the options type enforces it): without `getRowId`, selection follows row position, so a selected row 0 would stay selected on the next page. Sorting and paging are manual. `shallow` (server mode only, default `false`) is passed to nuqs: with `false` the URL update reaches the server, so a Server Component refetches; with `true` Next.js does not re-render the server page, which is what you want when you fetch on the client. Client mode is always shallow and rejects the option. The hook does not correct the page: the server must clamp `page` itself, and the `pageCount` it returns drives the "Page x of y" label.
  - URL keys: `page`, `perPage`, `sort` (and `filters`, `join`, which are kept but have no UI yet). Defaults are left out: `?page=2&sort=title.asc`. A sort or page size change goes back to page 1. Page size is capped at core `MAX_PER_PAGE` (100): larger values are never written and `DataTablePagination` does not offer them. A page size that is not a whole number from 1 is ignored, page included (TanStack itself turns sizes below 1 into 1). A stale page from the URL (shown clamped) is cleared when sort or page size changes. Several table updates in one batch (two `nextPage()` calls) build on each other, and only the URL keys that changed are written.
  - Needs `NuqsAdapter` in the root layout.
- `useDataTableQuery()` returns `{ state, query }`: the parsed `TableUrlState` and core `toQuery(state)`, read from the same URL keys and parsers as `useDataTable`, unclamped. It does not write the URL. Use it when the data comes from your own fetch hook, which needs the page, sort and filters before the table exists. `query` keeps its identity while the URL does not change, so it is safe as a React Query `queryKey` (`use-data-table.ts`)
- `DataTable({ table, className?, children? })`: the `<table>` (hidden columns are removed from header and body), an empty-state row, and a slot above it for a toolbar. With a multi-sort, `aria-sort` is only on the primary sort column (unsorted headers have none; sort ids that match no sortable column are skipped; `invertSorting` columns announce the direction the rows are shown in); other sorted columns get visually hidden text such as "(sort priority 2, descending)" (`<base>/data-table.tsx`)
- `DataTableColumnHeader({ column, title })`: sort button; click cycles none, asc, desc, Shift-click adds a column. Name: "Sort by Title, ascending" (`<base>/data-table-column-header.tsx`)
- `DataTablePagination({ table, pageSizeOptions? })`: page size select (sizes come from the shared `pageSizeChoices` in `page-sizes.ts`), "Page x of y", first/previous/next/last, and "N of M row(s) selected" counted on the current page only, like the header checkbox (`<base>/data-table-pagination.tsx`)
- `DataTableViewOptions({ table })`: column visibility menu; labels come from `meta.label` (`<base>/data-table-view-options.tsx`)
- `selectColumn()`: checkbox column, "Select all" (indeterminate when partial) and "Select row N" (`<base>/data-table-select-column.tsx`)
- Types: `DataTableColumnDef<TData>`, `DataTableInstance<TData>`, `DataTableFeatures`

All action buttons are `type="button"`, so the table works inside a `<form>`.

Limits:

- Client sorting uses TanStack's sort functions, not core `compareRows`, so null ordering can differ from the server's. Use core `sortRows` on the server side if both must match.
- Selection and column visibility are not in the URL.

## Example

```tsx
"use client";

import { DataTable } from "./base/data-table";
import { DataTableColumnHeader } from "./base/data-table-column-header";
import { DataTablePagination } from "./base/data-table-pagination";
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

## Example: fetching on the client

`useDataTableQuery` gives the request before the table exists. Pass `shallow: true` so Next.js does not re-render the server page on every change.

```tsx
"use client";

import { useEffect, useState } from "react";
import { useDataTable, useDataTableQuery } from "./use-data-table";

export function Tasks() {
  const { query } = useDataTableQuery();
  // Any fetcher works. With React Query: useQuery({ queryKey: ["tasks", query], queryFn: ... })
  const [page, setPage] = useState<{ rows: Task[]; pageCount: number }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/tasks?${new URLSearchParams({ q: JSON.stringify(query) })}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      // A response for an older query must not overwrite the newer one.
      .then((next) => !controller.signal.aborted && setPage(next))
      .catch(() => {}); // show your own error state here
    return () => controller.abort();
  }, [query]);

  const { table } = useDataTable({
    data: page?.rows ?? [],
    columns,
    mode: "server",
    pageCount: page?.pageCount ?? 1,
    shallow: true,
    getRowId: (task) => task.id,
  });
  return <DataTable table={table} />;
}
```
