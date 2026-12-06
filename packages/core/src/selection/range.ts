import type { CellAddress, CellRange, GridBounds, NormalizedRange } from "./types";

export function normalizeRange(r: CellRange): NormalizedRange {
  return {
    top: Math.min(r.anchor.row, r.focus.row),
    left: Math.min(r.anchor.col, r.focus.col),
    bottom: Math.max(r.anchor.row, r.focus.row),
    right: Math.max(r.anchor.col, r.focus.col),
  };
}

export function isCellInRange(range: CellRange, cell: CellAddress): boolean {
  const { top, left, bottom, right } = normalizeRange(range);
  return cell.row >= top && cell.row <= bottom && cell.col >= left && cell.col <= right;
}

/** Nearest cell inside the grid. An empty grid gives `{ row: 0, col: 0 }`. */
export function clampAddress(addr: CellAddress, bounds: GridBounds): CellAddress {
  return {
    row: Math.min(Math.max(addr.row, 0), Math.max(bounds.rows - 1, 0)),
    col: Math.min(Math.max(addr.col, 0), Math.max(bounds.cols - 1, 0)),
  };
}

/** The range that covers the whole grid, or `null` when the grid is empty. */
export function selectAllRange(bounds: GridBounds): CellRange | null {
  if (bounds.rows < 1 || bounds.cols < 1) return null;
  return { anchor: { row: 0, col: 0 }, focus: { row: bounds.rows - 1, col: bounds.cols - 1 } };
}
