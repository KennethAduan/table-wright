import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clampAddress, isCellInRange, normalizeRange, selectAllRange } from "./range";

const addr = fc.record({ row: fc.integer({ min: -50, max: 50 }), col: fc.integer({ min: -50, max: 50 }) });

describe("normalizeRange", () => {
  it("orders the edges whichever corner the anchor is", () => {
    const edges = { top: 1, left: 0, bottom: 4, right: 2 };
    expect(normalizeRange({ anchor: { row: 4, col: 2 }, focus: { row: 1, col: 0 } })).toEqual(edges);
    expect(normalizeRange({ anchor: { row: 1, col: 2 }, focus: { row: 4, col: 0 } })).toEqual(edges);
  });

  it("is the same for a swapped anchor and focus", () => {
    fc.assert(
      fc.property(addr, addr, (a, b) => {
        expect(normalizeRange({ anchor: a, focus: b })).toEqual(normalizeRange({ anchor: b, focus: a }));
      }),
    );
  });
});

describe("isCellInRange", () => {
  const range = { anchor: { row: 3, col: 3 }, focus: { row: 1, col: 1 } };
  it("includes the edges and excludes outside cells", () => {
    expect(isCellInRange(range, { row: 1, col: 3 })).toBe(true);
    expect(isCellInRange(range, { row: 2, col: 2 })).toBe(true);
    expect(isCellInRange(range, { row: 0, col: 2 })).toBe(false);
    expect(isCellInRange(range, { row: 2, col: 4 })).toBe(false);
  });
});

describe("clampAddress", () => {
  it("pulls a cell into the grid", () => {
    expect(clampAddress({ row: 99, col: -1 }, { rows: 10, cols: 5 })).toEqual({ row: 9, col: 0 });
    expect(clampAddress({ row: 2, col: 3 }, { rows: 10, cols: 5 })).toEqual({ row: 2, col: 3 });
  });

  it("gives 0,0 for an empty grid", () => {
    expect(clampAddress({ row: 5, col: 5 }, { rows: 0, cols: 0 })).toEqual({ row: 0, col: 0 });
    expect(clampAddress({ row: 5, col: 5 }, { rows: 3, cols: 0 })).toEqual({ row: 2, col: 0 });
  });
});

describe("selectAllRange", () => {
  it("covers the whole grid", () => {
    expect(selectAllRange({ rows: 3, cols: 4 })).toEqual({ anchor: { row: 0, col: 0 }, focus: { row: 2, col: 3 } });
  });

  it("is null for an empty grid", () => {
    expect(selectAllRange({ rows: 0, cols: 4 })).toBeNull();
    expect(selectAllRange({ rows: 4, cols: 0 })).toBeNull();
  });
});
