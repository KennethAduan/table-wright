import type { CellAddress, CellRange } from "../selection/types";

export type GridKeyAction =
  | "moveUp" | "moveDown" | "moveLeft" | "moveRight"
  | "pageUp" | "pageDown" | "home" | "end" | "ctrlHome" | "ctrlEnd"
  | "extendUp" | "extendDown" | "extendLeft" | "extendRight"
  | "nextCell" | "prevCell"
  | "startEdit" | "commitEdit" | "cancelEdit" | "selectAll";

export type GridMode = "navigate" | "edit";

export interface GridKeyEvent {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  /** True while an IME is composing text: the key belongs to the IME, never to the grid. */
  isComposing?: boolean;
}

/**
 * `active` is the focused cell (roving tabindex, the one that gets edited).
 * `range` is the selection. Plain moves put all three on the same cell;
 * Shift+arrows move only `range.focus` from `active`, so `active` is always the anchor
 * after an extend and the range always contains `active`.
 */
export interface NavState { active: CellAddress; range: CellRange }
