import {
  columnSizingFeature,
  constructRow,
  makeObjectMap,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ReactTable,
  type Row,
  type RowData,
  type RowModel,
  type Table,
  type TableFeatures,
} from "@tanstack/react-table";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";
import {
  IDLE,
  clampAddress,
  commitMove,
  fromTSV,
  isCellInRange,
  navStateAt,
  normalizeRange,
  placePaste,
  reduceEdit,
  reduceNavigation,
  resolveKey,
  toTSV,
  type CellAddress,
  type ColumnMeta,
  type EditAction,
  type EditState,
  type GridBounds,
  type GridKeyAction,
  type NavState,
} from "@tablewright/core";
import { isImeKey, isSameValue, parseDraft, parseText, startKey, toDraft, toText } from "./edit-value";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

/** How a column edits its cells. A `checkbox` cell toggles in place; the others open an editor in the cell. */
export type CellEditor = "text" | "number" | "select" | "date" | "checkbox";

/**
 * Column `meta`. A column is editable when it has an `editor`; `select` reads `options`. The other
 * `ColumnMeta` fields are the Data Table's: the same `meta` object can serve both.
 */
export type DataGridColumnMeta = Partial<ColumnMeta> & {
  editor?: CellEditor;
  /**
   * The text Copy puts on the clipboard for this column, for a cell that shows something other than its raw value
   * (a currency, a date format). Without it a cell copies what its editor shows, and a select its option `label`.
   */
  toText?: (value: unknown, row: unknown) => string;
};

/**
 * The core row model, rebuilt per row instead of per table. TanStack's own one makes every Row again whenever
 * `data` changes: one edit in 100k rows is 100k `constructRow` calls. This keeps the Row of every record that
 * is the same object at the same index, so an immutable update of one record builds one Row. New `columns`
 * (a new accessor) or a new `getRowId` drop every Row, because a Row caches its cell values and its id.
 */
function reuseRows(table: Table<TableFeatures, RowData>) {
  let source: readonly RowData[] | undefined;
  let columns: unknown;
  let rowId: unknown;
  let model: RowModel<TableFeatures, RowData> | undefined;
  return () => {
    const { data, columns: nextColumns, getRowId } = table.options;
    const same = nextColumns === columns && getRowId === rowId;
    if (model && data === source && same) return model;
    const kept = same ? model?.rows : undefined;
    const rows = data.map((original, i): Row<TableFeatures, RowData> => {
      const row = kept?.[i];
      return row && row.original === original ? row : constructRow(table, table.getRowId(original, i), original, i, 0);
    });
    let byId: RowModel<TableFeatures, RowData>["rowsById"] | undefined;
    source = data;
    columns = nextColumns;
    rowId = getRowId;
    model = {
      rows,
      flatRows: rows,
      // Nothing in the grid reads it: built on first use.
      get rowsById() {
        if (!byId) {
          byId = makeObjectMap();
          for (const row of rows) byId![row.id] = row;
        }
        return byId!;
      },
    };
    return model;
  };
}

// Core row model plus column sizing: the grid has no sorting, filtering or paging of its own.
const features = tableFeatures({ columnMeta: {} as DataGridColumnMeta, columnSizingFeature, coreRowModel: reuseRows });

export type DataGridFeatures = typeof features;
export type DataGridColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  DataGridFeatures,
  TData,
  TValue
>;

/** One cell write. `rowId` is the record's `getRowId`: update your data by it, not by `rowIndex`. */
export interface CellEdit<TData extends RowData> {
  rowIndex: number;
  rowId: string;
  columnId: string;
  row: TData;
  /** text -> string, number -> number or `null`, date -> `"yyyy-mm-dd"` or `null`, select -> option `value` or `null`, checkbox -> boolean. */
  value: unknown;
}

/** A row of the selection, for `onRowsDelete`. */
export interface RowRef<TData extends RowData> {
  rowIndex: number;
  rowId: string;
  row: TData;
}

