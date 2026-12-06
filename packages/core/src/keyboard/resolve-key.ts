import type { GridKeyAction, GridKeyEvent, GridMode } from "./types";

const ARROWS: Record<string, [move: GridKeyAction, extend: GridKeyAction]> = {
  ArrowUp: ["moveUp", "extendUp"],
  ArrowDown: ["moveDown", "extendDown"],
  ArrowLeft: ["moveLeft", "extendLeft"],
  ArrowRight: ["moveRight", "extendRight"],
};

/**
 * Key press -> grid action, or `null` when the grid does not handle the key
 * (let it through: typing, Tab out of the grid, browser shortcuts).
 * Ctrl and Meta are the same modifier (Mac sends Meta).
 */
export function resolveKey(e: GridKeyEvent, mode: GridMode): GridKeyAction | null {
  if (e.isComposing) return null;
  const mod = e.ctrlKey || e.metaKey;
  if (mode === "edit") {
    if (mod) return null;
    if (e.key === "Escape") return "cancelEdit";
    return e.key === "Enter" || e.key === "Tab" ? "commitEdit" : null;
  }
  const arrow = ARROWS[e.key];
  if (arrow) return mod ? null : arrow[e.shiftKey ? 1 : 0];
  if (mod) {
    if (e.shiftKey) return null;
    if (e.key === "Home") return "ctrlHome";
    if (e.key === "End") return "ctrlEnd";
    return e.key.toLowerCase() === "a" ? "selectAll" : null;
  }
  if (e.shiftKey) return null;
  switch (e.key) {
    case "Home": return "home";
    case "End": return "end";
    case "PageUp": return "pageUp";
    case "PageDown": return "pageDown";
    case "Enter":
    case "F2": return "startEdit";
    default: return null;
  }
}

/**
 * The move to make after `resolveKey` gave `commitEdit`: Tab -> next cell, Shift+Tab -> previous cell
 * (both wrap to the next / previous row), Enter -> down, Shift+Enter -> up.
 * The caller commits the edit, then feeds this to `reduceNavigation`.
 */
export function commitMove(e: Pick<GridKeyEvent, "key" | "shiftKey">): GridKeyAction {
  if (e.key === "Tab") return e.shiftKey ? "prevCell" : "nextCell";
  return e.shiftKey ? "moveUp" : "moveDown";
}
