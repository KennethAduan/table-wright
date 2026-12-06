# data-grid

React Data Grid (slices 2 to 4): a virtualized grid that follows the WAI-ARIA grid pattern (spec §13), with inline cell editing, copy, paste, clear and a context menu. Navigation, selection, the edit state and the clipboard format come from `@tablewright/core` (`resolveKey`, `commitMove`, `reduceNavigation`, `navStateAt`, `reduceEdit`, `normalizeRange`, `isCellInRange`, `toTSV`, `fromTSV`, `placePaste`); this folder only wires them to React.

## Primitive bases

| Files | Where | Why |
|---|---|---|
| `use-data-grid.ts`, `edit-value.ts`, `data-grid-view.tsx` | shared, `data-grid/` | No shadcn component except `cn`. One copy, so focus, keys and markup cannot drift. `data-grid-view.tsx` is the grid markup and the cell; it takes the editor as a prop. |
| `data-grid.tsx`, `data-grid-cell-editors.tsx`, `data-grid-context-menu.tsx` | one copy each in `base/`, `radix/`, `aria/` | The editors use shadcn `Input` and `Select`, whose APIs differ: Base UI `items` + `onValueChange`, Radix `onValueChange`, React Aria `value` + `onChange` with `id`s on the items. The menu uses shadcn `ContextMenu`: Base UI and Radix have a trigger that wraps the grid (items: `onClick` / `onSelect`); React Aria's trigger needs a pressable, so its menu is anchored to an invisible button and placed at the pointer with the popover's `getTargetRect`, which shadcn's `ContextMenu` does not expose, so the popover is `react-aria-components`' own `Popover` and `Menu` and only the items are shadcn's (viewport coordinates, so a transformed ancestor such as a dialog cannot shift it; items: `onAction`). `data-grid.tsx` is a small wrapper that gives `DataGridView` its base's `CellEditor` and `DataGridContextMenu`. |

Every copy has the same file names, exported names and props, and imports only its own `@repo/ui-<base>/components/<name>`. The Vitest suite runs against all three. Import by base: `@tablewright/react/data-grid/base/data-grid`, `.../radix/data-grid`, `.../aria/data-grid`; `use-data-grid` stays at `@tablewright/react/data-grid/use-data-grid`. The date editor is a native `<input type="date">` (the shadcn `Input`), so it needs no popover; only the select has a portal.

## Distribution

