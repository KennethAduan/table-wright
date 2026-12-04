import { describe, expect, it } from "vitest";
import { evaluate } from "./evaluate";
import { operatorsFor } from "./operators";
import { FILTER_OPERATORS, type FilterModel, type FilterOperator } from "./types";

type Row = Record<string, unknown>;
const get = (row: Row, col: string) => row[col];
const rule = (operator: FilterOperator, value?: unknown, column = "v") => ({
  id: operator, column, operator, value,
});
const test = (row: Row, operator: FilterOperator, value?: unknown) =>
  evaluate(row, { join: "and", rules: [rule(operator, value)] }, get);

describe("operatorsFor", () => {
  it("returns only known operators and a fresh array", () => {
    for (const kind of ["text", "number", "date", "enum", "boolean"] as const) {
      expect(operatorsFor(kind).every((op) => FILTER_OPERATORS.includes(op))).toBe(true);
    }
    operatorsFor("text").pop();
    expect(operatorsFor("text")).toContain("isNotEmpty");
  });

  it("offers between only for ordered kinds and in/notIn only for enum", () => {
    expect(operatorsFor("number")).toContain("between");
    expect(operatorsFor("date")).toContain("between");
    expect(operatorsFor("text")).not.toContain("between");
    expect(operatorsFor("enum")).toContain("in");
    expect(operatorsFor("enum")).toContain("notIn");
    expect(operatorsFor("number")).not.toContain("in");
  });
});

describe("evaluate operators", () => {
  it("eq / neq", () => {
    expect(test({ v: "a" }, "eq", "a")).toBe(true);
    expect(test({ v: "a" }, "eq", "b")).toBe(false);
    expect(test({ v: 1 }, "eq", "1")).toBe(false);
    expect(test({ v: true }, "eq", true)).toBe(true);
    expect(test({ v: "a" }, "neq", "b")).toBe(true);
    expect(test({ v: null }, "neq", "b")).toBe(true);
    expect(test({ v: "a" }, "neq", "a")).toBe(false);
  });

  it("contains / notContains ignore case and treat empty as no match", () => {
    expect(test({ v: "Hello World" }, "contains", "lo wo")).toBe(true);
    expect(test({ v: "Hello" }, "contains", "xyz")).toBe(false);
    expect(test({ v: null }, "contains", "a")).toBe(false);
    expect(test({ v: "Hello" }, "notContains", "xyz")).toBe(true);
    expect(test({ v: "Hello" }, "notContains", "ELL")).toBe(false);
    expect(test({ v: undefined }, "notContains", "a")).toBe(true);
  });

  it("lt / lte / gt / gte", () => {
    expect(test({ v: 5 }, "lt", 6)).toBe(true);
    expect(test({ v: 6 }, "lt", 6)).toBe(false);
    expect(test({ v: 6 }, "lte", 6)).toBe(true);
    expect(test({ v: 7 }, "gt", 6)).toBe(true);
    expect(test({ v: 6 }, "gt", 6)).toBe(false);
    expect(test({ v: 6 }, "gte", 6)).toBe(true);
  });

  it("comparisons never match null, NaN or mixed types", () => {
    for (const op of ["lt", "lte", "gt", "gte"] as const) {
      expect(test({ v: null }, op, 1)).toBe(false);
      expect(test({ v: Number.NaN }, op, 1)).toBe(false);
      expect(test({ v: "a" }, op, 1)).toBe(false);
    }
  });

  it("between is inclusive and needs a two-item range", () => {
    expect(test({ v: 5 }, "between", [1, 5])).toBe(true);
    expect(test({ v: 1 }, "between", [1, 5])).toBe(true);
    expect(test({ v: 6 }, "between", [1, 5])).toBe(false);
    expect(test({ v: null }, "between", [1, 5])).toBe(false);
    expect(test({ v: 3 }, "between", [1])).toBe(false);
    expect(test({ v: 3 }, "between", 3)).toBe(false);
  });

  it("compares Dates with Dates and ISO strings", () => {
    const d = new Date("2026-06-15T00:00:00Z");
    expect(test({ v: d }, "gt", "2026-01-01T00:00:00Z")).toBe(true);
    expect(test({ v: d }, "eq", "2026-06-15T00:00:00Z")).toBe(true);
    expect(test({ v: d }, "between", [new Date("2026-06-01"), new Date("2026-06-30")])).toBe(true);
    expect(test({ v: d }, "lt", new Date("2026-06-01"))).toBe(false);
    expect(test({ v: new Date("nope") }, "gt", d)).toBe(false);
  });

  it("compares Date rows by time, not by ISO string order", () => {
    const row = { v: new Date("2026-01-01T00:00:00.100Z") };
    expect(test(row, "gt", "2026-01-01T00:00:00Z")).toBe(true);
    expect(test({ v: new Date("2026-01-01T00:00:00Z") }, "lt", "2026-01-01T00:00:00.100Z")).toBe(true);
    expect(test(row, "in", ["2026-01-01T00:00:00.100Z"])).toBe(true);
  });

  it("an invalid date operand makes the rule false", () => {
    const row = { v: new Date("2026-01-01T00:00:00Z") };
    for (const op of ["eq", "neq", "gt", "lte"] as const) expect(test(row, op, "garbage")).toBe(false);
    expect(test(row, "notIn", ["garbage"])).toBe(false);
    expect(test(row, "between", ["2025-01-01", "garbage"])).toBe(false);
  });

  it("a value of the wrong shape returns false instead of throwing", () => {
    expect(test({ v: "abc" }, "contains", { toString: 5 })).toBe(false);
    expect(test({ v: "abc" }, "notContains", { toString: 5 })).toBe(false);
    expect(test({ v: "open" }, "notIn", "open")).toBe(false);
    expect(test({ v: "open" }, "in", "open")).toBe(false);
    expect(test({ v: 1 }, "eq", { a: 1 })).toBe(false);
  });

  it("in / notIn", () => {
    expect(test({ v: "open" }, "in", ["open", "done"])).toBe(true);
    expect(test({ v: "late" }, "in", ["open", "done"])).toBe(false);
    expect(test({ v: "open" }, "in", "open")).toBe(false);
    expect(test({ v: "late" }, "notIn", ["open", "done"])).toBe(true);
    expect(test({ v: "open" }, "notIn", ["open"])).toBe(false);
    expect(test({ v: null }, "notIn", ["open"])).toBe(true);
  });

  it("isEmpty / isNotEmpty", () => {
    for (const empty of [null, undefined, "", []]) {
      expect(test({ v: empty }, "isEmpty")).toBe(true);
      expect(test({ v: empty }, "isNotEmpty")).toBe(false);
    }
    for (const full of [0, false, "x", [1]]) {
      expect(test({ v: full }, "isEmpty")).toBe(false);
      expect(test({ v: full }, "isNotEmpty")).toBe(true);
    }
  });
});

