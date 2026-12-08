import { memo, useMemo, type ComponentType, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { constructCell, FlexRender, type Column, type Row, type RowData } from "@tanstack/react-table";
import { commitMove, isCellInRange, normalizeRange, type GridKeyAction } from "@tablewright/core";
import { cn } from "@repo/ui-base/lib/utils";
import { Square, SquareCheck } from "lucide-react";
import { isImeKey, parseDraft } from "./edit-value";
import type { CellEditor, DataGridFeatures, DataGridInstance } from "./use-data-grid";

export interface DataGridProps<TData extends RowData> {
  /** From `useDataGrid`. */
  grid: DataGridInstance<TData>;
  /** Accessible name of the grid. Default "Data grid". */
  label?: string;
  /** The grid scrolls inside its own box: give it a height here (default `h-[32rem]`). */
  className?: string;
}

/** The editor of one cell, from the base's `data-grid-cell-editors.tsx`. It renders inside the editing cell. */
export interface CellEditorProps {
  editor: Exclude<CellEditor, "checkbox">;
  /** What the editor shows: always a string, empty for no value. */
  draft: string;
  /** Choices of a `select` editor. */
  options: { label: string; value: string }[];
  /** Accessible name. */
  label: string;
  /** The draft is not a valid value (a number editor with text in it). */
  invalid: boolean;
  onChange: (draft: string) => void;
  /** Commit the draft now, without moving. A select calls it after `onChange`. */
  onCommit: () => void;
  onCancel: () => void;
}

/** The context menu of one base, from its `data-grid-context-menu.tsx`. It wraps the grid and opens on a `contextmenu` event from a cell. */
export interface DataGridContextMenuProps {
  menu: DataGridInstance<RowData>["menu"];
  children: ReactNode;
}

interface DataGridViewProps<TData extends RowData> extends DataGridProps<TData> {
  Editor: ComponentType<CellEditorProps>;
  Menu: ComponentType<DataGridContextMenuProps>;
}

interface GridCellProps<TData extends RowData> {
  row: Row<DataGridFeatures, TData>;
  column: Column<DataGridFeatures, TData, unknown>;
  rowIndex: number;
  colIndex: number;
  left: number;
  width: number;
  active: boolean;
  selected: boolean;
  /** Space-separated sides of the range border this cell is on ("top left"), or "". */
  edges: string;
  /** The draft while this cell is being edited, else `undefined`. */
  draft: string | undefined;
  Editor: ComponentType<CellEditorProps>;
  select: DataGridInstance<TData>["select"];
  onDoubleClick: DataGridInstance<TData>["onDoubleClick"];
  setDraft: DataGridInstance<TData>["setDraft"];
  commit: DataGridInstance<TData>["commit"];
  cancel: DataGridInstance<TData>["cancel"];
}

/**
 * Tab (Shift+Tab) in a select's open list commits and moves, like every other editor: the option it is on,
 * or the current draft when no (enabled) option has focus. The list is a portal, so the grid's own key handler
 * never sees the key: this one runs in the capture phase of the React tree (which crosses portals), before the
 * list's own Tab handling closes it or keeps it open. Same in all bases: every list is `role=listbox` of
 * `role=option`s in the order of `options`, with DOM focus on the highlighted one. An IME, Alt, Ctrl and Meta
 * keep their own meaning, as in the grid's key handler.
 */
function commitSelectOnTab(
  e: KeyboardEvent,
  options: CellEditorProps["options"],
  setDraft: (draft: string) => void,
  commit: (move?: GridKeyAction) => void,
) {
  if (e.key !== "Tab" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isImeKey(e)) return;
  const option = e.target instanceof Element ? e.target.closest("[role=option]") : null;
  const disabled = option?.getAttribute("aria-disabled") === "true" || option?.hasAttribute("data-disabled");
  const index = Array.from(option?.closest("[role=listbox]")?.querySelectorAll("[role=option]") ?? []).indexOf(option as Element);
  const picked = disabled ? undefined : options[index];
  e.preventDefault();
  e.stopPropagation();
  if (picked) setDraft(picked.value);
  commit(commitMove(e.nativeEvent));
}

/** A checkbox cell: an icon for the sighted, text for assistive tech (a gridcell has no checked state of its own). */
function CheckState({ checked }: { checked: boolean }) {
  const Icon = checked ? SquareCheck : Square;
  return (
    <>
      <Icon aria-hidden className={cn("size-4", !checked && "text-muted-foreground")} />
      <span className="sr-only">{checked ? "Checked" : "Not checked"}</span>
    </>
  );
}

/** Memoized on primitives: a selection change re-renders only the cells whose state changed. */
const GridCell = memo(function GridCell<TData extends RowData>({
  row,
  column,
  rowIndex,
  colIndex,
  left,
  width,
  active,
  selected,
  edges,
  draft,
  Editor,
  select,
  onDoubleClick,
  setDraft,
  commit,
  cancel,
}: GridCellProps<TData>) {
  // Only the rendered cells are built, not `row.getAllCells()` for every column of every rendered row.
  const cell = useMemo(() => constructCell(column, row, row.table), [column, row]);
  const meta = column.columnDef.meta;
  const editor = meta?.editor;
  const editing = draft !== undefined && editor !== undefined && editor !== "checkbox";
  return (
    <div
      role="gridcell"
      aria-colindex={colIndex + 1}
      aria-selected={selected}
      aria-readonly={editor ? undefined : true}
      tabIndex={active ? 0 : -1}
      data-active={active || undefined}
      data-selected={selected || undefined}
      data-editing={editing ? "true" : undefined}
      data-range-edge={edges || undefined}
      onClick={(e: MouseEvent) => select({ row: rowIndex, col: colIndex }, e)}
      onDoubleClick={(e: MouseEvent) => onDoubleClick({ row: rowIndex, col: colIndex }, e)}
      className={cn(
        "absolute top-0 left-(--dg-x) flex h-(--dg-row) w-(--dg-w) items-center truncate border-r border-b border-border px-2 outline-none",
        "data-[selected]:bg-muted data-[editing=true]:p-0",
        "data-[range-edge~=top]:border-t-2 data-[range-edge~=top]:border-t-ring",
        "data-[range-edge~=bottom]:border-b-2 data-[range-edge~=bottom]:border-b-ring",
        "data-[range-edge~=left]:border-l-2 data-[range-edge~=left]:border-l-ring",
        "data-[range-edge~=right]:border-r-2 data-[range-edge~=right]:border-r-ring",
        "data-[active]:ring-2 data-[active]:ring-ring data-[active]:ring-inset",
      )}
      style={{ "--dg-x": `${left}px`, "--dg-w": `${width}px` } as CSSProperties}
    >
      {editing ? (
        // `contents`: no box of its own. It only catches the keys of a select's portaled list.
        <div
          className="contents"
          onKeyDownCapture={editor === "select" ? (e) => commitSelectOnTab(e, meta?.options ?? [], setDraft, commit) : undefined}
        >
          <Editor
            editor={editor}
            draft={draft}
            options={meta?.options ?? []}
            label={meta?.label ?? column.id}
            invalid={!parseDraft(editor, draft).ok}
            onChange={setDraft}
            onCommit={commit}
            onCancel={cancel}
          />
        </div>
      ) : editor === "checkbox" ? (
        <CheckState checked={Boolean(row.getValue(column.id))} />
      ) : (
        <FlexRender cell={cell} />
      )}
    </div>
  );
}) as <TData extends RowData>(props: GridCellProps<TData>) => React.JSX.Element;

/**
 * The Data Grid (WAI-ARIA grid pattern) with the cell editor injected: each base's `DataGrid` wraps it.
 * Rows and columns are virtualized; it does not fetch data. Left-to-right only (v0.1).
 */
export function DataGridView<TData extends RowData>({ grid, label = "Data grid", className, Editor, Menu }: DataGridViewProps<TData>) {
  const { table, rows, headers, nav, rowHeight, scrollRef, rowVirtualizer, colVirtualizer, edit } = grid;
  const { onKeyDown, onCopy, onPaste, onContextMenu, onFocus, onBlur, select, onDoubleClick, setDraft, commit, cancel } = grid;
  const range = normalizeRange(nav.range);
  const multi = range.top !== range.bottom || range.left !== range.right;
  const vRows = rowVirtualizer.getVirtualItems();
  const vCols = colVirtualizer.getVirtualItems();
  const width = colVirtualizer.getTotalSize();
  const columns = table.getAllLeafColumns();

  if (headers.length === 0) {
    return (
      <div
        role="group"
        aria-label={label}
        data-slot="data-grid"
        className={cn(
          "flex h-[32rem] items-center justify-center rounded-md border bg-background text-sm text-muted-foreground",
          className,
        )}
      >
        No columns
      </div>
    );
  }

  return (
    // The virtualizer measures every offset and size, so they reach static classes as custom properties.
    <div className="relative" style={{ "--dg-row": `${rowHeight}px` } as CSSProperties}>
      <Menu menu={grid.menu}>
        <div
          ref={scrollRef}
          role="grid"
          dir="ltr"
          aria-label={label}
          aria-rowcount={rows.length + 1}
          aria-colcount={headers.length}
          aria-multiselectable="true"
          data-slot="data-grid"
          onKeyDown={onKeyDown}
          onCopy={onCopy}
          onPaste={onPaste}
          onContextMenu={onContextMenu}
          onFocus={onFocus}
          onBlur={onBlur}
          className={cn("relative h-[32rem] overflow-auto rounded-md border bg-background text-sm select-none", className)}
          style={{ "--dg-total": `${width}px` } as CSSProperties}
        >
          <div role="rowgroup" className="sticky top-0 z-10 h-(--dg-row) w-(--dg-total) bg-muted">
            <div role="row" aria-rowindex={1} className="relative h-(--dg-row) w-(--dg-total)">
              {vCols.map((vc) => {
                const header = headers[vc.index];
                return (
                  <div
                    key={vc.key}
                    role="columnheader"
                    aria-colindex={vc.index + 1}
                    className="absolute top-0 left-(--dg-x) flex h-(--dg-row) w-(--dg-w) items-center truncate border-r border-b border-border px-2 font-medium text-foreground"
                    style={{ "--dg-x": `${vc.start}px`, "--dg-w": `${vc.size}px` } as CSSProperties}
                  >
                    {header && !header.isPlaceholder && <table.FlexRender header={header} />}
                  </div>
                );
              })}
            </div>
          </div>
          {rows.length > 0 && (
            <div
              role="rowgroup"
              className="relative h-(--dg-body) w-(--dg-total)"
              style={{ "--dg-body": `${rowVirtualizer.getTotalSize()}px` } as CSSProperties}
            >
              {vRows.map((vr) => {
                const row = rows[vr.index];
                if (!row) return null;
                return (
                  <div
                    key={row.id}
                    role="row"
                    aria-rowindex={vr.index + 2}
                    className="absolute top-0 left-0 h-(--dg-row) w-(--dg-total) translate-y-(--dg-y)"
                    style={{ "--dg-y": `${vr.start - rowHeight}px` } as CSSProperties}
                  >
                    {vCols.map((vc) => {
                      const column = columns[vc.index];
                      if (!column) return null;
                      const at = { row: vr.index, col: vc.index };
                      const selected = isCellInRange(nav.range, at);
                      const edges =
                        selected && multi
                          ? [
                              at.row === range.top && "top",
                              at.row === range.bottom && "bottom",
                              at.col === range.left && "left",
                              at.col === range.right && "right",
                            ]
                              .filter(Boolean)
                              .join(" ")
                          : "";
                      return (
                        <GridCell
                          key={vc.key}
                          row={row}
                          column={column}
                          rowIndex={at.row}
                          colIndex={at.col}
                          left={vc.start}
                          width={vc.size}
                          active={nav.active.row === at.row && nav.active.col === at.col}
                          selected={selected}
                          edges={edges}
                          draft={
                            edit.status === "editing" && edit.cell.row === at.row && edit.cell.col === at.col
                              ? (edit.draft as string)
                              : undefined
                          }
                          Editor={Editor}
                          select={select}
                          onDoubleClick={onDoubleClick}
                          setDraft={setDraft}
                          commit={commit}
                          cancel={cancel}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Menu>
      {rows.length === 0 && (
        <p
          className="pointer-events-none absolute inset-x-0 top-(--dg-row) bottom-0 flex items-center justify-center text-muted-foreground"
        >
          No rows
        </p>
      )}
    </div>
  );
}