The registry ships two items per base: `use-data-grid` (`use-data-grid.ts`, `edit-value.ts`) and `data-grid` (`data-grid-view.tsx` and the base's three files). `data-grid-view.tsx` imports `@repo/ui-base/lib/utils` (`cn`); the build rewrites it for every base. Install with `tablewright add data-grid`.

## Public API

- `useDataGrid({ data, columns, getRowId?, rowHeight?, onCellsEdit?, onRowInsert?, onRowsDelete? })` returns the grid instance you pass to `DataGrid` (`use-data-grid.ts`). It builds a TanStack table (core row model plus column sizing; no URL state, sorting or paging), a row and a column virtualizer (`@tanstack/react-virtual`), the core `NavState` and the key handler.
  - `columns` are flat (no column groups). `size` is the width in px (TanStack default 150). `rowHeight` is fixed, default 36.
  - Keep `data` and `columns` stable (module scope or `useMemo`), as for any TanStack table. Pass `getRowId` when rows can move or be removed (see Cell editing): without it a row's id is its index. `getRowId` must return unique, stable ids when records can move (an id that repeats or changes with the position defeats the stale-edit check and the by-id write below), and the function must be stable too (module scope or `useCallback`): a new `getRowId` rebuilds every row.
  - Keys: Arrows, Shift+Arrows, Home/End, Ctrl/Meta+Home/End, PageUp/PageDown (a page is the body rows the viewport shows), Ctrl/Meta+A. Enter and F2 start editing (see Cell editing). Ctrl/Meta+C, Ctrl/Meta+V and Delete: see Clipboard. Shift+F10 and the Menu key open the context menu.
- `DataGrid({ grid, label?, className? })` renders the grid (`<base>/data-grid.tsx`). `label` is the accessible name (default "Data grid"). The grid scrolls inside its own box, so give it a height in `className` (default `h-[32rem]`).
- `DataGridColumnDef<TData>`: the column type. `DataGridColumnMeta`: its `meta` (`Partial<ColumnMeta> & { editor? }`, the Data Table's `ColumnMeta` from core, so one `meta` object can serve both). `CellEditor`: `"text" | "number" | "select" | "date" | "checkbox"`. `CellEdit<TData>`: `{ rowIndex, rowId, columnId, row, value }`. `RowRef<TData>`: `{ rowIndex, rowId, row }`.

## Cell editing

A column is editable when its `meta` has an `editor`: `meta: { editor: "select", options: [{ label, value }] }` (`options` is core's `ColumnOption`; `label` names the editor for screen readers, default the column id). The grid keeps no copy of the data: a commit calls `onCellsEdit([{ rowIndex, rowId, columnId, row, value }])` (an array of one; a paste or a clear sends all its writes in one call, so you do one immutable update) and you write each `value` into your rows. Find the record by `rowId` (its `getRowId`), not by `rowIndex`: the index is only the row's position at that moment, and an update by index can land on another record if the rows move first. It is not called when nothing changed: the draft parses to the value already there (`1.0` on the number `1`), nothing was typed (an untouched Enter), or a checkbox is cleared while already unchecked. A number compares as a number, so typing `0` over `-0` writes `0` (the number editor shows `-0` as `-0`).

| Editor | Draft | `value` committed |
|---|---|---|
| `text` | string | the string (`""` allowed) |
| `number` | string in a text input (`inputMode="decimal"`) | `number`, `null` when empty. Text that is not a finite number is invalid: it stays in the editor (`aria-invalid`) |
| `date` | `yyyy-mm-dd` in a date input; the cell value may be a `Date` (local day) or an ISO string | the ISO date string `"yyyy-mm-dd"`, `null` when empty |
| `select` | the option `value`, kept verbatim (`""` is no selection, so no option can have the value `""`) | the option `value` (string), `null` for no selection |
| `checkbox` | none: no editor opens | `boolean`: the opposite of the current value. The cell always renders a lucide icon (`SquareCheck` / `Square`, `aria-hidden`) plus visually hidden text "Checked" / "Not checked" (a `gridcell` has no checked state of its own); the column's `cell` renderer is not used |

The edit belongs to the row and column it started on (their TanStack ids), not to the position: when `data` or `columns` change so that the editing position holds another row or column (a reorder, a removal, a column swap), the editor closes at once and nothing is written. The edit is closed before `onCellsEdit` runs, so a focus move inside that callback cannot write twice or have the grid pull focus back. The same check runs when focus leaves in the commit that moves the data (for example a button with `autoFocus` mounts in the same update that reorders the rows): the blur handler reads the rows and columns of that commit, finds the ids no longer match and drops the edit.

Start: Enter, F2 or a double click (current value, caret at the end); a printable character on a `text` or `number` cell (the character replaces the value); Delete or Backspace (an empty draft, on any editor; a checkbox commits `false`). Space, Enter, F2 or a double click on a `checkbox` cell toggles and commits at once. Typing on a `select`, `date` or `checkbox` cell does nothing. Keys while an IME composes (`isComposing`, `key` "Process", `keyCode` 229) never start an edit. A cell renderer's own widgets are still left alone (see below).

While editing (`data-editing="true"` on the cell, one at a time), the editor gets every key except: Enter commits and moves down (Shift+Enter up), Tab commits and moves to the next cell (Shift+Tab the previous, wrapping rows), Escape cancels. Arrows, Home and End move the caret. Keys during IME composition are never ours (`resolveKey` returns `null`), so Enter confirms the IME candidate. An invalid number refuses Enter and Tab and stays open. Clicking another cell commits (an invalid draft is dropped); clicking the editing cell's padding does nothing. Focus moving to another cell or to a widget in another cell (a button) also commits, and from then on its keys (Enter on that button) are its own: the edit keys are only handled for events from the editing cell. Focus leaving the grid for another element or a click on the page commits (an invalid draft is dropped); switching to another window keeps the edit open (`document.hasFocus()`). A `select` opens its list at once; choosing an option commits (no move); Tab (Shift+Tab) commits and moves to the next (previous) cell, like the other editors: the highlighted option when one has focus, else (focus on the list itself, or the option is disabled) the current draft (the grid handles it in the capture phase of the cell's editor wrapper, so it is the same in every base; an IME key, Alt, Ctrl and Meta are left to the list); closing the list without a choice (Escape, a click outside) cancels, so a select does not commit on blur.

**Focus:** the editor is `autoFocus`ed, so DOM focus moves from the cell to the editor input; the grid still owns focus (the editor is inside the grid, and the layout effect leaves a widget alone). The edit ends in one handler that sets `reveal`, so the layout effect puts DOM focus back on the active cell after the editor unmounts. That also covers the select, whose popup is a portal: focus left the grid when it opened, and the commit or cancel brings it back. A commit caused by focus leaving does not set `reveal`, so it never takes focus back. Every write, a select's too, runs at once, so it is never lost when the grid unmounts in the same update. A select's popup is still mounted then, and Radix and React Aria trap focus in it: an `onCellsEdit` that moves focus after a select commit can have that move undone by the popup. React Aria's popup keeps the rest of the page `inert` until its own effect cleans up, so the focus call in the layout effect can fail there: a passive effect retries it once, only if focus is still stray (the body, or another cell). When a stale select is cancelled (data moved under it), the grid puts focus back on the active cell once, unless focus already went outside the grid; it never takes it back later. React Aria then restores focus to the cell its trigger was in, a frame later, so with React Aria focus can stay on that cell until the next key. Tab in an open select list does nothing when an ancestor already called `preventDefault` on it. Edit state is in `useDataGrid` (a `useState` mirrored in a ref, so handlers read the latest state), the callbacks are stable, and only the editing cell re-renders while you type.

## Clipboard, clear and the context menu

All of it writes through `onCellsEdit` (one call per action, never an empty array, nothing for values that did not change) and goes through the column's editor, so read-only columns are never written.

- **Copy** (Ctrl/Meta+C, the native `copy` event, so no permission prompt): the range as TSV (`toTSV`) on `text/plain`. A cell copies what its editor shows (`toDraft`); a select copies its option `label` only when pasting that label gives the same option back, else its `value` (a label can equal another option's value, or repeat: the value wins on paste, then the first option with that label); a date is `yyyy-mm-dd` with a four-digit year; a checkbox is `TRUE` / `FALSE`; a read-only cell is its value. A column whose cells show something else (a currency, a date format) sets `meta.toText: (value, row) => string`, which Copy uses instead. The grid cannot read the rendered cell: virtualized cells are not in the DOM. Copy and paste act only when the event comes from a data cell of this grid (its nearest `role="grid"` is this one): an input in a custom header, a widget in a cell, a grid nested in a cell and a portal keep the browser's own copy and paste. Not while editing: the input owns copy.
- **Paste** (Ctrl/Meta+V, the native `paste` event): `fromTSV`, then `placePaste` at the range's top-left, cut off at the grid's edge. One pasted value fills the whole range. Text goes through the editor's parser: `number` takes a finite number or empty (`null`); `date` takes `yyyy-mm-dd` (a real day) or empty; `select` takes an option `value` or `label`, or empty (`null`); `checkbox` takes TRUE/FALSE/1/0/yes/no in any case, or empty (`false`); `text` takes anything. Invalid text and read-only columns are skipped, the rest is written. Afterwards the pasted range is selected (with a single value, the selection stays). Not while editing, and an empty clipboard does nothing. A date that is not a real day (`2026-13-01`, `2026-02-30`, year `0000`) is skipped like any invalid text.
- **Clear** (Delete or Backspace on a range of more than one cell): the empty value of every editable cell, in one call. On one cell Delete still opens its editor, emptied.
- **Context menu** (right click, or Shift+F10 / the Menu key on the active cell): Copy, Paste, Clear, then (only when you pass the callback) Insert row above / below (`onRowInsert(index)`: the active row, or the active row + 1) and Delete row(s) (`onRowsDelete(rows)`: the rows of the selection, by `rowId`). A right click on a cell outside the range selects that cell first; one inside keeps the range. Only a cell of this grid counts, not one of a grid nested in a cell. Clear is disabled when no column of the range is editable. Paste reads the clipboard with `navigator.clipboard.readText()` (it can ask for permission); it is disabled when that API is missing or `onCellsEdit` is not set, and when a read was refused it stays disabled until the menu opens again. The read can be slow, so the target is fixed when Paste is chosen: the range, and the rows and columns as they were then. When the text arrives, every cell the paste would write must still hold the same record (row id) and column (column id) and the grid must still be mounted; if any destination moved, the whole paste is dropped (never half of a block on the wrong data). An update that leaves those ids in place (another row edited) does not stop it. If the user moved the selection meanwhile, the paste still lands on the cell they chose it for and the selection stays where they put it. A long press on a touch screen (Base UI, Radix; Radix forgets a pending press when a `contextmenu` event arrives, so Shift+F10 after a touch on the header still opens) selects the pressed cell the same way a right click does, and opens nothing on the header, an editor or a widget; React Aria's menu opens from the `contextmenu` event only (Android sends one on a long press). The grid owns no data: it calls your callbacks, you insert and delete. With no rows there is no cell to open the menu on, so add rows from outside the grid.
- A right click on the header, in an editor or on a widget in a cell keeps the browser's own menu: the grid stops the event before the menu's trigger.

**Menu focus:** Shift+F10 / the Menu key dispatch a `contextmenu` event from the active cell (the triggers of all three bases listen for that event), so the keyboard and the mouse take one path. The open menu takes focus (it is modal: the rest of the page is hidden from assistive tech). On close, whether by Escape or after an action, focus goes back to the active cell: Radix `onCloseAutoFocus` and Base UI `finalFocus` are set to it, React Aria's popover gets a `restoreFocus` that returns the active cell (by default it would return to whatever had focus before the menu, even outside the grid). shadcn's aria `ContextMenu` exposes neither `restoreFocus` nor `getTargetRect`, so `aria/data-grid-context-menu.tsx` uses `react-aria-components`' `Popover` and `Menu` with shadcn's classes, and shadcn's menu items; the grid then type-checks against the stock component (the CLI e2e serves it from `packages/cli/src/e2e/stock/`, as `.txt` so tsc skips it) and `onOpenChange(false)` focuses the active cell too. The React Aria menu sizes to its content (`w-auto`; its popover is otherwise as wide as the zero-size anchor), every item has a `textValue` so typeahead works, and the anchor button (out of flow, `position: fixed`, no coordinates of its own) sits in an `aria-hidden` `inert` span (React Aria's `Button` drops `aria-hidden`). A paste from the menu selects the pasted range, whose top-left is the active cell. Shortcut hints show `Ctrl+` or `⌘` by platform.

## Markup and state



`role="grid"` (with `aria-rowcount`, which counts the header row, `aria-colcount` and `aria-multiselectable`; `dir="ltr"`) holds a sticky header `role="row"` of `role="columnheader"`s and a body of `role="row"`s (`aria-rowindex`, header = 1) with `role="gridcell"`s (`aria-colindex`; `aria-readonly="true"` on cells without an `editor`). `aria-selected` is on the cells in the range.

State is in data attributes, styled with Tailwind `data-[...]:` classes on shadcn variables (`bg-muted`, `ring-ring`, `border-border`):

| Attribute | Where |
|---|---|
| `data-active` | the active cell (the only tab stop, `tabIndex=0`; every other cell is `-1`) |
| `data-selected` | cells in the range |
| `data-editing="true"` | the cell being edited |
| `data-range-edge="top left"` | selected cells on the border of a range of more than one cell (`top`, `bottom`, `left`, `right`) |

The grid is left-to-right only in v0.1 (`dir="ltr"` on the root); RTL is not supported.

With no columns it renders a `role="group"` named by `label` that says "No columns". With columns but no rows it renders the header only (no empty body rowgroup) and a "No rows" message beside the grid, outside its rows; there is no cell to tab into.

Click makes a cell active; Shift+click extends the range from the active cell. Shift+arrows move only the end of the range, so the active cell (and focus) stays on the anchor. Select All changes the range only: it does not scroll or move focus. Select All, Shift+arrows and Shift+click keep the stored active cell, so a clamped one still comes back when the data grows. A focus move to outside the grid (even from a click handler during a cell click) cancels the pending reveal, so the grid does not pull focus back. The grid ignores Alt chords, events a child already `preventDefault`ed, and keys or clicks that come from a widget inside a cell: a native control (`input`, `textarea`, `select`, `button`, `summary`, `a[href]`, `[contenteditable]`), anything with a `tabindex`, or an ARIA widget role (`button`, `link`, `slider`, `spinbutton`, `combobox`, `textbox`, `searchbox`, `checkbox`, `radio`, `switch`, `menuitem`, `option`). The cell itself does not count. Events from a portal a cell renders (a popover) bubble through React but are outside the grid in the DOM: the grid ignores them too.

**Tab order:** the cell is the grid's one tab stop. A cell renderer that renders a focusable control (button, input, link, `summary`, a custom widget) must give it `tabIndex={-1}`, or Tab walks through every control in every rendered cell. The grid does not enforce this.

## Focus with virtualization

Only a window of rows and columns is in the DOM (100k × 50 stays about 20 rows × 8 columns). The active row and column are always added to that window (`rangeExtractor`), even when scrolled far away, so the tab stop always exists, Tab can always enter the grid, and moving to a far cell (End, Ctrl+End) finds its target already rendered. After a key press or click the hook scrolls the moved end of the range into view (`scrollToIndex`, with the sticky header's height as scroll padding) and focuses the active cell with `preventScroll`. Focus only moves after the user acted inside the grid, never on mount. The active cell and the range are plain row and column indexes, like a spreadsheet's: when `data` or `columns` change, they are only clamped to the new size (computed while rendering, nothing is stored or synced in an effect). A range changes only if an endpoint is out of bounds: with 10 rows and a range over rows 8–9 (0-based), removing two rows moves both endpoints to row 7. The clamp is not stored, so if the data grows back, the cell returns to its old index. Removing a row above the active cell keeps the position, which now shows the next record; the grid does not follow a record by id. Changing a column's `size` re-measures the columns.

While the grid owns focus, DOM focus is on the active cell: after every commit, if the grid owns focus and `document.activeElement` is the body, a removed node or another cell, the hook focuses the active cell (`preventScroll`). A widget inside a cell keeps its own focus. The grid owns focus from the moment focus enters it. Focus moving to another element releases it at once. A focus loss with no new target counts as a blur to the page, unless the focused node was removed by the update: then the grid takes focus back. There are no timers. Known edge: a blur and a row removal in the same batch (a blur the grid cannot tell from a removal) may pull focus back into the grid.

Changing `columns` (a new accessor for the same column id) rebuilds every `Row` (see the next paragraphs), because TanStack caches cell values per row. Keep `columns` stable, or every render rebuilds the rows.

Rows: `useDataGrid` registers its own core row model (`reuseRows`). TanStack's builds every `Row` again whenever `data` changes, which is 100k `constructRow` calls for one edit; this one keeps the `Row` of every record that is the same object at the same index, so an immutable update of one record builds one `Row` (the commit takes about 2-5 ms instead of 10-28 ms in jsdom, 100k rows; the test counts `getRowId` calls). A new `columns` array or a new `getRowId` function drops every kept `Row`, because a `Row` caches its cell values and its id (switching `getRowId` must not leave rows with the old ids). `data` records must be updated immutably (a record mutated in place keeps its old cached values). The same holds for a paste: 1,000 changed rows of 100k build 1,000 `Row`s (the test counts `getRowId` calls and `onCellsEdit` calls, not time).

Cells are memoized on primitive props, so a selection change re-renders only the cells whose active, selected or range-edge state changed. A cell is built (`constructCell`) only when it is rendered, not for every column of every visible row.

## Example

```tsx
"use client";

import { useState } from "react";
import { DataGrid } from "@tablewright/react/data-grid/base/data-grid";
import { useDataGrid, type DataGridColumnDef } from "@tablewright/react/data-grid/use-data-grid";

interface Row { id: number; name: string }
// Module scope (or `useCallback`): a new `getRowId` rebuilds every row.
const getRowId = (row: Row) => String(row.id);
const columns: DataGridColumnDef<Row>[] = [
  { accessorKey: "id", header: "ID", size: 80 },
  { accessorKey: "name", header: "Name", size: 200, meta: { editor: "text" } },
];

export function People({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const grid = useDataGrid({
    data: rows,
    columns,
    getRowId,
    // One call per edit, paste or clear. By `rowId`, not `rowIndex`: the rows can move before the edit lands.
    onCellsEdit: (edits) =>
      setRows((prev) =>
        prev.map((r) => {
          const mine = edits.filter((e) => e.rowId === String(r.id));
          return mine.length ? { ...r, ...Object.fromEntries(mine.map((e) => [e.columnId, e.value])) } : r;
        }),
      ),
    onRowInsert: (index) => setRows((prev) => [...prev.slice(0, index), { id: Date.now(), name: "" }, ...prev.slice(index)]),
    onRowsDelete: (gone) => setRows((prev) => prev.filter((r) => !gone.some((g) => g.rowId === String(r.id)))),
  });
  return <DataGrid grid={grid} label="People" className="h-96" />;
}
```
