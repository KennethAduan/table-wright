import { memo, useMemo, type MouseEvent } from "react";
import { constructCell, FlexRender, type Column, type Row, type RowData } from "@tanstack/react-table";
import { isCellInRange, normalizeRange } from "@tablewright/core";
import { cn } from "@repo/ui-base/lib/utils";
import type { DataGridFeatures, DataGridInstance } from "./use-data-grid";

interface DataGridProps<TData extends RowData> {
  /** From `useDataGrid`. */
  grid: DataGridInstance<TData>;
  /** Accessible name of the grid. Default "Data grid". */
  label?: string;
  /** The grid scrolls inside its own box: give it a height here (default `h-[32rem]`). */
  className?: string;
}

interface GridCellProps<TData extends RowData> {
  row: Row<DataGridFeatures, TData>;
  column: Column<DataGridFeatures, TData, unknown>;
  rowIndex: number;
  colIndex: number;
  left: number;
  width: number;
  height: number;
  active: boolean;
  selected: boolean;
  /** Space-separated sides of the range border this cell is on ("top left"), or "". */
  edges: string;
  select: DataGridInstance<TData>["select"];
}

/** Memoized on primitives: a selection change re-renders only the cells whose state changed. */
const GridCell = memo(function GridCell<TData extends RowData>({
  row,
  column,
  rowIndex,
  colIndex,
  left,
  width,
  height,
  active,
  selected,
  edges,
  select,
}: GridCellProps<TData>) {
  // Only the rendered cells are built, not `row.getAllCells()` for every column of every rendered row.
  const cell = useMemo(() => constructCell(column, row, row.table), [column, row]);
  return (
    <div
      role="gridcell"
      aria-colindex={colIndex + 1}
      aria-selected={selected}
      aria-readonly="true"
      tabIndex={active ? 0 : -1}
      data-active={active || undefined}
      data-selected={selected || undefined}
      data-range-edge={edges || undefined}
      onClick={(e: MouseEvent) => select({ row: rowIndex, col: colIndex }, e)}
      className={cn(
        "absolute top-0 flex items-center truncate border-r border-b border-border px-2 outline-none",
        "data-[selected]:bg-muted",
        "data-[range-edge~=top]:border-t-2 data-[range-edge~=top]:border-t-ring",
        "data-[range-edge~=bottom]:border-b-2 data-[range-edge~=bottom]:border-b-ring",
        "data-[range-edge~=left]:border-l-2 data-[range-edge~=left]:border-l-ring",
        "data-[range-edge~=right]:border-r-2 data-[range-edge~=right]:border-r-ring",
        "data-[active]:ring-2 data-[active]:ring-ring data-[active]:ring-inset",
      )}
      style={{ left, width, height }}
    >
      <FlexRender cell={cell} />
    </div>
  );
}) as <TData extends RowData>(props: GridCellProps<TData>) => React.JSX.Element;

/**
 * Read-only Data Grid (WAI-ARIA grid pattern). Rows and columns are virtualized; it does not fetch data.
 * Left-to-right only (v0.1).
 */
export function DataGrid<TData extends RowData>({ grid, label = "Data grid", className }: DataGridProps<TData>) {
  const { table, rows, headers, nav, rowHeight, scrollRef, rowVirtualizer, colVirtualizer, onKeyDown, onFocus, onBlur, select } = grid;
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
    <div className="relative">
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
        onFocus={onFocus}
        onBlur={onBlur}
        className={cn("relative h-[32rem] overflow-auto rounded-md border bg-background text-sm select-none", className)}
      >
        <div role="rowgroup" className="sticky top-0 z-10 bg-muted" style={{ width, height: rowHeight }}>
          <div role="row" aria-rowindex={1} className="relative" style={{ width, height: rowHeight }}>
            {vCols.map((vc) => {
              const header = headers[vc.index];
              return (
                <div
                  key={vc.key}
                  role="columnheader"
                  aria-colindex={vc.index + 1}
                  className="absolute top-0 flex items-center truncate border-r border-b border-border px-2 font-medium text-muted-foreground"
                  style={{ left: vc.start, width: vc.size, height: rowHeight }}
                >
                  {header && !header.isPlaceholder && <table.FlexRender header={header} />}
                </div>
              );
            })}
          </div>
        </div>
        {rows.length > 0 && (
          <div role="rowgroup" className="relative" style={{ width, height: rowVirtualizer.getTotalSize() }}>
            {vRows.map((vr) => {
              const row = rows[vr.index];
              if (!row) return null;
              return (
                <div
                  key={row.id}
                  role="row"
                  aria-rowindex={vr.index + 2}
                  className="absolute top-0 left-0"
                  style={{ width, height: rowHeight, transform: `translateY(${vr.start - rowHeight}px)` }}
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
                        height={rowHeight}
                        active={nav.active.row === at.row && nav.active.col === at.col}
                        selected={selected}
                        edges={edges}
                        select={select}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {rows.length === 0 && (
        <p
          className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center text-muted-foreground"
          style={{ top: rowHeight }}
        >
          No rows
        </p>
      )}
    </div>
  );
}
