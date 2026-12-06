# data-table

React Data Table on TanStack Table v9 (`@tanstack/react-table` 9.3.1, pinned) with page, page size, sort and filters in the URL through nuqs. The URL format comes from `@tablewright/core/url`.

Components render a real `<table>`. State is in `data-*` attributes (`data-state="selected"` on a row) and `aria-sort` on the `<th>`.

## Primitive bases

The Data Table works with all three shadcn bases: Base UI (`base`, the default), Radix (`radix`) and React Aria (`aria`).

| Files | Where | Why |
|---|---|---|
| `use-data-table.ts`, `use-url-state.ts`, `use-search-filter.ts`, `use-advanced-filter.ts`, `use-debounced-text.ts`, `use-is-mobile.ts`, `use-scroll-edges.ts`, `selection.ts`, `filter-model.ts`, `filter-rule-values.ts`, `filter-rows.ts`, `date-range.ts`, `sort-state.ts`, `page-sizes.ts` | shared, `data-table/` | No UI. One copy, so behavior cannot drift. |
| `data-table.tsx`, `data-table-column-header.tsx`, `data-table-pagination.tsx`, `data-table-select-column.tsx`, `data-table-view-options.tsx`, `data-table-toolbar.tsx`, `data-table-faceted-filter.tsx`, `data-table-date-filter.tsx`, `data-table-advanced-filter.tsx`, `data-table-filter-rule.tsx`, `data-table-action-bar.tsx`, `data-table-skeleton.tsx` | one copy each in `base/`, `radix/`, `aria/` | The primitives differ: checkbox, select, menu, button, popover, command, calendar and drawer APIs (React Aria uses `onPress`, `isDisabled`, `isSelected`/`onChange` and `selectedKeys`). `data-table.tsx` and `data-table-column-header.tsx` are identical in `base/` and `radix/`. `data-table-skeleton.tsx` has three copies because `aria/` renders native table elements (the shadcn aria table is a `role="grid"`); the action bar differs only in `onClick` vs `onPress`. The popover and drawer triggers use `render` in `base/`, `asChild` in `radix/`, and React Aria's `PopoverTrigger` plus a controlled drawer in `aria/`; the faceted list is a cmdk `Command` in `base/` and `radix/`, a multi-select menu in `aria/`; the date filter is react-day-picker in `base/` and `radix/`, a `RangeCalendar` in `aria/` (it needs two clicks for a range, so a single day is a double click); the rule builder's selects are Base UI `items` + `onValueChange`, Radix `onValueChange`, and React Aria `onChange` with `id`s. |

Every copy has the same file names, exported names and props, and imports only its own `@repo/ui-<base>/components/<name>` and `@repo/ui-<base>/lib/utils`. The Vitest suite runs against all three. The registry (`packages/registry`) and CLI (`packages/cli`) copy only the user's base, flatten `base/`, `radix/` or `aria/` into `data-table/` and rewrite `@repo/ui-<base>/...` to the user's own aliases. `components.json` has no raw `base` field, so the CLI asks shadcn (`shadcn info --json`, `config.base`) instead of reading `style`: legacy styles such as `new-york` resolve to Radix without a `radix-` prefix.

The table is a native `<table>` in every base, with `<th scope="col">`, `colSpan` for grouped headers and `aria-sort` (spec §2 rule 1 and §13). `aria/data-table.tsx` does not use `@repo/ui-aria`'s table: that is React Aria's `role="grid"`, reserved for the future Data Grid. It copies the classes and `data-slot`s of shadcn's table instead, and uses React Aria only for the buttons, checkbox, select and menu. Grouped columns work in all bases.

In this repo import by base: `@tablewright/react/data-table/base/data-table`, `@tablewright/react/data-table/radix/data-table`, `@tablewright/react/data-table/aria/data-table`. `use-data-table` stays at `@tablewright/react/data-table/use-data-table`.

## Public API

