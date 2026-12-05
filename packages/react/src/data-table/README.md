# data-table

React Data Table on TanStack Table v9 (`@tanstack/react-table` 9.3.1, pinned) with page, page size, sort and filters in the URL through nuqs. The URL format comes from `@tablewright/core/url`.

Components render a real `<table>`. State is in `data-*` attributes (`data-state="selected"` on a row) and `aria-sort` on the `<th>`.

## Primitive bases

The Data Table works with all three shadcn bases: Base UI (`base`, the default), Radix (`radix`) and React Aria (`aria`).

| Files | Where | Why |
|---|---|---|
| `use-data-table.ts`, `use-url-state.ts`, `use-search-filter.ts`, `use-is-mobile.ts`, `selection.ts`, `filter-model.ts`, `filter-rows.ts`, `date-range.ts`, `sort-state.ts`, `page-sizes.ts` | shared, `data-table/` | No UI. One copy, so behavior cannot drift. |
| `data-table.tsx`, `data-table-column-header.tsx`, `data-table-pagination.tsx`, `data-table-select-column.tsx`, `data-table-view-options.tsx`, `data-table-toolbar.tsx`, `data-table-faceted-filter.tsx`, `data-table-date-filter.tsx`, `data-table-action-bar.tsx`, `data-table-skeleton.tsx` | one copy each in `base/`, `radix/`, `aria/` | The primitives differ: checkbox, select, menu, button, popover, command, calendar and drawer APIs (React Aria uses `onPress`, `isDisabled`, `isSelected`/`onChange` and `selectedKeys`). `data-table.tsx` and `data-table-column-header.tsx` are identical in `base/` and `radix/`. `data-table-skeleton.tsx` has three copies because `aria/` renders native table elements (the shadcn aria table is a `role="grid"`); the action bar differs only in `onClick` vs `onPress`. The popover and drawer triggers use `render` in `base/`, `asChild` in `radix/`, and React Aria's `PopoverTrigger` plus a controlled drawer in `aria/`; the faceted list is a cmdk `Command` in `base/` and `radix/`, a multi-select menu in `aria/`; the date filter is react-day-picker in `base/` and `radix/`, a `RangeCalendar` in `aria/` (it needs two clicks for a range, so a single day is a double click). |

Every copy has the same file names, exported names and props, and imports only its own `@repo/ui-<base>/components/<name>` and `@repo/ui-<base>/lib/utils`. The Vitest suite runs against all three. The registry and CLI will copy only the user's base and rewrite `@repo/ui-<base>/...` to the user's own aliases. `components.json` has no raw `base` field, so the CLI resolves the base from shadcn's normalized config: the `style` value (`base-nova`, `radix-nova`, `aria-nova`).

The table is a native `<table>` in every base, with `<th scope="col">`, `colSpan` for grouped headers and `aria-sort` (spec §2 rule 1 and §13). `aria/data-table.tsx` does not use `@repo/ui-aria`'s table: that is React Aria's `role="grid"`, reserved for the future Data Grid. It copies the classes and `data-slot`s of shadcn's table instead, and uses React Aria only for the buttons, checkbox, select and menu. Grouped columns work in all bases.

In this repo import by base: `@tablewright/react/data-table/base/data-table`, `@tablewright/react/data-table/radix/data-table`, `@tablewright/react/data-table/aria/data-table`. `use-data-table` stays at `@tablewright/react/data-table/use-data-table`.

## Public API

