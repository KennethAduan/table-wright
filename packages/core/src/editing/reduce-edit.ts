import type { CellAddress } from "../selection/types";

export type EditState =
  | { status: "idle" }
  | { status: "editing"; cell: CellAddress; draft: unknown; initial: unknown };

export type EditAction =
  /** `seed`: the typed character; it replaces the value instead of editing it. */
  | { type: "start"; cell: CellAddress; value: unknown; seed?: string }
  | { type: "change"; draft: unknown }
  | { type: "commit" }
  | { type: "cancel" };

export interface EditCommit { cell: CellAddress; value: unknown }

export const IDLE: EditState = { status: "idle" };

export function reduceEdit(state: EditState, action: EditAction): EditState {
  switch (action.type) {
    case "start":
      if (state.status === "editing") return state;
      return {
        status: "editing",
        cell: action.cell,
        draft: action.seed !== undefined ? action.seed : action.value,
        initial: action.value,
      };
    case "change":
      return state.status === "editing" ? { ...state, draft: action.draft } : state;
    case "commit":
    case "cancel":
      return IDLE;
  }
}

/** What a `commit` would write, or `null` when nothing is being edited. Read it before you dispatch `commit`. */
export function pendingCommit(state: EditState): EditCommit | null {
  return state.status === "editing" ? { cell: state.cell, value: state.draft } : null;
}