- `useDataTable({ data, columns, mode, pageCount?, rowCount?, shallow?, getRowId? })` returns `{ table, query, filters }` (`use-data-table.ts`). `query` is core `toQuery` of the URL state (client mode: with the clamped page; server mode: unclamped). It keeps its identity while the URL does not change.
  - `mode: "client"`: `data` is every row; TanStack sorts and pages it. `getRowId` is optional; `pageCount` is ignored. A page in the URL beyond the last page is clamped to it while rendering (`?page=9` with 3 pages shows page 3; the URL is not rewritten).
  - `mode: "server"`: `data` is one page, already sorted by the server. `pageCount` and `getRowId` are **required** (the options type enforces it): without `getRowId`, selection follows row position, so a selected row 0 would stay selected on the next page. Sorting and paging are manual. `shallow` (server mode only, default `false`) is passed to nuqs: with `false` the URL update reaches the server, so a Server Component refetches; with `true` Next.js does not re-render the server page, which is what you want when you fetch on the client. Client mode is always shallow and rejects the option. The hook does not correct the page: the server must clamp `page` itself, and the `pageCount` it returns drives the "Page x of y" label.
  - `filters` is the filter state: `{ model, count, setModel, setRule, reset, resets, facetCounts }`. It is a plain object next to `table`, not TanStack column filters: those hold one value per column with no operator or join, while the URL and `query.where` hold a core `FilterModel`, so there is no mapping. `setModel(next | (prev) => next)` replaces the model (an updater that returns `prev` itself writes nothing, and the page stays); `setRule(column, operator, value?)` sets the rule of a column **and operator** (a new rule gets the column id as its id; an existing one keeps its id; `undefined` removes it; rules of the same column with another operator are not touched); `reset()` removes every rule and bumps `resets`, so a search box drops the text it was about to write (the toolbar's search box does; Reset and "Clear filters" share this path); `count` is `table.getRowCount()`, the text of the result-count live regions; `facetCounts(column)` counts rows per value over the rows the other filters keep (client mode; `undefined` in server mode; string values only, the strings the toolbar writes; an object without a prototype, so a value like `constructor` is a plain key). Every write goes through the same functional `write()` as sort and paging, goes back to page 1, and writes only the changed URL keys.
  - Client mode filters inside TanStack (global filtering with a filter function that runs core `evaluate` on `row.getValue(column)`), on the core rows, so rows keep their id and index (selection stays on the same row when a filter hides it and comes back with it), and TanStack sorts and pages the filtered rows: the page count, `table.getRowCount()` and "N of M row(s) selected" follow them. Values are what the cell shows, for any leaf column, including inside column groups and `accessorFn`s that use the row index; date columns must give a `Date`. A `between` rule on a `date` column whose operands are not two full ISO dates or datetimes in time order (`2026-01-07garbage`, or `20:00Z` back to `01:00Z`) is ignored (the URL is not rewritten). Server mode never filters; `query.where` carries the model, and the optional `rowCount` is the total for "N results" (without it the toolbar counts the rows on the page).
  - URL keys: `page`, `perPage`, `sort`, `filters`, `join`. Defaults are left out: `?page=2&sort=title.asc`. A sort, page size or filter change goes back to page 1. Page size is capped at core `MAX_PER_PAGE` (100): larger values are never written and `DataTablePagination` does not offer them. A page size that is not a whole number from 1 is ignored, page included (TanStack itself turns sizes below 1 into 1). A stale page from the URL (shown clamped) is cleared when sort or page size changes. Several table updates in one batch (two `nextPage()` calls) build on each other, and only the URL keys that changed are written.
  - Needs `NuqsAdapter` in the root layout.
- `useDataTableQuery()` returns `{ state, query }`: the parsed `TableUrlState` and core `toQuery(state)`, read from the same URL keys and parsers as `useDataTable`, unclamped. It does not write the URL. Use it when the data comes from your own fetch hook, which needs the page, sort and filters before the table exists. `query` keeps its identity while the URL does not change, so it is safe as a React Query `queryKey` (`use-data-table.ts`)
- `DataTable({ table, className?, children?, actionBar?, filters?, label? })`: the `<table>` inside a scroll region (`role="region"`, named by `label`, default "Table"; `tabIndex=0` only while it overflows, so a keyboard user can scroll sideways with the arrow keys and a table that fits adds no tab stop; a fade and a chevron at the edge that still has columns say there is more (mirrored for `dir="rtl"`), from `useScrollEdges` in `use-scroll-edges.ts`) (hidden columns are removed from header and body), an empty-state row ("No results."; with `filters` from `useDataTable` and a rule active it reads "No rows match these filters" with a "Clear filters" button that resets the filters, also cancelling a search still being typed, and moves focus to the search box, else to the first sort button), a touch hint "Swipe for more columns" above the table below 640px while it overflows (`aria-hidden`, from the same scroll-edge state as the fade), and a slot above it for a toolbar, and `actionBar`, rendered under the table only while a row on the page is selected (with it, a `role="status"` region stays mounted and announces "3 rows selected"). With a multi-sort, `aria-sort` is only on the primary sort column (unsorted headers have none; sort ids that match no sortable column are skipped; `invertSorting` columns announce the direction the rows are shown in); other sorted columns get visually hidden text such as "(sort priority 2, descending)" (`<base>/data-table.tsx`; `data-table-column-header.tsx` also shows the place in the order as a small number next to the sort icon while more than one column is sorted, `aria-hidden`)
- `DataTableColumnHeader({ column, title, align? })`: `align="end"` right-aligns the header for numeric columns (the "+" button is drawn on its left; tab order is unchanged). Sort button; click cycles none, asc, desc, Shift-click adds a column. Name: "Sort by Title, ascending". A small "+" button beside it does what Shift-click does, for touch and for anyone without a Shift key. It has a tooltip on hover and focus (shadcn `Tooltip`: "Add to sort", then "Reverse, keep other sorts", then "Remove from sort"; Radix needs its `TooltipProvider`, which the header renders itself). Accessible names: "Add Title to sort", then "Change Title to descending, keep other sorts", then "Remove Title from sort" (`<base>/data-table-column-header.tsx`)
- `DataTablePagination({ table, pageSizeOptions? })`: page size select (sizes come from the shared `pageSizeChoices` in `page-sizes.ts`), "Page x of y", first/previous/next/last, and "N of M row(s) selected" counted on the current page only, like the header checkbox (`<base>/data-table-pagination.tsx`)
- `DataTableToolbar({ table, filters, searchColumn?, optionIcons?, className?, children? })`: a search box with a search icon (shadcn `InputGroup`) on `searchColumn` (a `contains` rule, written 300 ms after the last key; no extra URL key, so it reaches `query.where` like any rule), one faceted filter per `enum` column with `meta.options`, one date filter per `date` column (leaf columns, so columns inside a column group count), a "Reset" button while the model has any rule or search text is pending (clears every rule, keeps the sort, focuses the search box), a visible `role="status"` result count ("24 results", next to the filters and the live region in one; a copy also lives inside the drawer and inside popovers that hide the page, so it stays reachable) and `children` at the end (view options). Below 640px (`matchMedia`) buttons, inputs and checkboxes in the toolbar, table, pagination and action bar grow to 44px touch targets (`max-sm:` classes only; desktop is unchanged), and the filters open in one "Filters" drawer instead of popovers (`<base>/data-table-toolbar.tsx`)
- `DataTableFacetedFilter({ filters, column, title, options, icons?, className? })`: popover with a searchable multi-select list, a count per option, the selected values as badges on the trigger, and "Clear filters". Writes `in`. `DataTableFacetedList` is the list alone, for the drawer (`<base>/data-table-faceted-filter.tsx`)
- `DataTableDateFilter({ filters, column, title, className? })`: popover with a calendar for one day or a range. Writes one `between` rule, only when both ends are chosen (the same day twice is one day; leaving the calendar, or Clear dates, drops a half-chosen range), with two ISO strings that cover whole UTC days (`2026-03-01T00:00:00.000Z` to `2026-03-05T23:59:59.999Z`), so `eq` is not used and a column that stores local times needs its own conversion. `DataTableDateRange` is the calendar alone (`<base>/data-table-date-filter.tsx`)
- `DataTableAdvancedFilter({ table, filters, className? })`: the rule builder over the whole filter model (`<base>/data-table-advanced-filter.tsx`, rows in `<base>/data-table-filter-rule.tsx`). An "Advanced filters" button (the same text at every width, so the visible text is the name; below 640px the toolbar has its own "Filters" button next to it; accessible name "Advanced filters, 2 active", the badge counts the rules in the URL) opens a popover; below 640px a drawer with its own result count and "Show results" (same `useIsMobile` pattern as the toolbar). Put it in the toolbar's `children`, or next to it. See [Rule builder](#rule-builder).
- `useAdvancedFilter(table, filters)` (`use-advanced-filter.ts`): the builder's state and actions, shared by the three bases. `useDebouncedText(stored, commit)` (`use-debounced-text.ts`): a text box value committed 300 ms after the last key or on blur. `filter-rule-values.ts`: the pure parts (operator labels, which control a rule needs, `isComplete`, defaults when the column or operator changes).
- `DataTableActionBar({ table, className?, children? })`: bulk actions for the selected rows, passed to `DataTable`'s `actionBar`. A labelled group ("Bulk actions") that sticks to the bottom of the viewport inside the table's container (so it never covers the pagination): "3 rows selected on this page" ("on this page" only with more than one page), your `children` buttons, and "Clear selection". Escape inside it clears the selection (not Escape in a dialog an action opened: that one is portaled out of the bar). Clear and Escape move focus to "Select all", because the focused button unmounts; so does any other way the bar unmounts while focus is inside it (an action that makes the selected rows leave a filter), via `useFocusSelectAllOnUnmount` in `selection.ts` (`<base>/data-table-action-bar.tsx`)
  - **Mutable data needs `getRowId`.** In client mode the default row id is the row's index, so deleting or reordering rows moves the selection onto other rows. Pass `getRowId: (row) => row.id`. To drop only deleted rows from the selection, use `table.setRowSelection((selection) => ...)` with their ids removed: `table.resetRowSelection()` also clears the selection on other pages. In a confirm dialog, capture the row ids when it opens and close it if the page's selection changes, so it never deletes rows it did not show.
  - **Selection scope: the current page.** `selectedPageRows(table)` (`selection.ts`, import `@tablewright/react/data-table/selection`) returns the selected rows of `table.getRowModel()`: the rows the header checkbox, the pagination summary and the bar count. "Clear selection" deselects that page. Do not use `table.getSelectedRowModel()` in an action: it holds selected rows on other pages and rows a filter hides, which the bar did not count. Selection on other pages stays in the table state, and the bar returns when you go back. In server mode it is the rows of the current response.
- `DataTableSkeleton({ columnCount, rowCount?, className? })`: loading placeholder for a `DataTable`: a native table with `aria-busy="true"`, a hidden "Loading" caption (its accessible name), a header row and `rowCount` (default 10) rows of shadcn `Skeleton`. Same row height as one-line cells (including the `max-sm:` header and cell sizes), so the real rows do not shift the page only when the loaded row count matches `rowCount`; column widths are not matched. `Skeleton` already has `motion-reduce:animate-none` (`<base>/data-table-skeleton.tsx`)
- `DataTableViewOptions({ table })`: column visibility menu; labels come from `meta.label` (`<base>/data-table-view-options.tsx`)
- `selectColumn()`: checkbox column, "Select all rows on this page" (indeterminate when partial; the header checkbox selects the current page only, so its name says so; `SELECT_ALL_LABEL` in `selection.ts`) and "Select row N" (`<base>/data-table-select-column.tsx`)
- Types: `DataTableColumnDef<TData>`, `DataTableInstance<TData>`, `DataTableFeatures`, `DataTableFilters`

**Option icons.** `ColumnOption.icon` (core) is a string, so `meta` stays plain data and core stays framework-free. `DataTableToolbar`'s `optionIcons` (and `DataTableFacetedFilter`'s `icons`) is a `Record<string, ComponentType>` from that string to a component, for example `{ circle: Circle }` from lucide (`OptionIcons` in `filter-model.ts`). The icon shows beside the label in the list and in the trigger's badges, `aria-hidden`; an `icon` with no entry shows nothing. The rule builder does not show option icons.

