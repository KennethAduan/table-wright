import {
  columnSizingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ReactTable,
  type RowData,
} from "@tanstack/react-table";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";
import {
  clampAddress,
  navStateAt,
  reduceNavigation,
  resolveKey,
  type CellAddress,
  type GridBounds,
  type NavState,
} from "@tablewright/core";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

// Core row model plus column sizing: the grid has no sorting, filtering or paging of its own.
const features = tableFeatures({ columnSizingFeature });

export type DataGridFeatures = typeof features;
export type DataGridColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  DataGridFeatures,
  TData,
  TValue
>;

export interface UseDataGridOptions<TData extends RowData> {
  data: TData[];
  /** Flat columns (no column groups). A column's `size` is its width in px (default 150). */
  columns: DataGridColumnDef<TData>[];
  getRowId?: (row: TData, index: number) => string;
  /** Row height in px, fixed. Default 36. */
  rowHeight?: number;
}

/** `nav` with every address moved inside `bounds`: the data can shrink under the active cell. */
function fit(nav: NavState, bounds: GridBounds): NavState {
  return {
    active: clampAddress(nav.active, bounds),
    range: { anchor: clampAddress(nav.range.anchor, bounds), focus: clampAddress(nav.range.focus, bounds) },
  };
}

// Anything a user can focus or operate inside a cell: native controls, `tabindex`, and ARIA widgets.
const WIDGET_ROLES = "button link slider spinbutton combobox textbox searchbox checkbox radio switch menuitem option";
const INTERACTIVE = [
  "input,textarea,select,button,summary,a[href],[tabindex],[contenteditable]:not([contenteditable=false])",
  ...WIDGET_ROLES.split(" ").map((role) => `[role=${role}]`),
].join();

/**
 * Keys and clicks the grid leaves alone: Alt chords, events a child already handled, events from a
 * widget inside a cell, and events from a portal (they bubble through the React tree, not the DOM one).
 */
function isForeignEvent(e: { altKey: boolean; defaultPrevented: boolean; target: EventTarget; currentTarget: EventTarget }) {
  if (e.altKey || e.defaultPrevented) return true;
  if (!(e.target instanceof Element)) return false;
  if (e.currentTarget instanceof Node && !e.currentTarget.contains(e.target)) return true;
  // The cell itself has a `tabindex`: only a widget below it counts.
  const cell = e.target.closest("[role=gridcell]");
  const widget = e.target.closest(INTERACTIVE);
  return cell !== null && widget !== null && widget !== cell && cell.contains(widget);
}

