import { clampAddress, selectAllRange } from "../selection/range";
import type { CellAddress, GridBounds } from "../selection/types";
import type { GridKeyAction, NavState } from "./types";

export const DEFAULT_PAGE_SIZE = 10;

/** A state with one cell active and selected. */
export function navStateAt(cell: CellAddress): NavState {
  return { active: cell, range: { anchor: cell, focus: cell } };
}

const STEP = {
  Up: [-1, 0], Down: [1, 0], Left: [0, -1], Right: [0, 1],
} as const;

/**
 * Next navigation state. Edit actions (`startEdit`, `commitEdit`, `cancelEdit`) leave it alone:
 * the `editing` feature owns them. Everything is clamped to `bounds`; an empty grid returns `state`.
 * `pageSize` is how many rows PageUp/PageDown move.
 */
export function reduceNavigation(
  state: NavState,
  action: GridKeyAction,
  bounds: GridBounds,
  pageSize = DEFAULT_PAGE_SIZE,
): NavState {
  if (bounds.rows < 1 || bounds.cols < 1) return state;
  const active = clampAddress(state.active, bounds);
  const go = (row: number, col: number) => navStateAt(clampAddress({ row, col }, bounds));
  const last = { row: bounds.rows - 1, col: bounds.cols - 1 };

  switch (action) {
    case "moveUp": case "moveDown": case "moveLeft": case "moveRight": {
      const [dr, dc] = STEP[action.slice(4) as keyof typeof STEP];
      return go(active.row + dr, active.col + dc);
    }
    case "extendUp": case "extendDown": case "extendLeft": case "extendRight": {
      const [dr, dc] = STEP[action.slice(6) as keyof typeof STEP];
      // Extend from `active` so the range always contains it (after Select All the anchor is a corner).
      // Repair a stale focus (rows removed) before stepping, like the plain moves do.
      const anchor = clampAddress(state.range.anchor, bounds);
      const from = anchor.row === active.row && anchor.col === active.col ? clampAddress(state.range.focus, bounds) : active;
      const focus = clampAddress({ row: from.row + dr, col: from.col + dc }, bounds);
      return { active, range: { anchor: active, focus } };
    }
    case "nextCell": {
      if (active.col < last.col) return go(active.row, active.col + 1);
      return active.row < last.row ? go(active.row + 1, 0) : go(active.row, active.col);
    }
    case "prevCell": {
      if (active.col > 0) return go(active.row, active.col - 1);
      return active.row > 0 ? go(active.row - 1, last.col) : go(active.row, active.col);
    }
    case "pageUp": return go(active.row - pageSize, active.col);
    case "pageDown": return go(active.row + pageSize, active.col);
    case "home": return go(active.row, 0);
    case "end": return go(active.row, last.col);
    case "ctrlHome": return go(0, 0);
    case "ctrlEnd": return go(last.row, last.col);
    case "selectAll": return { active, range: selectAllRange(bounds)! };
    default: return state;
  }
}
