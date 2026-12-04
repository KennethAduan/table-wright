import { describe, expect, it } from "vitest";
import { compareRows, sortRows } from "./compare-rows";
import { cycleSort } from "./cycle-sort";

type Row = Record<string, unknown>;
const get = (row: Row, col: string) => row[col];

describe("cycleSort", () => {
  it("cycles asc -> desc -> none", () => {
    const asc = cycleSort([], "a");
    expect(asc).toEqual([{ id: "a", desc: false }]);
    const desc = cycleSort(asc, "a");
    expect(desc).toEqual([{ id: "a", desc: true }]);
    expect(cycleSort(desc, "a")).toEqual([]);
  });

  it("replaces other columns without multi", () => {
    expect(cycleSort([{ id: "a", desc: false }], "b")).toEqual([{ id: "b", desc: false }]);
    expect(
      cycleSort([{ id: "a", desc: false }, { id: "b", desc: false }], "b"),
    ).toEqual([{ id: "b", desc: true }]);
  });

  it("keeps other columns and order with multi", () => {
    const base = [{ id: "a", desc: false }, { id: "b", desc: false }];
    expect(cycleSort(base, "c", true)).toEqual([...base, { id: "c", desc: false }]);
    expect(cycleSort(base, "a", true)).toEqual([{ id: "a", desc: true }, base[1]]);
    expect(cycleSort([{ id: "a", desc: true }, base[1]!], "a", true)).toEqual([base[1]]);
  });

  it("does not mutate its input", () => {
    const input = [{ id: "a", desc: false }];
    cycleSort(input, "a", true);
    expect(input).toEqual([{ id: "a", desc: false }]);
  });
});

describe("sortRows", () => {
  const rows: Row[] = [
    { id: 1, n: 3, s: "b" },
    { id: 2, n: null, s: "a" },
    { id: 3, n: 1, s: "b" },
    { id: 4, n: undefined, s: "a" },
    { id: 5, n: 3, s: "a" },
  ];
  const ids = (r: Row[]) => r.map((x) => x.id);

  it("sorts ascending and descending with nulls last in both", () => {
    expect(ids(sortRows(rows, [{ id: "n", desc: false }], get))).toEqual([3, 1, 5, 2, 4]);
    expect(ids(sortRows(rows, [{ id: "n", desc: true }], get))).toEqual([1, 5, 3, 2, 4]);
  });

  it("breaks ties with the next sort item", () => {
    const sort = [{ id: "s", desc: false }, { id: "n", desc: true }];
    expect(ids(sortRows(rows, sort, get))).toEqual([5, 2, 4, 1, 3]);
  });

  it("is stable and returns a copy", () => {
    const copy = [...rows];
    expect(ids(sortRows(rows, [], get))).toEqual([1, 2, 3, 4, 5]);
    expect(ids(sortRows(rows, [{ id: "s", desc: false }], get))).toEqual([2, 4, 5, 1, 3]);
    expect(rows).toEqual(copy);
  });

  it("sorts Dates, booleans and strings", () => {
    const d = (v: unknown) => [{ v }, { v: null }, { v: new Date(1) }].sort;
    void d;
    const dates = [{ v: new Date(2) }, { v: new Date(1) }];
    expect(sortRows(dates, [{ id: "v", desc: false }], get)[0]?.v).toEqual(new Date(1));
    const bools = [{ v: true }, { v: false }];
    expect(sortRows(bools, [{ id: "v", desc: false }], get)[0]?.v).toBe(false);
    const strs = [{ v: "b" }, { v: "a" }];
    expect(sortRows(strs, [{ id: "v", desc: false }], get)[0]?.v).toBe("a");
  });

  it("compareRows returns 0 for no sort", () => {
    expect(compareRows<Row>([], get)({ a: 1 }, { a: 2 })).toBe(0);
  });

  it("mixed types sort the same from any starting order", () => {
    const base = [2, 10, "15"];
    const expected = [2, 10, "15"];
    for (let i = 0; i < base.length; i++) {
      const rotated = [...base.slice(i), ...base.slice(0, i)].map((v) => ({ v }));
      const sorted = sortRows(rotated, [{ id: "v", desc: false }], get).map((r) => r.v);
      expect(sorted).toEqual(expected);
    }
  });

  it("equal infinities tie and fall through to the next sort key", () => {
    const inf = [{ a: Infinity, b: 2 }, { a: Infinity, b: 1 }, { a: -Infinity, b: 3 }];
    const sort = [{ id: "a", desc: false }, { id: "b", desc: false }];
    expect(sortRows(inf, sort, get).map((r) => r.b)).toEqual([3, 1, 2]);
    expect(compareRows([{ id: "a", desc: false }], get)(inf[0]!, inf[1]!)).toBe(0);
  });
});

describe("unsupported cell values", () => {
  it("sorts objects last instead of throwing", () => {
    const rows = [{ v: { toString: 5 } }, { v: "x" }];
    expect(sortRows(rows, [{ id: "v", desc: false }], get).map((r) => r.v)).toEqual(["x", rows[0]!.v]);
  });
});