describe("evaluate model", () => {
  const row = { a: 1, b: "x" };
  const rules = [rule("eq", 1, "a"), rule("eq", "nope", "b")];

  it("empty rules match every row in both joins", () => {
    expect(evaluate(row, { join: "and", rules: [] }, get)).toBe(true);
    expect(evaluate(row, { join: "or", rules: [] }, get)).toBe(true);
  });

  it("and needs every rule, or needs one", () => {
    const and: FilterModel = { join: "and", rules };
    expect(evaluate(row, and, get)).toBe(false);
    expect(evaluate(row, { ...and, join: "or" }, get)).toBe(true);
    expect(evaluate(row, { join: "and", rules: [rules[0]!] }, get)).toBe(true);
  });
});

describe("operand edge cases", () => {
  it("rejects bad array items, NaN and non-date operands on dates", () => {
    const d = { v: new Date(0) };
    expect(() => test(d, "between", [0, { toString: 5 }])).not.toThrow();
    expect(test(d, "between", [0, { toString: 5 }])).toBe(false);
    expect(test(d, "in", [null])).toBe(false);
    expect(test(d, "eq", true)).toBe(false);
    expect(test({ v: 1 }, "neq", NaN)).toBe(false);
  });

  it("NaN and invalid Date rows act like missing values", () => {
    expect(test({ v: NaN }, "neq", 10)).toBe(true);
    expect(test({ v: NaN }, "eq", 10)).toBe(false);
    expect(test({ v: new Date(NaN) }, "neq", "2026-01-01")).toBe(true);
    expect(test({ v: new Date(NaN) }, "eq", "2026-01-01")).toBe(false);
  });
});

describe("codex round 3", () => {
  it("contains never throws on an object cell", () => {
    expect(test({ v: { toString: 5 } }, "contains", "x")).toBe(false);
    expect(test({ v: { toString: 5 } }, "notContains", "x")).toBe(true);
  });

  it("rejects Infinity and sparse array operands", () => {
    expect(test({ v: 1 }, "lt", Infinity)).toBe(false);
    expect(test({ v: 1 }, "notIn", new Array(1))).toBe(false);
  });
});