**Look.** Everything uses shadcn tokens only: headers are `text-muted-foreground` and turn `text-foreground` on the sorted column (`aria-sort`), rows are 32px with one-line cells (44px touch rows on phones: the `max-sm:` rules are unchanged), hover is `bg-muted/50`, a selected row is a `bg-primary/5` tint (muted text inside it should be `text-foreground/70`: `text-muted-foreground` falls under 4.5:1 on the tint in the default shadcn theme), the search box has a search icon (`InputGroup`), and the empty state has a muted icon above its text (`Inbox`; `SearchX` when filters hide every row). `DataTableSkeleton` uses the same row and header heights. Install needs the shadcn `input-group` component (the toolbar uses it).

All action buttons are `type="button"`, so the table works inside a `<form>`.

Limits:

- The toolbar owns one rule per column and operator: `in` for a faceted filter, `contains` for search, `between` for dates. Other rules, including more rules on the same column, are the rule builder's. `setModel` accepts any model.
- Client sorting uses TanStack's sort functions, not core `compareRows`, so null ordering can differ from the server's. Use core `sortRows` on the server side if both must match.
- Selection and column visibility are not in the URL.

## Rule builder

`DataTableAdvancedFilter` is a rule builder over the same `FilterModel` as the toolbar. Each row is a labelled group ("Filter 1 of 3") with a column select (every leaf column with `meta`), an operator select (`builderOperators(kind, rule.operator)`: core `operatorsFor(kind)` without `eq` / `neq` on dates, unless the rule already has one, so an old URL rule stays visible and editable; labels from `operatorLabel`: "is", "is not", "contains", "is before", "is between", "is empty"...). Dates have no "is" / "is not" because `eq` compares instants and a day is a whole UTC day (the row at 13:00 on Jan 3 would not match "is Jan 3"); whole-day equality is "is between" with the same day at both ends, a value control and "Remove filter: Status is in Todo, Done". The second row has the "and / or" select (the join), later rows repeat it as text. "Add filter" and "Clear all" sit under the rows.

