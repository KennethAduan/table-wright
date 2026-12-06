import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clampAddress, isCellInRange } from "../selection/range";
import { reduceNavigation, navStateAt } from "./reduce-navigation";
import { commitMove, resolveKey } from "./resolve-key";
import type { GridKeyAction, GridKeyEvent } from "./types";

const key = (k: string, mods: Partial<GridKeyEvent> = {}): GridKeyEvent => ({
  key: k, shiftKey: false, ctrlKey: false, metaKey: false, ...mods,
});
const bounds = { rows: 20, cols: 5 };

describe("resolveKey (navigate)", () => {
  it("maps arrows, with Shift to extend", () => {
    expect(resolveKey(key("ArrowUp"), "navigate")).toBe("moveUp");
    expect(resolveKey(key("ArrowRight", { shiftKey: true }), "navigate")).toBe("extendRight");
    expect(resolveKey(key("ArrowDown", { shiftKey: true }), "navigate")).toBe("extendDown");
  });

  it("maps Home/End and Ctrl or Meta with them", () => {
    expect(resolveKey(key("Home"), "navigate")).toBe("home");
    expect(resolveKey(key("End"), "navigate")).toBe("end");
    expect(resolveKey(key("Home", { ctrlKey: true }), "navigate")).toBe("ctrlHome");
    expect(resolveKey(key("End", { metaKey: true }), "navigate")).toBe("ctrlEnd");
  });

  it("maps paging, edit keys and select all (Ctrl or Meta)", () => {
    expect(resolveKey(key("PageUp"), "navigate")).toBe("pageUp");
    expect(resolveKey(key("PageDown"), "navigate")).toBe("pageDown");
    expect(resolveKey(key("Enter"), "navigate")).toBe("startEdit");
    expect(resolveKey(key("F2"), "navigate")).toBe("startEdit");
    expect(resolveKey(key("a", { ctrlKey: true }), "navigate")).toBe("selectAll");
    expect(resolveKey(key("A", { metaKey: true }), "navigate")).toBe("selectAll");
  });

  it("lets other keys through", () => {
    for (const k of ["a", "Tab", "Escape", "Backspace", "F1"]) expect(resolveKey(key(k), "navigate")).toBeNull();
    expect(resolveKey(key("ArrowUp", { ctrlKey: true }), "navigate")).toBeNull();
    expect(resolveKey(key("Home", { shiftKey: true }), "navigate")).toBeNull();
    expect(resolveKey(key("PageDown", { shiftKey: true }), "navigate")).toBeNull();
    expect(resolveKey(key("a", { ctrlKey: true, shiftKey: true }), "navigate")).toBeNull();
  });
});

describe("resolveKey (edit)", () => {
  it("commits on Enter and Tab, cancels on Escape", () => {
    expect(resolveKey(key("Enter"), "edit")).toBe("commitEdit");
    expect(resolveKey(key("Tab"), "edit")).toBe("commitEdit");
    expect(resolveKey(key("Tab", { shiftKey: true }), "edit")).toBe("commitEdit");
    expect(resolveKey(key("Escape"), "edit")).toBe("cancelEdit");
  });

  it("leaves everything else to the editor", () => {
    for (const k of ["ArrowLeft", "Home", "F2", "a", "PageDown"]) expect(resolveKey(key(k), "edit")).toBeNull();
    expect(resolveKey(key("a", { ctrlKey: true }), "edit")).toBeNull();
  });
});

describe("IME composition", () => {
  it("leaves every key to the IME while composing", () => {
    expect(resolveKey(key("Enter", { isComposing: true }), "edit")).toBeNull();
    expect(resolveKey(key("Escape", { isComposing: true }), "edit")).toBeNull();
    expect(resolveKey(key("ArrowDown", { isComposing: true }), "navigate")).toBeNull();
  });
});

describe("commitMove", () => {
  it("picks the move after a commit", () => {
    expect(commitMove(key("Tab"))).toBe("nextCell");
    expect(commitMove(key("Tab", { shiftKey: true }))).toBe("prevCell");
    expect(commitMove(key("Enter"))).toBe("moveDown");
    expect(commitMove(key("Enter", { shiftKey: true }))).toBe("moveUp");
  });
});

