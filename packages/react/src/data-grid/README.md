# data-grid

Read-only React Data Grid (slice 2 of the Data Grid): a virtualized grid that follows the WAI-ARIA grid pattern (spec §13). No editing, clipboard or context menu yet. Navigation and selection come from `@tablewright/core` (`resolveKey`, `reduceNavigation`, `navStateAt`, `normalizeRange`, `isCellInRange`); this folder only wires them to React.

## Shared, not per-base

`data-grid.tsx` uses no shadcn component, only `cn` from `@repo/ui-base/lib/utils`, so there is one copy for all three bases (AGENTS.md: a UI file stays shared when every component it uses has the same API in all bases). Add a per-base copy only when a later slice (context menu, cell editors with a select or popover) needs shadcn components. The playground has one route per base, all rendering the same file.

## Public API

- `useDataGrid({ data, columns, getRowId?, rowHeight? })` returns the grid instance you pass to `DataGrid` (`use-data-grid.ts`). It builds a TanStack table (core row model plus column sizing; no URL state, sorting or paging), a row and a column virtualizer (`@tanstack/react-virtual`), the core `NavState` and the key handler.
  - `columns` are flat (no column groups). `size` is the width in px (TanStack default 150). `rowHeight` is fixed, default 36.
  - Keep `data` and `columns` stable (module scope or `useMemo`), as for any TanStack table.
  - Keys: Arrows, Shift+Arrows, Home/End, Ctrl/Meta+Home/End, PageUp/PageDown (a page is the body rows the viewport shows), Ctrl/Meta+A. Enter and F2 are left alone until editing lands.
- `DataGrid({ grid, label?, className? })` renders the grid (`data-grid.tsx`). `label` is the accessible name (default "Data grid"). The grid scrolls inside its own box, so give it a height in `className` (default `h-[32rem]`).
- `DataGridColumnDef<TData>`: the column type.

## Markup and state

`role="grid"` (with `aria-rowcount`, which counts the header row, `aria-colcount` and `aria-multiselectable`; `dir="ltr"`) holds a sticky header `role="row"` of `role="columnheader"`s and a body of `role="row"`s (`aria-rowindex`, header = 1) with `role="gridcell"`s (`aria-colindex`, `aria-readonly="true"`). `aria-selected` is on the cells in the range.

State is in data attributes, styled with Tailwind `data-[...]:` classes on shadcn variables (`bg-muted`, `ring-ring`, `border-border`):

| Attribute | Where |
|---|---|
| `data-active` | the active cell (the only tab stop, `tabIndex=0`; every other cell is `-1`) |
| `data-selected` | cells in the range |
| `data-range-edge="top left"` | selected cells on the border of a range of more than one cell (`top`, `bottom`, `left`, `right`) |

The grid is left-to-right only in v0.1 (`dir="ltr"` on the root); RTL is not supported.

With no columns it renders a `role="group"` named by `label` that says "No columns". With columns but no rows it renders the header only (no empty body rowgroup) and a "No rows" message beside the grid, outside its rows; there is no cell to tab into.

Click makes a cell active; Shift+click extends the range from the active cell. Shift+arrows move only the end of the range, so the active cell (and focus) stays on the anchor. Select All changes the range only: it does not scroll or move focus. Select All, Shift+arrows and Shift+click keep the stored active cell, so a clamped one still comes back when the data grows. A focus move to outside the grid (even from a click handler during a cell click) cancels the pending reveal, so the grid does not pull focus back. The grid ignores Alt chords, events a child already `preventDefault`ed, and keys or clicks that come from a widget inside a cell: a native control (`input`, `textarea`, `select`, `button`, `summary`, `a[href]`, `[contenteditable]`), anything with a `tabindex`, or an ARIA widget role (`button`, `link`, `slider`, `spinbutton`, `combobox`, `textbox`, `searchbox`, `checkbox`, `radio`, `switch`, `menuitem`, `option`). The cell itself does not count. Events from a portal a cell renders (a popover) bubble through React but are outside the grid in the DOM: the grid ignores them too.

**Tab order:** the cell is the grid's one tab stop. A cell renderer that renders a focusable control (button, input, link, `summary`, a custom widget) must give it `tabIndex={-1}`, or Tab walks through every control in every rendered cell. The grid does not enforce this.

## Focus with virtualization

Only a window of rows and columns is in the DOM (100k × 50 stays about 20 rows × 8 columns). The active row and column are always added to that window (`rangeExtractor`), even when scrolled far away, so the tab stop always exists, Tab can always enter the grid, and moving to a far cell (End, Ctrl+End) finds its target already rendered. After a key press or click the hook scrolls the moved end of the range into view (`scrollToIndex`, with the sticky header's height as scroll padding) and focuses the active cell with `preventScroll`. Focus only moves after the user acted inside the grid, never on mount. The active cell and the range are plain row and column indexes, like a spreadsheet's: when `data` or `columns` change, they are only clamped to the new size (computed while rendering, nothing is stored or synced in an effect). A range changes only if an endpoint is out of bounds: with 10 rows and a range over rows 8–9 (0-based), removing two rows moves both endpoints to row 7. The clamp is not stored, so if the data grows back, the cell returns to its old index. Removing a row above the active cell keeps the position, which now shows the next record; the grid does not follow a record by id. Changing a column's `size` re-measures the columns.

While the grid owns focus, DOM focus is on the active cell: after every commit, if the grid owns focus and `document.activeElement` is the body, a removed node or another cell, the hook focuses the active cell (`preventScroll`). A widget inside a cell keeps its own focus. The grid owns focus from the moment focus enters it. Focus moving to another element releases it at once. A focus loss with no new target counts as a blur to the page, unless the focused node was removed by the update: then the grid takes focus back. There are no timers. Known edge: a blur and a row removal in the same batch (a blur the grid cannot tell from a removal) may pull focus back into the grid.

Changing `columns` (a new accessor for the same column id) rebuilds the row model, because TanStack caches cell values per row: `useDataGrid` hands the table a copy of `data` whenever `data` or `columns` change identity. Keep `columns` stable, or every render rebuilds the rows.

Cells are memoized on primitive props, so a selection change re-renders only the cells whose active, selected or range-edge state changed. A cell is built (`constructCell`) only when it is rendered, not for every column of every visible row.

## Example

```tsx
"use client";

import { DataGrid } from "@tablewright/react/data-grid/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@tablewright/react/data-grid/use-data-grid";

interface Row { id: number; name: string }
const columns: DataGridColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", size: 200 },
];

export function People({ rows }: { rows: Row[] }) {
  const grid = useDataGrid({ data: rows, columns, getRowId: (row) => String(row.id) });
  return <DataGrid grid={grid} label="People" className="h-96" />;
}
```