- `useDataTable({ data, columns, mode, pageCount?, rowCount?, shallow?, getRowId? })` returns `{ table, query, filters }` (`use-data-table.ts`). `query` is core `toQuery` of the URL state (client mode: with the clamped page; server mode: unclamped). It keeps its identity while the URL does not change.
  - `mode: "client"`: `data` is every row; TanStack sorts and pages it. `getRowId` is optional; `pageCount` is ignored. A page in the URL beyond the last page is clamped to it while rendering (`?page=9` with 3 pages shows page 3; the URL is not rewritten).
  - `mode: "server"`: `data` is one page, already sorted by the server. `pageCount` and `getRowId` are **required** (the options type enforces it): without `getRowId`, selection follows row position, so a selected row 0 would stay selected on the next page. Sorting and paging are manual. `shallow` (server mode only, default `false`) is passed to nuqs: with `false` the URL update reaches the server, so a Server Component refetches; with `true` Next.js does not re-render the server page, which is what you want when you fetch on the client. Client mode is always shallow and rejects the option. The hook does not correct the page: the server must clamp `page` itself, and the `pageCount` it returns drives the "Page x of y" label.
  - `filters` is the filter state: `{ model, count, setModel, setRule, reset, facetCounts }`. It is a plain object next to `table`, not TanStack column filters: those hold one value per column with no operator or join, while the URL and `query.where` hold a core `FilterModel`, so there is no mapping. `setModel(next | (prev) => next)` replaces the model (an updater that returns `prev` itself writes nothing, and the page stays); `setRule(column, operator, value?)` sets the one rule of a column (rule id = column id; `undefined` removes it); `reset()` removes every rule; `count` is `table.getRowCount()`, the text of the result-count live regions; `facetCounts(column)` counts rows per value over the rows the other filters keep (client mode; `undefined` in server mode; string values only, the strings the toolbar writes; an object without a prototype, so a value like `constructor` is a plain key). Every write goes through the same functional `write()` as sort and paging, goes back to page 1, and writes only the changed URL keys.
  - Client mode filters inside TanStack (global filtering with a filter function that runs core `evaluate` on `row.getValue(column)`), on the core rows, so rows keep their id and index (selection stays on the same row when a filter hides it and comes back with it), and TanStack sorts and pages the filtered rows: the page count, `table.getRowCount()` and "N of M row(s) selected" follow them. Values are what the cell shows, for any leaf column, including inside column groups and `accessorFn`s that use the row index; date columns must give a `Date`. A `between` rule on a `date` column whose operands are not two full ISO dates or datetimes in time order (`2026-01-07garbage`, or `20:00Z` back to `01:00Z`) is ignored (the URL is not rewritten). Server mode never filters; `query.where` carries the model, and the optional `rowCount` is the total for "N results" (without it the toolbar counts the rows on the page).
  - URL keys: `page`, `perPage`, `sort`, `filters`, `join`. Defaults are left out: `?page=2&sort=title.asc`. A sort, page size or filter change goes back to page 1. Page size is capped at core `MAX_PER_PAGE` (100): larger values are never written and `DataTablePagination` does not offer them. A page size that is not a whole number from 1 is ignored, page included (TanStack itself turns sizes below 1 into 1). A stale page from the URL (shown clamped) is cleared when sort or page size changes. Several table updates in one batch (two `nextPage()` calls) build on each other, and only the URL keys that changed are written.
  - Needs `NuqsAdapter` in the root layout.
- `useDataTableQuery()` returns `{ state, query }`: the parsed `TableUrlState` and core `toQuery(state)`, read from the same URL keys and parsers as `useDataTable`, unclamped. It does not write the URL. Use it when the data comes from your own fetch hook, which needs the page, sort and filters before the table exists. `query` keeps its identity while the URL does not change, so it is safe as a React Query `queryKey` (`use-data-table.ts`)
- `DataTable({ table, className?, children?, actionBar? })`: the `<table>` (hidden columns are removed from header and body), an empty-state row, and a slot above it for a toolbar, and `actionBar`, rendered under the table only while a row on the page is selected (with it, a `role="status"` region stays mounted and announces "3 rows selected"). With a multi-sort, `aria-sort` is only on the primary sort column (unsorted headers have none; sort ids that match no sortable column are skipped; `invertSorting` columns announce the direction the rows are shown in); other sorted columns get visually hidden text such as "(sort priority 2, descending)" (`<base>/data-table.tsx`)
- `DataTableColumnHeader({ column, title })`: sort button; click cycles none, asc, desc, Shift-click adds a column. Name: "Sort by Title, ascending" (`<base>/data-table-column-header.tsx`)
- `DataTablePagination({ table, pageSizeOptions? })`: page size select (sizes come from the shared `pageSizeChoices` in `page-sizes.ts`), "Page x of y", first/previous/next/last, and "N of M row(s) selected" counted on the current page only, like the header checkbox (`<base>/data-table-pagination.tsx`)
- `DataTableToolbar({ table, filters, searchColumn?, className?, children? })`: a search box on `searchColumn` (a `contains` rule, written 300 ms after the last key; no extra URL key, so it reaches `query.where` like any rule), one faceted filter per `enum` column with `meta.options`, one date filter per `date` column (leaf columns, so columns inside a column group count), a "Reset" button while a filter or search text is active (clears every rule, keeps the sort, focuses the search box), a `role="status"` live region ("24 results"; a copy also lives inside the drawer and inside popovers that hide the page, so it stays reachable) and `children` at the end (view options). Below 640px (`matchMedia`) the filters open in one "Filters" drawer instead of popovers (`<base>/data-table-toolbar.tsx`)
- `DataTableFacetedFilter({ filters, column, title, options, className? })`: popover with a searchable multi-select list, a count per option, the selected values as badges on the trigger, and "Clear filters". Writes `in`. `DataTableFacetedList` is the list alone, for the drawer (`<base>/data-table-faceted-filter.tsx`)
- `DataTableDateFilter({ filters, column, title, className? })`: popover with a calendar for one day or a range. Writes one `between` rule, only when both ends are chosen (the same day twice is one day; leaving the calendar, or Clear dates, drops a half-chosen range), with two ISO strings that cover whole UTC days (`2026-03-01T00:00:00.000Z` to `2026-03-05T23:59:59.999Z`), so `eq` is not used and a column that stores local times needs its own conversion. `DataTableDateRange` is the calendar alone (`<base>/data-table-date-filter.tsx`)
- `DataTableActionBar({ table, className?, children? })`: bulk actions for the selected rows, passed to `DataTable`'s `actionBar`. A labelled group ("Bulk actions") that sticks to the bottom of the viewport inside the table's container (so it never covers the pagination): "3 rows selected on this page" ("on this page" only with more than one page), your `children` buttons, and "Clear selection". Escape inside it clears the selection (not Escape in a dialog an action opened: that one is portaled out of the bar). Clear and Escape move focus to "Select all", because the focused button unmounts; so does any other way the bar unmounts while focus is inside it (an action that makes the selected rows leave a filter), via `useFocusSelectAllOnUnmount` in `selection.ts` (`<base>/data-table-action-bar.tsx`)
  - **Mutable data needs `getRowId`.** In client mode the default row id is the row's index, so deleting or reordering rows moves the selection onto other rows. Pass `getRowId: (row) => row.id`. To drop only deleted rows from the selection, use `table.setRowSelection((selection) => ...)` with their ids removed: `table.resetRowSelection()` also clears the selection on other pages. In a confirm dialog, capture the row ids when it opens and close it if the page's selection changes, so it never deletes rows it did not show.
  - **Selection scope: the current page.** `selectedPageRows(table)` (`selection.ts`, import `@tablewright/react/data-table/selection`) returns the selected rows of `table.getRowModel()`: the rows the header checkbox, the pagination summary and the bar count. "Clear selection" deselects that page. Do not use `table.getSelectedRowModel()` in an action: it holds selected rows on other pages and rows a filter hides, which the bar did not count. Selection on other pages stays in the table state, and the bar returns when you go back. In server mode it is the rows of the current response.