describe("reduceNavigation", () => {
  const at = (row: number, col: number) => navStateAt({ row, col });
  const b3 = { rows: 3, cols: 3 };

  it("Tab wraps to the next row and Shift+Tab to the previous one, and both stop at the grid ends", () => {
    expect(reduceNavigation(at(0, 2), "nextCell", b3)).toEqual(at(1, 0));
    expect(reduceNavigation(at(1, 0), "nextCell", b3)).toEqual(at(1, 1));
    expect(reduceNavigation(at(2, 2), "nextCell", b3)).toEqual(at(2, 2));
    expect(reduceNavigation(at(1, 0), "prevCell", b3)).toEqual(at(0, 2));
    expect(reduceNavigation(at(1, 2), "prevCell", b3)).toEqual(at(1, 1));
    expect(reduceNavigation(at(0, 0), "prevCell", b3)).toEqual(at(0, 0));
  });

  it("extends from the active cell after Select All, so it stays selected", () => {
    const all = reduceNavigation(at(2, 2), "selectAll", b3);
    const next = reduceNavigation(all, "extendUp", b3);
    expect(next.active).toEqual({ row: 2, col: 2 });
    expect(isCellInRange(next.range, next.active)).toBe(true);
    expect(next.range).toEqual({ anchor: { row: 2, col: 2 }, focus: { row: 1, col: 2 } });
  });

  it("repairs a stale focus before extending", () => {
    const stale = { active: { row: 0, col: 0 }, range: { anchor: { row: 0, col: 0 }, focus: { row: 6, col: 0 } } };
    expect(reduceNavigation(stale, "extendUp", b3).range.focus).toEqual({ row: 1, col: 0 });
  });

  it("moves and collapses the range", () => {
    const state = {
      active: { row: 2, col: 2 },
      range: { anchor: { row: 2, col: 2 }, focus: { row: 5, col: 4 } },
    };
    expect(reduceNavigation(state, "moveDown", bounds)).toEqual(at(3, 2));
    expect(reduceNavigation(at(2, 2), "moveLeft", bounds)).toEqual(at(2, 1));
  });

  it("stops at the edges", () => {
    expect(reduceNavigation(at(0, 0), "moveUp", bounds)).toEqual(at(0, 0));
    expect(reduceNavigation(at(0, 0), "moveLeft", bounds)).toEqual(at(0, 0));
    expect(reduceNavigation(at(19, 4), "moveDown", bounds)).toEqual(at(19, 4));
    expect(reduceNavigation(at(19, 4), "moveRight", bounds)).toEqual(at(19, 4));
  });

  it("extends the focus and keeps the anchor and active cell", () => {
    const one = reduceNavigation(at(2, 2), "extendDown", bounds);
    expect(one).toEqual({ active: { row: 2, col: 2 }, range: { anchor: { row: 2, col: 2 }, focus: { row: 3, col: 2 } } });
    const two = reduceNavigation(reduceNavigation(one, "extendRight", bounds), "extendUp", bounds);
    expect(two.range).toEqual({ anchor: { row: 2, col: 2 }, focus: { row: 2, col: 3 } });
    expect(two.active).toEqual({ row: 2, col: 2 });
    expect(reduceNavigation(at(0, 0), "extendUp", bounds)).toEqual(at(0, 0));
  });

  it("moves by Home, End, Ctrl+Home and Ctrl+End", () => {
    expect(reduceNavigation(at(7, 3), "home", bounds)).toEqual(at(7, 0));
    expect(reduceNavigation(at(7, 1), "end", bounds)).toEqual(at(7, 4));
    expect(reduceNavigation(at(7, 3), "ctrlHome", bounds)).toEqual(at(0, 0));
    expect(reduceNavigation(at(7, 3), "ctrlEnd", bounds)).toEqual(at(19, 4));
  });

  it("pages by pageSize, default 10, and clamps", () => {
    expect(reduceNavigation(at(5, 1), "pageDown", bounds)).toEqual(at(15, 1));
    expect(reduceNavigation(at(15, 1), "pageDown", bounds)).toEqual(at(19, 1));
    expect(reduceNavigation(at(5, 1), "pageUp", bounds)).toEqual(at(0, 1));
    expect(reduceNavigation(at(10, 1), "pageDown", bounds, 3)).toEqual(at(13, 1));
    expect(reduceNavigation(at(10, 1), "pageUp", bounds, 3)).toEqual(at(7, 1));
  });

  it("selects all and keeps the active cell", () => {
    const next = reduceNavigation(at(4, 2), "selectAll", bounds);
    expect(next.active).toEqual({ row: 4, col: 2 });
    expect(next.range).toEqual({ anchor: { row: 0, col: 0 }, focus: { row: 19, col: 4 } });
  });

  it("leaves the state alone for edit actions", () => {
    const state = at(3, 3);
    for (const a of ["startEdit", "commitEdit", "cancelEdit"] as const) {
      expect(reduceNavigation(state, a, bounds)).toBe(state);
    }
  });

  it("does not throw on an empty grid", () => {
    const state = at(0, 0);
    const actions: GridKeyAction[] = [
      "moveUp", "moveDown", "moveLeft", "moveRight", "pageUp", "pageDown", "home", "end",
      "ctrlHome", "ctrlEnd", "extendUp", "extendDown", "extendLeft", "extendRight", "selectAll", "nextCell", "prevCell",
    ];
    for (const b of [{ rows: 0, cols: 0 }, { rows: 0, cols: 5 }, { rows: 5, cols: 0 }]) {
      for (const a of actions) expect(reduceNavigation(state, a, b)).toBe(state);
    }
  });

  it("pulls a state that fell outside the grid (rows deleted) back in", () => {
    expect(reduceNavigation(at(50, 50), "moveUp", bounds)).toEqual(at(18, 4));
  });

  it("keeps active and range inside the bounds for any action sequence", () => {
    const actions: GridKeyAction[] = [
      "moveUp", "moveDown", "moveLeft", "moveRight", "pageUp", "pageDown", "home", "end",
      "ctrlHome", "ctrlEnd", "extendUp", "extendDown", "extendLeft", "extendRight", "selectAll", "nextCell", "prevCell",
    ];
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 8 }),
        fc.array(fc.constantFrom(...actions), { maxLength: 40 }),
        (rows, cols, seq) => {
          const b = { rows, cols };
          let state = at(0, 0);
          for (const a of seq) {
            state = reduceNavigation(state, a, b);
            for (const c of [state.active, state.range.anchor, state.range.focus]) {
              expect(clampAddress(c, b)).toEqual(c);
            }
            expect(isCellInRange(state.range, state.active)).toBe(true);
          }
        },
      ),
    );
  });
});
