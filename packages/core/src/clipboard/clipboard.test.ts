import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { placePaste } from "./paste";
import { fromTSV, toTSV } from "./tsv";

describe("toTSV", () => {
  it("joins cells with tabs and rows with newlines", () => {
    expect(toTSV([["a", "b"], ["c", "d"]])).toBe("a\tb\nc\td\n");
  });

  it("writes null and undefined as empty, Dates as ISO, the rest as strings", () => {
    const d = new Date("2026-01-02T03:04:05.000Z");
    expect(toTSV([[null, undefined, d, 1.5, true, new Date("nope")]])).toBe("\t\t2026-01-02T03:04:05.000Z\t1.5\ttrue\t\n");
  });

  it("quotes tabs, newlines and quotes and doubles inner quotes", () => {
    expect(toTSV([["a\tb", "c\nd", 'say "hi"', "e\rf"]])).toBe('"a\tb"\t"c\nd"\t"say ""hi"""\t"e\rf"\n');
  });

  it("is empty for no rows", () => {
    expect(toTSV([])).toBe("");
  });
});

describe("fromTSV", () => {
  it("splits on tabs and newlines, \\n or \\r\\n", () => {
    expect(fromTSV("a\tb\nc\td")).toEqual([["a", "b"], ["c", "d"]]);
    expect(fromTSV("a\tb\r\nc\td\r\n")).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("ignores exactly one trailing newline", () => {
    expect(fromTSV("a\n")).toEqual([["a"]]);
    expect(fromTSV("a\n\n")).toEqual([["a"], [""]]);
  });

  it("keeps empty cells and ragged rows", () => {
    expect(fromTSV("a\t\tb\nc")).toEqual([["a", "", "b"], ["c"]]);
    expect(fromTSV("a\t")).toEqual([["a", ""]]);
  });

  it("is one empty cell for empty text", () => {
    expect(fromTSV("")).toEqual([[""]]);
  });

  it("reads quoted cells with tabs, newlines and doubled quotes (Excel and Sheets)", () => {
    expect(fromTSV('"a\tb"\t"c\r\nd"\t"say ""hi"""\n"x"')).toEqual([["a\tb", "c\r\nd", 'say "hi"'], ["x"]]);
    expect(fromTSV('""\tb')).toEqual([["", "b"]]);
  });

  it("keeps a quote in the middle of a cell as text", () => {
    expect(fromTSV('5" pipe\tb"c')).toEqual([['5" pipe', 'b"c']]);
  });

  it("keeps a leading quote as text when no closing quote ends the cell", () => {
    expect(fromTSV('"abc')).toEqual([['"abc']]);
    expect(fromTSV('"abc\tdef')).toEqual([['"abc', "def"]]);
    expect(fromTSV('"First\tsecond\r\nthird\tfourth')).toEqual([['"First', "second"], ["third", "fourth"]]);
    expect(fromTSV('"a"b\tc')).toEqual([['"a"b', "c"]]);
  });

  it("still reads a quoted cell that ends the text or is followed by \\r\\n", () => {
    expect(fromTSV('"a\tb"')).toEqual([["a\tb"]]);
    expect(fromTSV('"a\nb"\r\nc')).toEqual([["a\nb"], ["c"]]);
  });
});

describe("round trip", () => {
  const unit = fc.constantFrom("a", "b", " ", "\t", "\n", "\r", "\r\n", '"', "é", "😀");
  const cell = fc.array(unit, { maxLength: 6 }).map((parts) => parts.join(""));
  const grid = fc.array(fc.array(cell, { minLength: 1, maxLength: 5 }), { minLength: 1, maxLength: 6 });

  it("fromTSV(toTSV(x)) is x", () => {
    fc.assert(fc.property(grid, (values) => { expect(fromTSV(toTSV(values))).toEqual(values); }));
  });

  it("holds for any string", () => {
    fc.assert(
      fc.property(fc.array(fc.array(fc.string({ unit: "binary" }), { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 4 }), (values) => {
        expect(fromTSV(toTSV(values))).toEqual(values);
      }),
    );
  });
});

describe("performance", () => {
  it("parses 1,000 x 10 well under 200 ms", () => {
    const values = Array.from({ length: 1000 }, (_, r) => Array.from({ length: 10 }, (_, c) => (c % 3 === 0 ? `r${r} "q"\tc${c}` : `r${r}c${c}`)));
    const text = toTSV(values);
    const start = Date.now();
    const parsed = fromTSV(text);
    const ms = Date.now() - start;
    expect(parsed).toEqual(values);
    expect(ms).toBeLessThan(200);
  });
});

describe("placePaste", () => {
  const bounds = { rows: 5, cols: 4 };
  const block = [["a", "b"], ["c", "d"]];

  it("writes the block from the target and gives the area", () => {
    expect(placePaste({ row: 1, col: 1 }, block, bounds)).toEqual({
      writes: [
        { row: 1, col: 1, value: "a" }, { row: 1, col: 2, value: "b" },
        { row: 2, col: 1, value: "c" }, { row: 2, col: 2, value: "d" },
      ],
      range: { anchor: { row: 1, col: 1 }, focus: { row: 2, col: 2 } },
    });
  });

  it("cuts off what falls outside the grid", () => {
    const placed = placePaste({ row: 4, col: 3 }, block, bounds);
    expect(placed?.writes).toEqual([{ row: 4, col: 3, value: "a" }]);
    expect(placed?.range).toEqual({ anchor: { row: 4, col: 3 }, focus: { row: 4, col: 3 } });
  });

  it("writes only the cells a short row has", () => {
    const placed = placePaste({ row: 0, col: 0 }, [["a", "b", "c"], ["d"]], bounds);
    expect(placed?.writes.map((w) => w.value)).toEqual(["a", "b", "c", "d"]);
    expect(placed?.range.focus).toEqual({ row: 1, col: 2 });
  });

  it("is null when nothing fits", () => {
    expect(placePaste({ row: 5, col: 0 }, block, bounds)).toBeNull();
    expect(placePaste({ row: 0, col: 0 }, block, { rows: 0, cols: 4 })).toBeNull();
    expect(placePaste({ row: -1, col: 0 }, block, bounds)).toBeNull();
    expect(placePaste({ row: 0, col: 0 }, [], bounds)).toBeNull();
  });
});