| Kind and operator | Value control | Written value |
|---|---|---|
| text: `eq`, `neq`, `contains`, `notContains` | text box, debounced 300 ms | string |
| number: `eq`..`gte` | number input, debounced | number |
| number: `between` | two number inputs | `[low, high]`, low not above high |
| enum: `eq`, `neq` | select over `meta.options` | option value |
| enum: `in`, `notIn` | toggle buttons (`aria-pressed`) | array of option values |
| boolean: `eq` | select True / False | boolean |
| date: `eq`..`gte` | native date input | ISO string of the start of the UTC day (`lte` and `gt`: its end), see below |
| date: `between` | two native date inputs | `dayRange` strings: whole UTC days, as the toolbar's date filter writes them |
| `isEmpty`, `isNotEmpty` | none | none |

- **Edits apply live, there is no Apply button.** The URL is the source of truth and every complete edit is one discrete choice, like the toolbar: it is written at once (one page reset, only the changed URL keys). Typed values are debounced (300 ms or blur), so the table does not refilter on every key and the result count is announced once the edit settles. An Apply button would need a second "dirty" state next to the URL, and results would not follow while you build.
- **Incomplete rules stay in the builder.** A new row, a changed column, an empty text box, half a range or a range with its ends the wrong way round is a draft: it is not written to the URL, does not filter and is not counted on the trigger. It keeps its place (and its React key, the core `FilterRule.id`) and is written the moment it is complete. A complete rule that is edited back to incomplete leaves the URL the same way. Drafts live in the component, so they are lost on reload. If a rule of the URL takes a draft's id (the toolbar reuses the column id: clear a `Title contains` rule in the builder, then search again), the draft is shown under another id (`<id>-draft`), so rows never share a key or a Remove button; the live rule keeps its id.
- Changing the **column** resets operator and value to the first operator of the new kind and no value. Changing the **operator** keeps the value when the new operator takes the same kind of value (is / is not, is in / is not in, less than / greater than) and clears it otherwise.
- Date `eq` and `neq` compare the exact instant at the start of the UTC day (the core filter has no "same day" operator): use "is between" for a whole day. "is before" and "is on or after" use the start of the day, "is after" and "is on or before" its end.
- **Focus:** Add moves focus to the new row's column select. Remove moves it to the next row's column select, else the previous one, else "Add filter". Clear all moves it to "Add filter". The popover and drawer return focus to the trigger.
- **Result count:** like the date filter, the popover carries no live region in Base UI and Radix (the toolbar's "N results" stays reachable) and one inside the React Aria popover (it hides the page); the drawer has its own. A table needs a `DataTableToolbar` (or its own `role="status"`) for the count.
- **Coexistence with the toolbar.** Both edit the same model. A faceted filter's `in` rule is a row in the builder (its id is the column id), the toolbar's search is a `contains` rule on its column, a date filter's range a `between` row. The builder's `in` / `contains` / `between` rule on a column shows in the toolbar control of that column, and the toolbar edits the first rule with that column and operator in place (keeping its id). Every builder write patches the one rule that was edited in the latest model (a typed value that was pending is dropped if its rule changed or was removed meanwhile) and keeps all other rules. Removing rows down to one puts `join` back to `and`. The builder leaves rules it cannot show as they are, so editing in one never drops the other's rules; a builder rule such as `status is not Backlog` is not touched by the faceted filter. The toolbar's Reset and the builder's Clear all both clear every rule.
- Rules the builder cannot show (a column without `meta`, an operator its kind does not have, a value of the wrong shape, for example from a hand-edited URL) are kept as they are and not listed.

## Example

```tsx
"use client";

import { DataTable } from "./base/data-table";
import { DataTableToolbar } from "./base/data-table-toolbar";
import { DataTableAdvancedFilter } from "./base/data-table-advanced-filter";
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
        <DataTableToolbar table={table} filters={filters} searchColumn="title">
          {/* Optional: a rule builder with several rules per column, operators and or. */}
          <DataTableAdvancedFilter table={table} filters={filters} />
        </DataTableToolbar>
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