/** Everything `DataGrid` renders. Treat it as opaque: pass it to `<DataGrid grid={...} />`. */
export function useDataGrid<TData extends RowData>({
  data,
  columns,
  getRowId,
  rowHeight = 36,
}: UseDataGridOptions<TData>) {
  // The core row model is keyed by `data` and caches cell values per row: a new copy per `columns`
  // makes it rebuild its rows, so a changed accessor shows new values.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `columns` only invalidates the copy
  const rowData = useMemo(() => data.slice(), [data, columns]);
  const table: ReactTable<DataGridFeatures, TData> = useTable({ features, columns, data: rowData, getRowId });
  const rows = table.getRowModel().rows;
  const leafColumns = table.getAllLeafColumns();
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const rowCount = rows.length;
  const colCount = leafColumns.length;
  const bounds = useMemo(() => ({ rows: rowCount, cols: colCount }), [rowCount, colCount]);

  const [rawNav, setNav] = useState<NavState>(() => navStateAt({ row: 0, col: 0 }));
  const nav = useMemo(() => fit(rawNav, bounds), [rawNav, bounds]);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Set by a navigation key or a click: the next commit scrolls the moved end of the range into view
  // and focuses the active cell. Select All sets nothing: it changes the range only.
  const reveal = useRef(false);
  // True while DOM focus is in the grid, so a commit that removes or moves the focused cell can put it back.
  const owned = useRef(false);
  // A focus loss with no new target: the user blurred to the page, or React removed the focused node.
  // Settled after the next commit (or a microtask): a node that is still in the page was blurred.
  const blurred = useRef<EventTarget | null>(null);

  // The active cell is always rendered, even scrolled far out of the window: it keeps the roving
  // tab stop and a node to focus, and Tab can always enter the grid.
  const keepActive = (index: number) => (range: Range) => {
    const indexes = defaultRangeExtractor(range);
    if (index >= 0 && index < range.count && !indexes.includes(index)) {
      indexes.push(index);
      indexes.sort((a, b) => a - b);
    }
    return indexes;
  };

  // eslint-disable-next-line react-hooks/incompatible-library -- React Compiler skips this hook, which is fine: the grid reads the virtualizer on every render
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: useCallback(() => rowHeight, [rowHeight]),
    // The sticky header row sits above the body: offset the rows and keep scrolled-to rows clear of it.
    scrollMargin: rowHeight,
    scrollPaddingStart: rowHeight,
    overscan: 5,
    rangeExtractor: keepActive(nav.active.row),
  });
  const colVirtualizer = useVirtualizer({
    horizontal: true,
    count: leafColumns.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => leafColumns[i]?.getSize() ?? 150,
    overscan: 2,
    rangeExtractor: keepActive(nav.active.col),
  });

  // The virtualizer caches sizes by index: drop them when a column's width changes.
  const widths = leafColumns.map((c) => c.getSize()).join();
  useLayoutEffect(() => colVirtualizer.measure(), [widths, colVirtualizer]);

  // After every commit: reveal the moved end of the range, and keep DOM focus on the active cell while
  // the grid owns focus (it can be on the body after a removal, or on another cell after rows moved).
  // Both cells are already rendered, see `keepActive`, so this does not wait for the scroll.
  useLayoutEffect(() => {
    settleBlur();
    if (!reveal.current && !owned.current) return;
    if (reveal.current) {
      rowVirtualizer.scrollToIndex(nav.range.focus.row);
      colVirtualizer.scrollToIndex(nav.range.focus.col);
    }
    const target = scrollRef.current?.querySelector<HTMLElement>(
      `[role=row][aria-rowindex="${nav.active.row + 2}"] > [role=gridcell][aria-colindex="${nav.active.col + 1}"]`,
    );
    const active = document.activeElement;
    // A widget inside a cell keeps its focus: only the body, a gone node or another cell is stray.
    const stray =
      !active?.isConnected || active === document.body || (active !== target && active.getAttribute("role") === "gridcell");
    if (reveal.current || (owned.current && stray)) {
      target?.focus({ preventScroll: true });
      if (!target) owned.current = false;
    }
    reveal.current = false;
  });

  function settleBlur() {
    const target = blurred.current;
    blurred.current = null;
    if (target instanceof Node && target.isConnected) owned.current = false;
  }
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.target)) return; // a portal
    owned.current = true;
    blurred.current = null;
  };
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.target) || e.currentTarget.contains(e.relatedTarget)) return;
    // Focus went to another element outside the grid: drop a pending reveal too, so it is not pulled back.
    if (e.relatedTarget) {
      owned.current = false;
      reveal.current = false;
    }
    // No new target: wait for the next commit to tell a removed node (keep ownership) from a blur.
    else if (e.target.isConnected) {
      blurred.current = e.target;
      queueMicrotask(settleBlur);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isForeignEvent(e)) return;
    const action = resolveKey(e.nativeEvent, "navigate");
    // Editing is not wired yet: leave Enter and F2 alone.
    if (!action || action === "startEdit" || bounds.rows < 1 || bounds.cols < 1) return;
    e.preventDefault();
    if (action !== "selectAll") reveal.current = true;
    // A page is the rows the viewport shows below the header.
    const pageSize = Math.max(1, Math.floor((rowVirtualizer.scrollRect?.height ?? 0) / rowHeight) - 1);
    // Range-only actions keep the stored active cell, so it comes back if the data grows again.
    const rangeOnly = action === "selectAll" || action.startsWith("extend");
    setNav((prev) => {
      const next = reduceNavigation(fit(prev, bounds), action, bounds, pageSize);
      return rangeOnly ? { ...next, active: prev.active } : next;
    });
  };

  /** Click makes the cell active; Shift+click extends the range from the active cell. */
  const select = useCallback(
    (cell: CellAddress, e: MouseEvent) => {
      if (isForeignEvent(e)) return;
      reveal.current = true;
      setNav((prev) => {
        const { active } = fit(prev, bounds);
        return e.shiftKey ? { active: prev.active, range: { anchor: active, focus: cell } } : navStateAt(cell);
      });
    },
    [bounds],
  );

  return {
    table,
    rows,
    headers,
    nav,
    rowHeight,
    scrollRef,
    rowVirtualizer,
    colVirtualizer,
    onKeyDown,
    onFocus,
    onBlur,
    select,
  };
}

export type DataGridInstance<TData extends RowData> = ReturnType<typeof useDataGrid<TData>>;
