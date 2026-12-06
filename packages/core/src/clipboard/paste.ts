import type { CellAddress, CellRange, GridBounds } from "../selection/types";

export interface CellWrite { row: number; col: number; value: string }

/**
 * Where a pasted block lands: `target` is its top-left cell. Cells outside `bounds` are cut off.
 * `writes` is one entry per pasted cell that fits (a short row writes only the cells it has);
 * `range` is the area they cover, for selecting it afterwards. `null` when nothing fits or `target` has a negative row or column.
 */
export function placePaste(
  target: CellAddress,
  block: string[][],
  bounds: GridBounds,
): { writes: CellWrite[]; range: CellRange } | null {
  if (target.row < 0 || target.col < 0) return null;
  const writes: CellWrite[] = [];
  let bottom = -1;
  let right = -1;
  for (let r = 0; r < block.length; r++) {
    const row = target.row + r;
    if (row >= bounds.rows) break;
    const cells = block[r]!;
    for (let c = 0; c < cells.length; c++) {
      const col = target.col + c;
      if (col >= bounds.cols) break;
      writes.push({ row, col, value: cells[c]! });
      bottom = Math.max(bottom, row);
      right = Math.max(right, col);
    }
  }
  if (writes.length === 0) return null;
  return { writes, range: { anchor: target, focus: { row: bottom, col: right } } };
}