export interface UseDataGridOptions<TData extends RowData> {
  data: TData[];
  /** Flat columns (no column groups). A column's `size` is its width in px (default 150). */
  columns: DataGridColumnDef<TData>[];
  /**
   * A row's id. Without it the id is the index. It must return unique, stable ids when records can move, and the
   * function itself must be stable (module scope or `useCallback`): a new one rebuilds every row.
   */
  getRowId?: (row: TData, index: number) => string;
  /** Row height in px, fixed. Default 36. */
  rowHeight?: number;
  /**
   * Cells were written: one edit committed, or a whole paste or clear. You own the data: apply every edit in one
   * immutable update (the grid keeps no copy). Find the record by `rowId`, not by `rowIndex`: the index is only the
   * position at that moment. Called once per action, never with an empty array, and never for unchanged values.
   */
  onCellsEdit?: (edits: CellEdit<TData>[]) => void;
  /** The "Insert row" menu items: insert a record at `index` (above the active row, or below it: active + 1). Items show only when set. */
  onRowInsert?: (index: number) => void;
  /** The "Delete rows" menu item: delete the rows of the selection (by `rowId`). Shows only when set. */
  onRowsDelete?: (rows: RowRef<TData>[]) => void;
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
function isForeignEvent(e: { altKey?: boolean; defaultPrevented: boolean; target: EventTarget; currentTarget: EventTarget }) {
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
  onCellsEdit,
  onRowInsert,
  onRowsDelete,
}: UseDataGridOptions<TData>) {
  const table: ReactTable<DataGridFeatures, TData> = useTable({ features, columns, data, getRowId });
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

  // The edit state lives in the hook and in a ref: handlers read the latest state without a stale closure,
  // and the callbacks below stay stable, so memoized cells do not re-render for them.
  const [edit, setEditState] = useState<EditState>(IDLE);
  const editRef = useRef<EditState>(IDLE);
  // Where the edit started: the ids of its row and column (the edit belongs to them, not to the position),
  // the editor and the value it replaced, and whether a typed character replaced it.
  const editFrom = useRef<{ row: string; col: string; editor: CellEditor; value: unknown; seeded: boolean } | null>(null);
  const live = useRef({ rows, leafColumns, bounds, nav, onCellsEdit, onRowInsert, onRowsDelete });
  // False once the grid unmounts: a clipboard read that resolves later writes nothing.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  // The last menu Paste was refused (no permission): it stays disabled until the menu opens again.
  const [pasteBlocked, setPasteBlocked] = useState(false);
  // The commit could not focus the active cell (React Aria's popup keeps the page `inert` a little longer).
  const retryFocus = useRef(false);
  // A stale select was cancelled while its popup held focus: put focus back once, after the popup is gone,
  // unless focus went somewhere else meanwhile. "armed" in the commit that cancels (the popup can still be
  // mounted, holding focus), "on" from the next commit, cleared after that commit's passive effect.
  const restoreOnce = useRef<"off" | "armed" | "on">("off");
  const dispatch = useCallback((action: EditAction) => {
    editRef.current = reduceEdit(editRef.current, action);
    setEditState(editRef.current);
  }, []);
  const editorOf = (col: number) => live.current.leafColumns[col]?.columnDef.meta?.editor;

  const write = useCallback((cell: CellAddress, value: unknown) => {
    const { rows, leafColumns, onCellsEdit } = live.current;
    const row = rows[cell.row];
    const column = leafColumns[cell.col];
    if (!row || !column) return;
    onCellsEdit?.([{ rowIndex: cell.row, rowId: row.id, columnId: column.id, row: row.original, value }]);
  }, []);

  /** Opens the editor on `cell`. `seed` replaces the value (a typed character, or "" to clear). */
  const startEdit = useCallback(
    (cell: CellAddress, seed?: string) => {
      const row = live.current.rows[cell.row];
      const column = live.current.leafColumns[cell.col];
      const editor = column?.columnDef.meta?.editor;
      if (!row || !column || !editor || editRef.current.status === "editing") return;
      const value = row.getValue(column.id);
      if (editor === "checkbox") {
        const next = seed === "" ? false : !value;
        if (next !== Boolean(value)) write(cell, next);
      } else {
        editFrom.current = { row: row.id, col: column.id, editor, value, seeded: seed !== undefined };
        dispatch({ type: "start", cell, value: toDraft(editor, value), seed });
      }
    },
    [dispatch, write],
  );

  /** The record or column under the editing cell is not the one the edit started on (data or columns moved). */
  const isStale = useCallback((cell: CellAddress) => {
    const { rows, leafColumns } = live.current;
    return rows[cell.row]?.id !== editFrom.current?.row || leafColumns[cell.col]?.id !== editFrom.current?.col;
  }, []);

  /**
   * Ends the edit; `save` writes the draft first, `refocus` puts DOM focus back on the cell afterwards.
   * Returns false when `strict` keeps an invalid draft open. A stale edit is dropped without a write.
   * The edit is closed before `onCellsEdit` runs: a focus move in that callback blurs the editor, and
   * the blur must not end the edit again (a second write) or have `refocus` pull focus back.
   * The write is never deferred, so it cannot be lost when the grid unmounts in the same update. A select's
   * popup is still mounted while `onCellsEdit` runs, and Radix and React Aria trap focus in it: a focus move
   * in `onCellsEdit` after a select commit can be undone by the popup (see the README).
   */
  const endEdit = useCallback(
    (save: boolean, strict = false, refocus = false) => {
      const cur = editRef.current;
      if (cur.status !== "editing") return false;
      const editor = live.current.leafColumns[cur.cell.col]?.columnDef.meta?.editor;
      const from = editFrom.current;
      let out: { value: unknown } | undefined;
      if (save && editor && editor !== "checkbox" && !isStale(cur.cell)) {
        const parsed = parseDraft(editor, cur.draft as string);
        if (!parsed.ok && strict) return false;
        // A draft the user did not touch (no typed character, same text) never writes.
        const touched = from?.seeded || cur.draft !== cur.initial;
        if (parsed.ok && touched && !isSameValue(editor, from?.value, parsed.value)) out = { value: parsed.value };
      }
      dispatch({ type: save ? "commit" : "cancel" });
      if (refocus) reveal.current = true; // an outside focus move in `onCellsEdit` clears it again
      if (out) write(cur.cell, out.value);
      return true;
    },
    [dispatch, write, isStale],
  );

  /** Commit the draft, then `move` (Enter, Tab). An invalid draft stays in the editor. */
  const commit = useCallback(
    (move?: GridKeyAction) => {
      if (!endEdit(true, true, true)) return; // the layout effect puts DOM focus back on the cell
      const { bounds } = live.current;
      if (move) setNav((prev) => reduceNavigation(fit(prev, bounds), move, bounds));
    },
    [endEdit],
  );
  const cancel = useCallback(() => void endEdit(false, false, true), [endEdit]);
  const setDraft = useCallback((draft: string) => dispatch({ type: "change", draft }), [dispatch]);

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

  const sync = () => {
    live.current = { rows, leafColumns, bounds, nav, onCellsEdit, onRowInsert, onRowsDelete };
  };
  useLayoutEffect(() => {
    sync();
    // Data or columns moved under the editor: close it before it can write to another record.
    const cur = editRef.current;
    if (cur.status === "editing" && isStale(cur.cell)) {
      // A select's popup holds focus and goes with the editor: the grid takes focus back once it is gone.
      if (editFrom.current?.editor === "select") restoreOnce.current = "armed";
      dispatch({ type: "cancel" });
    }
  });

  const activeCell = () =>
    scrollRef.current?.querySelector<HTMLElement>(
      `[role=row][aria-rowindex="${nav.active.row + 2}"] > [role=gridcell][aria-colindex="${nav.active.col + 1}"]`,
    );

  // A widget inside a cell keeps its focus: only the body, a gone node or another cell is stray.
  // Only this grid's cells count: a cell of another grid on the page has focus on purpose.
  const isStray = (active: Element | null, target: Element | null | undefined) =>
    !active?.isConnected ||
    active === document.body ||
    (active !== target && active.getAttribute("role") === "gridcell" && !!scrollRef.current?.contains(active));

  // After every commit: reveal the moved end of the range, and keep DOM focus on the active cell while
  // the grid owns focus (it can be on the body after a removal, or on another cell after rows moved).
  // Both cells are already rendered, see `keepActive`, so this does not wait for the scroll.
  useLayoutEffect(() => {
    settleBlur();
    retryFocus.current = false;
    const restore = restoreOnce.current === "on";
    if (!reveal.current && !owned.current && !restore) return;
    if (reveal.current) {
      rowVirtualizer.scrollToIndex(nav.range.focus.row);
      colVirtualizer.scrollToIndex(nav.range.focus.col);
    }
    const target = activeCell();
    if (reveal.current || ((owned.current || restore) && isStray(document.activeElement, target))) {
      target?.focus({ preventScroll: true });
      retryFocus.current = !!target && document.activeElement !== target;
      if (!target) owned.current = false;
    }
    reveal.current = false;
  });

  // After the popups' own effects have cleaned up (they run before this one), so the page is focusable again.
  useEffect(() => {
    if (restoreOnce.current === "armed") restoreOnce.current = "on"; // the cancel has not committed yet
    else if (restoreOnce.current === "on") {
      restoreOnce.current = "off";
      retryFocus.current ||= isStray(document.activeElement, activeCell());
    }
    if (!retryFocus.current) return;
    retryFocus.current = false;
    // Still stray (the body, or the cell a popup restored focus to): no one moved focus outside meanwhile.
    const target = activeCell();
    if (isStray(document.activeElement, target)) target?.focus({ preventScroll: true });
  });

  function settleBlur() {
    const target = blurred.current;
    blurred.current = null;
    if (target instanceof Node && target.isConnected) owned.current = false;
  }
  const rangeBox = normalizeRange(nav.range);
  const multi = rangeBox.top !== rangeBox.bottom || rangeBox.left !== rangeBox.right;

  /** Parses each text for its column and writes the changed ones in one `onCellsEdit` call. Read-only columns and invalid text are skipped. */
  const writeTexts = (texts: { row: number; col: number; text: string }[]) => {
    const { rows, leafColumns, onCellsEdit } = live.current;
    const edits: CellEdit<TData>[] = [];
    for (const { row: r, col: c, text } of texts) {
      const row = rows[r];
      const column = leafColumns[c];
      const meta = column?.columnDef.meta;
      if (!row || !column || !meta?.editor) continue;
      const parsed = parseText(meta.editor, text, meta.options);
      if (!parsed.ok || isSameValue(meta.editor, row.getValue(column.id), parsed.value)) continue;
      edits.push({ rowIndex: r, rowId: row.id, columnId: column.id, row: row.original, value: parsed.value });
    }
    if (edits.length > 0) onCellsEdit?.(edits);
  };

  /** The range as clipboard text. */
  const copyText = () => {
    const { rows, leafColumns, nav } = live.current;
    const { top, bottom, left, right } = normalizeRange(nav.range);
    const cols = leafColumns.slice(left, right + 1);
    return toTSV(
      rows.slice(top, bottom + 1).map((row) => cols.map((c) => toText(c.columnDef.meta, row.getValue(c.id), row.original))),
    );
  };

  /**
   * Pastes TSV at the top-left of `range` (default: the selection; one value fills the whole range), then selects what
   * it covered. A `range` the selection has left (a delayed menu paste) writes there but keeps the user's selection.
   * With `chosen` (the rows and columns when Paste was chosen), the whole paste is dropped if any cell it would write
   * now holds another record or column: a block must never land half on the wrong data.
   */
  const paste = (text: string, range = live.current.nav.range, chosen?: { rows: typeof rows; cols: typeof leafColumns }) => {
    const { bounds, nav, rows: now, leafColumns: nowCols } = live.current;
    if (!text || bounds.rows < 1 || bounds.cols < 1) return;
    const { top, bottom, left, right } = normalizeRange(range);
    const sel = normalizeRange(nav.range);
    const moved = top !== sel.top || bottom !== sel.bottom || left !== sel.left || right !== sel.right;
    const block = fromTSV(text);
    const inPlace = (row: number, col: number) => {
      const [rowId, columnId] = [chosen?.rows[row]?.id, chosen?.cols[col]?.id];
      return rowId !== undefined && columnId !== undefined && now[row]?.id === rowId && nowCols[col]?.id === columnId;
    };
    if (block.length === 1 && block[0]!.length === 1 && (top !== bottom || left !== right)) {
      const cells = [];
      for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) cells.push({ row, col, text: block[0]![0]! });
      if (!chosen || cells.every(({ row, col }) => inPlace(row, col))) writeTexts(cells);
      return;
    }
    // A delayed paste is placed in the grid as it was when Paste was chosen: a destination deleted since then
    // fails `inPlace` and drops the paste, instead of being clipped away into a partial write.
    const at = chosen ? { rows: chosen.rows.length, cols: chosen.cols.length } : bounds;
    const placed = placePaste({ row: top, col: left }, block, at);
    if (!placed || (chosen && !placed.writes.every(({ row, col }) => inPlace(row, col)))) return;
    writeTexts(placed.writes.map(({ row, col, value }) => ({ row, col, text: value })));
    if (!moved) setNav({ active: placed.range.anchor, range: placed.range });
  };

  /** Writes the empty value to every editable cell of the range. */
  const clear = () => {
    const { leafColumns, nav } = live.current;
    const { top, bottom, left, right } = normalizeRange(nav.range);
    const cells = [];
    for (let col = left; col <= right; col++) {
      if (!leafColumns[col]?.columnDef.meta?.editor) continue;
      for (let row = top; row <= bottom; row++) cells.push({ row, col, text: "" });
    }
    writeTexts(cells);
  };

  const menu = {
    /** Shortcut hint prefix. */
    mod: typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "\u2318" : "Ctrl+",
    /** Rows in the selection, for "Delete rows". */
    rowCount: rangeBox.bottom - rangeBox.top + 1,
    canClear: !!onCellsEdit && leafColumns.slice(rangeBox.left, rangeBox.right + 1).some((c) => c.columnDef.meta?.editor),
    canPaste: !!onCellsEdit && !pasteBlocked && typeof navigator !== "undefined" && !!navigator.clipboard?.readText,
    canInsert: !!onRowInsert,
    canDelete: !!onRowsDelete,
    copy: () => void navigator.clipboard?.writeText(copyText()).catch(() => {}),
    // The read can wait on a permission prompt: paste where Paste was chosen, and only if every cell the block
    // writes still holds the same record and column (the user may have moved, or the data and columns may have changed).
    paste: () => {
      const { rows, leafColumns, nav } = live.current;
      const chosen = { rows, cols: leafColumns };
      navigator.clipboard.readText().then((text) => {
        if (mounted.current) paste(text, nav.range, chosen);
      }, () => setPasteBlocked(true));
    },
    clear,
    /** `0` inserts above the active row, `1` below it. */
    insert: (offset: 0 | 1) => live.current.onRowInsert?.(live.current.nav.active.row + offset),
    deleteRows: () => {
      const { rows, nav, onRowsDelete } = live.current;
      const { top, bottom } = normalizeRange(nav.range);
      onRowsDelete?.(rows.slice(top, bottom + 1).map((row, i) => ({ rowIndex: top + i, rowId: row.id, row: row.original })));
    },
    /** The menu is about to open from a touch on `target`: select that cell first. False when it is no cell (do not open). */
    target: (target: EventTarget | null) => selectMenuTarget(target),
    /** DOM focus back to the active cell: call it when the menu closes. */
    focusActive: () => {
      const cell = activeCell();
      cell?.focus({ preventScroll: true });
      return cell;
    },
  };

  /** A cell of this grid, not of a grid nested in one of its cells (DOM containment alone matches both). */
  function isOwnGridCell(el: Element) {
    return el.closest('[role="grid"]') === scrollRef.current;
  }

  // Only a data cell of this grid owns the clipboard: not a widget in a cell, a portal or the header
  // (an input there keeps its native copy and paste).
  const isOwnCell = (e: ClipboardEvent) =>
    editRef.current.status !== "editing" &&
    !isForeignEvent(e) &&
    e.target instanceof Element &&
    e.target.getAttribute("role") === "gridcell" &&
    isOwnGridCell(e.target);
  const onCopy = (e: ClipboardEvent) => {
    if (!isOwnCell(e) || bounds.rows < 1 || bounds.cols < 1) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", copyText());
  };
  const onPaste = (e: ClipboardEvent) => {
    if (!isOwnCell(e)) return;
    e.preventDefault();
    paste(e.clipboardData.getData("text/plain"));
  };

  /**
   * Right click (or the menu key): a cell outside the range becomes the selection, then the base's trigger opens the menu.
   * Anything else (the header, an editor, a portal) keeps the browser's own menu: the event stops before the trigger.
   */
  const onContextMenu = (e: MouseEvent) => {
    if (!selectMenuTarget(e.target, e)) e.stopPropagation();
  };

  /**
   * Makes the cell that `target` is in the menu's target: a cell outside the range becomes the selection, one inside
   * keeps the range. False for anything else (the header, an editor, a widget, a portal, no rows): no menu there.
   * Right click goes through `onContextMenu`; a long press on a touch screen opens Base UI's and Radix's menus on
   * their own, so their wrappers call `menu.target` with the pressed element before they open.
   */
  function selectMenuTarget(target: EventTarget | null, e?: MouseEvent) {
    // The nearest grid first: a nested grid's header has no cell of its own, and must not find this grid's cell.
    const own = target instanceof Element && target.closest("[role=grid]") === scrollRef.current;
    const el = own ? target.closest("[role=gridcell]") : null;
    const foreign = e
      ? isForeignEvent(e)
      : !!scrollRef.current && isForeignEvent({ defaultPrevented: false, target: target!, currentTarget: scrollRef.current });
    if (!el || !isOwnGridCell(el) || editRef.current.status === "editing" || foreign || bounds.rows < 1) return false;
    const at = { row: Number(el.parentElement?.getAttribute("aria-rowindex")) - 2, col: Number(el.getAttribute("aria-colindex")) - 1 };
    setPasteBlocked(false);
    if (!isCellInRange(live.current.nav.range, at)) {
      reveal.current = true;
      setNav(navStateAt(at));
    }
    return true;
  }

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.target)) return; // a portal
    owned.current = true;
    blurred.current = null;
  };
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.target)) return;
    // A blur can fire inside the commit that moved the rows (an `autoFocus` mounts), before the layout effect
    // above has run. This handler is from that commit's render, so it knows the rows the editor now sits on.
    sync();
    const cur = editRef.current;
    const editor = cur.status === "editing" ? editorOf(cur.cell.col) : undefined;
    if (e.currentTarget.contains(e.relatedTarget)) {
      // Focus moved to another cell or widget in the grid: that finishes the edit.
      if (editor && editor !== "select" && !e.target.closest("[role=gridcell]")?.contains(e.relatedTarget as Node)) {
        endEdit(true);
      }
      return;
    }
    // Focus left the grid for the page (not only the window: switching windows keeps the edit): commit
    // the edit, or drop an invalid draft. A select commits or cancels itself, its popup is a portal.
    if (editor && editor !== "select" && (e.relatedTarget || document.hasFocus())) endEdit(true);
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
    if (isImeKey(e)) return;
    if (editRef.current.status === "editing") {
      // The editor owns every key except these three: arrows move its caret, typing is its own.
      // A portal (the select's popup) handles its own keys, and so does a widget in another cell.
      const target = e.target as Element;
      if (e.altKey || e.defaultPrevented || !e.currentTarget.contains(target) || !target.closest("[data-editing]")) return;
      const action = resolveKey(e.nativeEvent, "edit"); // null while an IME composes
      if (!action) return;
      e.preventDefault();
      if (action === "cancelEdit") cancel();
      else commit(commitMove(e.nativeEvent));
      return;
    }
    if (isForeignEvent(e)) return;
    if (bounds.rows < 1 || bounds.cols < 1) return;
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      // The base's trigger listens for a `contextmenu` event: send it from the active cell.
      const cell = activeCell();
      const box = cell?.getBoundingClientRect();
      e.preventDefault();
      cell?.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: box?.left, clientY: box?.bottom }));
      return;
    }
    const action = resolveKey(e.nativeEvent, "navigate");
    if (action === "startEdit") {
      e.preventDefault();
      startEdit(nav.active);
      return;
    }
    if (!action) {
      // Delete clears a whole range; on one cell it opens the editor emptied (below).
      if (multi && (e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        clear();
        return;
      }
      const editor = leafColumns[nav.active.col]?.columnDef.meta?.editor;
      const seed = editor ? startKey(e.nativeEvent, editor) : false;
      if (seed === false) return;
      e.preventDefault();
      startEdit(nav.active, seed);
      return;
    }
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
      const cur = editRef.current;
      if (cur.status === "editing") {
        if (cur.cell.row === cell.row && cur.cell.col === cell.col) return; // a click on the editing cell's padding
        endEdit(true); // clicking another cell commits, or drops an invalid draft
      }
      reveal.current = true;
      setNav((prev) => {
        const { active } = fit(prev, bounds);
        return e.shiftKey ? { active: prev.active, range: { anchor: active, focus: cell } } : navStateAt(cell);
      });
    },
    [bounds, endEdit],
  );

  const onDoubleClick = useCallback(
    (cell: CellAddress, e: MouseEvent) => {
      if (!isForeignEvent(e)) startEdit(cell);
    },
    [startEdit],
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
    onCopy,
    onPaste,
    onContextMenu,
    menu,
    onFocus,
    onBlur,
    select,
    edit,
    setDraft,
    commit,
    cancel,
    onDoubleClick,
  };
}

export type DataGridInstance<TData extends RowData> = ReturnType<typeof useDataGrid<TData>>;