- `DataTableSkeleton({ columnCount, rowCount?, className? })`: loading placeholder for a `DataTable`: a native table with `aria-busy="true"`, a hidden "Loading" caption (its accessible name), a header row and `rowCount` (default 10) rows of shadcn `Skeleton`. Same row height as one-line cells, so the real rows do not shift the page only when the loaded row count matches `rowCount`; column widths are not matched. `Skeleton` already has `motion-reduce:animate-none` (`<base>/data-table-skeleton.tsx`)
- `DataTableViewOptions({ table })`: column visibility menu; labels come from `meta.label` (`<base>/data-table-view-options.tsx`)
- `selectColumn()`: checkbox column, "Select all" (indeterminate when partial) and "Select row N" (`<base>/data-table-select-column.tsx`)
- Types: `DataTableColumnDef<TData>`, `DataTableInstance<TData>`, `DataTableFeatures`, `DataTableFilters`

All action buttons are `type="button"`, so the table works inside a `<form>`.

Limits:

- One rule per column from the toolbar; the advanced rule builder (several rules per column, operators, `or`) is not built. `setModel` accepts any model.
- Client sorting uses TanStack's sort functions, not core `compareRows`, so null ordering can differ from the server's. Use core `sortRows` on the server side if both must match.
- Selection and column visibility are not in the URL.

## Example

```tsx
"use client";

import { DataTable } from "./base/data-table";
import { DataTableToolbar } from "./base/data-table-toolbar";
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
    // The toolbar reads `meta`: `enum` + `options` gets a faceted filter, `date` a date filter.
    meta: { kind: "text", label: "Title" },
  },
];

export function Tasks({ data }: { data: Task[] }) {
  const { table, filters } = useDataTable({ data, columns, mode: "client" });
  return (
    <>
      <DataTable table={table}>
        <DataTableToolbar table={table} filters={filters} searchColumn="title" />
      </DataTable>
      <DataTablePagination table={table} />
    </>
  );
}
```

## Example: action bar and skeleton

```tsx
import { DataTableActionBar } from "./base/data-table-action-bar";
import { DataTableSkeleton } from "./base/data-table-skeleton";
import { selectedPageRows } from "./selection";

function TaskActions({ table }: { table: DataTableInstance<Task> }) {
  return (
    <DataTableActionBar table={table}>
      <Button onClick={() => archive(selectedPageRows(table).map((row) => row.original.id))}>Archive</Button>
    </DataTableActionBar>
  );
}

// <DataTable table={table} actionBar={<TaskActions table={table} />} />
// While loading: <DataTableSkeleton columnCount={columns.length} rowCount={10} />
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
