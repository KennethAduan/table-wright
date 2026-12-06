import { describe, expect, it } from "vitest";
import { IDLE, pendingCommit, reduceEdit, type EditState } from "./reduce-edit";

const cell = { row: 2, col: 1 };
const editing = (draft: unknown, initial: unknown = "old"): EditState => ({ status: "editing", cell, draft, initial });

describe("reduceEdit", () => {
  it("starts with the current value as the draft", () => {
    expect(reduceEdit(IDLE, { type: "start", cell, value: "old" })).toEqual(editing("old"));
  });

  it("starts with a typed character that replaces the value", () => {
    expect(reduceEdit(IDLE, { type: "start", cell, value: "old", seed: "x" })).toEqual(editing("x", "old"));
    expect(reduceEdit(IDLE, { type: "start", cell, value: "old", seed: "" })).toEqual(editing("", "old"));
  });

  it("changes the draft only while editing", () => {
    expect(reduceEdit(editing("old"), { type: "change", draft: "new" })).toEqual(editing("new"));
    expect(reduceEdit(IDLE, { type: "change", draft: "new" })).toBe(IDLE);
  });

  it("ignores start while already editing", () => {
    const state = editing("draft");
    expect(reduceEdit(state, { type: "start", cell: { row: 0, col: 0 }, value: "other" })).toBe(state);
  });

  it("goes idle on commit and cancel", () => {
    expect(reduceEdit(editing("new"), { type: "commit" })).toBe(IDLE);
    expect(reduceEdit(editing("new"), { type: "cancel" })).toBe(IDLE);
    expect(reduceEdit(IDLE, { type: "cancel" })).toBe(IDLE);
  });

  it("does not change the state it was given", () => {
    const state = editing("old");
    reduceEdit(state, { type: "change", draft: "new" });
    expect(state).toEqual(editing("old"));
  });
});

describe("pendingCommit", () => {
  it("gives the cell and the draft", () => {
    expect(pendingCommit(editing(42))).toEqual({ cell, value: 42 });
  });

  it("is null when idle", () => {
    expect(pendingCommit(IDLE)).toBeNull();
  });
});
