import { act, createEvent, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as ariaGrid from "./aria/data-grid";
import * as baseGrid from "./base/data-grid";
import * as radixGrid from "./radix/data-grid";
import { parseDraft, parseText, toText } from "./edit-value";
import { useDataGrid, type CellEdit, type DataGridColumnDef, type RowRef } from "./use-data-grid";

// jsdom has no `inert`. Chrome ignores `focus()` on an inert element, and React Aria's popover makes the rest of the
// page inert until a passive effect lifts it. Hoisted: React Aria reads `'inert' in HTMLElement.prototype` on import.
vi.hoisted(() => {
  Object.defineProperty(HTMLElement.prototype, "inert", {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute("inert");
    },
    set(this: HTMLElement, value: boolean) {
      this.toggleAttribute("inert", Boolean(value));
    },
  });
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
    if (!this.closest("[inert]")) focus.call(this, options);
  };
});

const ROWS = 100_000;
const COLS = 50;
// Cell (r, c) shows r * 1000 + c.
interface Row { n: number }
const numberId = (row: Row) => String(row.n);
const idOf = (row: { id: number }) => String(row.id);

interface GridProps {
  rows?: number;
  cols?: number;
  size?: number;
  cell?: () => ReactNode;
}

// Every base must pass the same suite: same names, same props, same behavior.
const grids = { base: baseGrid, radix: radixGrid, aria: ariaGrid };

// jsdom has no layout: give every element a 450 x 396 px client box, so the grid sees a viewport
// of 10 body rows (36 px each, plus the header row) and 4.5 columns.
const sizes = { clientWidth: 450, clientHeight: 396 };
const saved = Object.fromEntries(
  Object.keys(sizes).map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)]),
);
// jsdom has no Element.scrollTo: record where the grid asks to scroll, like a real scroller would.
// jsdom has no layout either, so the offsets stay 0: count the calls as well.
let scrolls = 0;
const scrollTo = function (this: HTMLElement, o?: ScrollToOptions | number) {
  const pos = typeof o === "object" ? o : {};
  scrolls += 1;
  for (const [k, v] of [["scrollTop", pos.top], ["scrollLeft", pos.left]] as const) {
    if (v !== undefined) Object.defineProperty(this, k, { configurable: true, writable: true, value: v });
  }
};
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, writable: true, value: scrollTo });
  for (const [k, v] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
  }
});
afterAll(() => {
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollTo;
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(HTMLElement.prototype, k, d);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[k];
  }
});

const cells = () => screen.getAllByRole("gridcell");
/** "row,col" (1-based, header is row 1) of an element, read from the ARIA indexes. */
const at = (cell: Element) =>
  `${cell.closest("[role=row]")?.getAttribute("aria-rowindex")},${cell.getAttribute("aria-colindex")}`;
const tabStops = () => cells().filter((c) => c.tabIndex === 0);
const selected = () => cells().filter((c) => c.getAttribute("aria-selected") === "true").map(at);
const cell = (row: number, col: number) =>
  cells().find((c) => at(c) === `${row},${col}`) as HTMLElement;

describe.each(Object.entries(grids))("DataGrid (%s)", (base, { DataGrid }) => {
  function Grid({ rows = ROWS, cols = COLS, size = 100, cell }: GridProps) {
    const data = useMemo(() => Array.from({ length: rows }, (_, n) => ({ n })), [rows]);
    const columns = useMemo<DataGridColumnDef<Row>[]>(
      () =>
        Array.from({ length: cols }, (_, c) => ({
          id: `c${c}`,
          header: `Col ${c}`,
          size,
          accessorFn: (row: Row) => row.n * 1000 + c,
          ...(cell && { cell }),
        })),
      [cols, size, cell],
    );
    const grid = useDataGrid({ data, columns, getRowId: numberId });
    return <DataGrid grid={grid} label="Numbers" />;
  }

  it("follows the WAI-ARIA grid pattern", () => {
    render(<Grid />);
    const grid = screen.getByRole("grid", { name: "Numbers" });
    expect(grid).toHaveAttribute("aria-rowcount", String(ROWS + 1));
    expect(grid).toHaveAttribute("aria-colcount", String(COLS));
    const headers = screen.getAllByRole("columnheader");
    expect(headers[0]).toHaveTextContent("Col 0");
    expect(headers[0]).toHaveAttribute("aria-colindex", "1");
    const rows = screen.getAllByRole("row");
    expect(rows[0]).toHaveAttribute("aria-rowindex", "1");
    expect(rows[1]).toHaveAttribute("aria-rowindex", "2");
    expect(cell(2, 1)).toHaveTextContent("0");
    expect(cell(3, 2)).toHaveTextContent("1001");
    expect(cell(2, 1)).toHaveAttribute("aria-readonly", "true");
  });

  it("renders a window of rows and columns, not 100k x 50", () => {
    render(<Grid />);
    expect(screen.getAllByRole("row").length).toBeLessThan(25);
    expect(screen.getAllByRole("columnheader").length).toBeLessThan(10);
    expect(cells().length).toBeLessThan(250);
  });

  it("has one tab stop: the active cell", () => {
    render(<Grid />);
    expect(tabStops().map(at)).toEqual(["2,1"]);
    expect(cell(2, 1)).toHaveAttribute("data-active");
    expect(cell(2, 1)).toHaveAttribute("aria-selected", "true");
  });

  it("moves with the arrow keys and focuses the active cell", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    await user.click(cell(2, 1));
    expect(cell(2, 1)).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
    expect(cell(4, 2)).toHaveFocus();
    expect(tabStops().map(at)).toEqual(["4,2"]);
    expect(selected()).toEqual(["4,2"]);
    await user.keyboard("{ArrowUp}{ArrowLeft}");
    expect(cell(3, 1)).toHaveFocus();
  });

  it("extends the range with Shift+arrows and keeps the active cell", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    await user.click(cell(3, 2));
    await user.keyboard("{Shift>}{ArrowDown}{ArrowRight}{/Shift}");
    expect(selected().sort()).toEqual(["3,2", "3,3", "4,2", "4,3"]);
    expect(tabStops().map(at)).toEqual(["3,2"]);
    expect(cell(3, 2)).toHaveFocus();
    expect(cell(3, 2)).toHaveAttribute("data-range-edge", "top left");
    expect(cell(4, 3)).toHaveAttribute("data-range-edge", "bottom right");
    await user.keyboard("{ArrowRight}");
    expect(selected()).toEqual(["3,3"]);
  });

  it("jumps with Home, End, Ctrl+Home, Ctrl+End and pages", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    await user.click(cell(5, 3));
    // Column 50 is far outside the window: the active cell is still rendered and focused.
    await user.keyboard("{End}");
    expect(cell(5, COLS)).toHaveFocus();
    expect(screen.getAllByRole("columnheader").length).toBeLessThan(10);
    await user.keyboard("{Home}");
    expect(cell(5, 1)).toHaveFocus();
    await user.keyboard("{Control>}{End}{/Control}");
    expect(cell(ROWS + 1, COLS)).toHaveFocus();
    expect(screen.getAllByRole("row").length).toBeLessThan(25);
    await user.keyboard("{Control>}{Home}{/Control}");
    expect(cell(2, 1)).toHaveFocus();
    await user.keyboard("{PageDown}");
    expect(cell(12, 1)).toHaveFocus(); // 10 visible body rows
    await user.keyboard("{PageUp}");
    expect(cell(2, 1)).toHaveFocus();
  });

  it("selects every rendered cell with Ctrl+A", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    await user.click(cell(2, 1));
    expect(selected()).toEqual(["2,1"]);
    await user.keyboard("{Control>}a{/Control}");
    expect(cells().length).toBeGreaterThan(1);
    expect(selected()).toHaveLength(cells().length);
    expect(tabStops().map(at)).toEqual(["2,1"]);
  });

  it("clicks to activate and Shift+clicks to extend", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    await user.click(cell(4, 2));
    expect(tabStops().map(at)).toEqual(["4,2"]);
    await user.keyboard("{Shift>}");
    await user.click(cell(6, 3));
    await user.keyboard("{/Shift}");
    expect(selected()).toHaveLength(6);
    expect(tabStops().map(at)).toEqual(["4,2"]);
    expect(cell(4, 2)).toHaveFocus();
  });

  it("Select All only updates the range: no scroll, focus stays", async () => {
    const user = userEvent.setup();
    render(<Grid />);
    const grid = screen.getByRole("grid");
    await user.click(cell(2, 1));
    await user.keyboard("{PageDown}{PageDown}{ArrowRight}{ArrowRight}");
    const focused = document.activeElement as HTMLElement;
    expect(scrolls).toBeGreaterThan(0);
    for (const mod of ["Control", "Meta"]) {
      // Start each modifier from a single selection, so Select All has a range to expand.
      await user.click(focused);
      expect(selected()).toHaveLength(1);
      const { scrollTop, scrollLeft } = grid;
      const before = scrolls;
      await user.keyboard(`{${mod}>}a{/${mod}}`);
      expect(selected().length).toBeGreaterThan(1);
      expect(grid.scrollTop).toBe(scrollTop);
      expect(grid.scrollLeft).toBe(scrollLeft);
      expect(scrolls).toBe(before);
      expect(document.activeElement).toBe(focused);
    }
    expect(focused).toHaveAttribute("data-active");
  });

  it("keeps a tab stop and focus when the data shrinks under the active cell", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Grid />);
    await user.click(cell(2, 1));
    await user.keyboard("{Control>}{End}{/Control}");
    expect(cell(ROWS + 1, COLS)).toHaveFocus();
    rerender(<Grid rows={5} cols={3} />);
    expect(tabStops().map(at)).toEqual(["6,3"]);
    expect(cell(6, 3)).toHaveFocus();
    expect(selected()).toEqual(["6,3"]);
  });

  it("does not take focus when the grid did not own it", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <button>outside</button>
        <Grid />
      </>,
    );
    await user.click(cell(4, 2));
    await user.click(screen.getByRole("button", { name: "outside" }));
    rerender(
      <>
        <button>outside</button>
        <Grid rows={2} cols={2} />
      </>,
    );
    expect(screen.getByRole("button", { name: "outside" })).toHaveFocus();
    expect(tabStops().map(at)).toEqual(["3,2"]);
  });

  it("applies new column sizes when the column count stays the same", () => {
    const { rerender } = render(<Grid cols={10} size={100} />);
    expect(screen.getAllByRole("columnheader")[1]).toHaveStyle({ "--dg-x": "100px", "--dg-w": "100px" });
    rerender(<Grid cols={10} size={175} />);
    expect(screen.getAllByRole("columnheader")[1]).toHaveStyle({ "--dg-x": "175px", "--dg-w": "175px" });
    expect(cell(2, 2)).toHaveStyle({ "--dg-x": "175px", "--dg-w": "175px" });
  });

  it("shows a named empty state with no columns", () => {
    render(<Grid cols={0} />);
    expect(screen.getByRole("group", { name: "Numbers" })).toHaveTextContent("No columns");
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryAllByRole("row")).toHaveLength(0);
  });

  it("shows No rows outside the grid rows when there are no rows", () => {
    render(<Grid rows={0} />);
    const grid = screen.getByRole("grid", { name: "Numbers" });
    expect(grid).toHaveAttribute("aria-rowcount", "1");
    expect(screen.getAllByRole("row")).toHaveLength(1);
    expect(grid.querySelectorAll("[role=rowgroup]")).toHaveLength(1);
    const message = screen.getByText("No rows");
    expect(grid.contains(message)).toBe(false);
  });

  it("ignores Alt+key and keys already handled by a child", async () => {
    const user = userEvent.setup();
    // No tabindex or role: only `defaultPrevented` can make the grid ignore the key.
    render(<Grid cell={() => <span data-testid="own" onKeyDown={(e) => e.preventDefault()} />} />);
    await user.click(cell(3, 2));
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(tabStops().map(at)).toEqual(["3,2"]);
    fireEvent.keyDown(screen.getAllByTestId("own")[0] as HTMLElement, { key: "ArrowDown" });
    expect(tabStops().map(at)).toEqual(["3,2"]);
  });

  it("leaves keys and clicks to interactive controls inside a cell", async () => {
    const user = userEvent.setup();
    render(<Grid cell={() => <input aria-label="edit" />} />);
    await user.click(cell(3, 2));
    const input = cell(5, 4).querySelector("input") as HTMLInputElement;
    await user.click(input);
    expect(tabStops().map(at)).toEqual(["3,2"]);
    expect(input).toHaveFocus();
    await user.keyboard("ab{Home}{ArrowRight}{Shift>}{ArrowDown}{/Shift}");
    expect(tabStops().map(at)).toEqual(["3,2"]);
    expect(selected()).toEqual(["3,2"]);
    expect(input).toHaveFocus();
    // A click on the cell itself still works.
    fireEvent.click(cell(5, 4));
    expect(tabStops().map(at)).toEqual(["5,4"]);
  });

  it("is left-to-right", () => {
    render(<Grid />);
    expect(screen.getByRole("grid")).toHaveAttribute("dir", "ltr");
  });

  it("re-renders only the cells whose state changed", async () => {
    const user = userEvent.setup();
    let renders = 0;
    const counted = () => {
      renders += 1;
      return "x";
    };
    render(<Grid cell={counted} />);
    await user.click(cell(2, 1));
    renders = 0;
    await user.keyboard("{ArrowRight}");
    // The old and the new active cell.
    expect(renders).toBe(2);
    renders = 0;
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    // The active cell (it gets a range edge) and the cell the range grew to.
    expect(renders).toBe(2);
  });

  it("shows new values when only a column's accessor changes", () => {
    const data = [{ a: "a1", b: "b1" }, { a: "a2", b: "b2" }];
    const Swap = ({ field }: { field: "a" | "b" }) => {
      const columns = useMemo<DataGridColumnDef<(typeof data)[number]>[]>(
        () => [{ id: "v", header: field, accessorFn: (row) => row[field] }],
        [field],
      );
      return <DataGrid grid={useDataGrid({ data, columns })} />;
    };
    const { rerender } = render(<Swap field="a" />);
    expect(cell(2, 1)).toHaveTextContent("a1");
    rerender(<Swap field="b" />);
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("b");
    expect(cell(2, 1)).toHaveTextContent("b1");
    expect(cell(3, 1)).toHaveTextContent("b2");
  });

  describe("focus ownership", () => {
    const App = ({ rows }: { rows: number }) => (
      <>
        <button>outside</button>
        <Grid rows={rows} cols={3} />
      </>
    );

    it("does not pull focus back when focus left the grid in the same turn as a shrink", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<App rows={20} />);
      await user.click(cell(6, 2));
      const outside = screen.getByRole("button", { name: "outside" });
      act(() => {
        outside.focus();
        rerender(<App rows={2} />);
      });
      expect(outside).toHaveFocus();
    });

    it("keeps ownership when focus leaves and returns before any timer fires", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<App rows={20} />);
      await user.click(cell(6, 2));
      screen.getByRole("button", { name: "outside" }).focus();
      cell(6, 2).focus();
      await new Promise((resolve) => setTimeout(resolve, 20));
      rerender(<App rows={3} />);
      expect(cell(4, 2)).toHaveFocus();
    });

    it("lets go when the user blurs to the page", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<App rows={20} />);
      // A cell that survives the shrink: only a removed cell counts as "removed".
      await user.click(cell(3, 2));
      act(() => (document.activeElement as HTMLElement).blur());
      rerender(<App rows={3} />);
      expect(document.body).toHaveFocus();
    });
  });

  describe("index-based active cell", () => {
    const columns: DataGridColumnDef<Row>[] = [{ id: "n", header: "N", accessorFn: (row) => row.n }];
    const Keyed = ({ ids }: { ids: number[] }) => {
      const data = useMemo(() => ids.map((n) => ({ n })), [ids]);
      return <DataGrid grid={useDataGrid({ data, columns, getRowId: numberId })} />;
    };
    const ten = Array.from({ length: 10 }, (_, n) => n);
    /** The one tab stop is the focused element: the active cell and DOM focus agree. */
    const expectFocusOnActive = (position: string) => {
      expect(tabStops().map(at)).toEqual([position]);
      expect(document.activeElement).toBe(tabStops()[0]);
    };

    it("keeps the active index when an earlier row is removed: the cell shows the next record", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={[0, 1, 2, 3]} />);
      await user.click(cell(3, 1));
      expect(cell(3, 1)).toHaveTextContent("1");
      rerender(<Keyed ids={[1, 2, 3]} />);
      expectFocusOnActive("3,1");
      expect(cell(3, 1)).toHaveTextContent("2");
    });

    it("keeps focus and the active cell on one element when the focused record moves to the end", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={[0, 1, 2, 3]} />);
      await user.click(cell(3, 1));
      rerender(<Keyed ids={[0, 2, 3, 1]} />);
      expectFocusOnActive("3,1");
      expect(cell(3, 1)).toHaveTextContent("2");
    });

    it("agrees on the active cell when a key press and a same-order data refresh share one batch", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={[0, 1, 2, 3]} />);
      await user.click(cell(2, 1));
      act(() => {
        fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
        rerender(<Keyed ids={[0, 1, 2, 3]} />);
      });
      expectFocusOnActive("3,1");
    });

    it("clamps a range to the bounds only: an endpoint out of bounds moves, one inside stays", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={ten} />);
      await user.click(cell(10, 1)); // row index 8
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}"); // range rows 8-9, active row 8
      expect(selected()).toEqual(["10,1", "11,1"]);
      rerender(<Keyed ids={ten.slice(2)} />); // 8 rows: both endpoints out of bounds, both move to row 7
      expect(selected()).toEqual(["9,1"]);
      expectFocusOnActive("9,1");
      // Endpoints inside the new bounds are not touched.
      rerender(<Keyed ids={ten} />);
      await user.click(cell(4, 1));
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}"); // range rows 2-3
      rerender(<Keyed ids={ten.slice(2)} />);
      expect(selected()).toEqual(["4,1", "5,1"]);
      expectFocusOnActive("4,1");
    });
  });

  describe("review round 4", () => {
    const columns: DataGridColumnDef<Row>[] = [{ id: "n", header: "N", accessorFn: (row) => row.n }];
    const Keyed = ({ ids }: { ids: number[] }) => {
      const data = useMemo(() => ids.map((n) => ({ n })), [ids]);
      return <DataGrid grid={useDataGrid({ data, columns, getRowId: numberId })} />;
    };
    const ten = Array.from({ length: 10 }, (_, n) => n);

    it.each([
      ["Select All", "{Control>}a{/Control}"],
      ["Shift+Up", "{Shift>}{ArrowUp}{/Shift}"],
    ])("keeps the stored active cell through %s while the data is shorter", async (_name, keys) => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={ten} />);
      await user.click(cell(11, 1)); // row index 9
      rerender(<Keyed ids={ten.slice(5)} />); // 5 rows: shown clamped at row index 4
      expect(tabStops().map(at)).toEqual(["6,1"]);
      await user.keyboard(keys);
      rerender(<Keyed ids={ten} />);
      expect(tabStops().map(at)).toEqual(["11,1"]);
    });

    it("moves only the endpoint that falls out of bounds", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Keyed ids={ten} />);
      await user.click(cell(7, 1)); // row index 5
      await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}"); // range rows 5-7
      expect(selected()).toEqual(["7,1", "8,1", "9,1"]);
      rerender(<Keyed ids={ten.slice(3)} />); // 7 rows: focus 7 -> 6, anchor 5 stays
      expect(selected()).toEqual(["7,1", "8,1"]);
      rerender(<Keyed ids={ten} />); // the stored range comes back
      expect(selected()).toEqual(["7,1", "8,1", "9,1"]);
    });

    it("does not pull focus back when a click handler outside the grid moves focus away", async () => {
      const user = userEvent.setup();
      let button: HTMLButtonElement | null = null;
      render(
        <div onClick={() => button?.focus()}>
          <Keyed ids={ten} />
          <button ref={(b) => { button = b; }}>Outside</button>
        </div>,
      );
      await user.click(cell(3, 1));
      expect(document.activeElement).toBe(button);
    });

    it("ignores clicks from a control portaled out of a cell", async () => {
      const user = userEvent.setup();
      const Portaled = () => {
        const data = useMemo(() => [{ n: 0 }, { n: 1 }], []);
        const cols = useMemo<DataGridColumnDef<Row>[]>(
          () => [{ id: "n", header: "N", cell: (c) => createPortal(<button tabIndex={-1}>{`p${c.row.index}`}</button>, document.body) }],
          [],
        );
        return <DataGrid grid={useDataGrid({ data, columns: cols })} />;
      };
      render(<Portaled />);
      await user.click(cell(2, 1));
      const portaled = screen.getByRole("button", { name: "p1" });
      await user.click(portaled);
      expect(selected()).toEqual(["2,1"]);
      expect(document.activeElement).toBe(portaled);
    });
  });

  describe("widgets inside a cell", () => {
    // A role alone, a tabindex alone and a native `summary` must each keep the grid out of the way.
    const widgets = {
      "an ARIA role": () => <div role="slider" aria-valuenow={1} aria-valuemin={0} aria-valuemax={9} aria-label="w" />,
      "a tabindex": () => <div tabIndex={-1} aria-label="w" />,
      "a summary": () => (
        <details>
          <summary aria-label="w">x</summary>
        </details>
      ),
    };

    describe.each(Object.entries(widgets))("%s", (_name, widgetCell) => {
      const widget = () => within(cell(5, 4)).getByLabelText("w");

      it("leaves keys to the widget", () => {
        render(<Grid cell={widgetCell} />);
        fireEvent.click(cell(3, 2));
        fireEvent.keyDown(widget(), { key: "ArrowDown" });
        fireEvent.keyDown(widget(), { key: "ArrowRight", shiftKey: true });
        expect(tabStops().map(at)).toEqual(["3,2"]);
        expect(selected()).toEqual(["3,2"]);
      });

      it("leaves clicks to the widget", () => {
        render(<Grid cell={widgetCell} />);
        fireEvent.click(cell(3, 2));
        fireEvent.click(widget());
        expect(tabStops().map(at)).toEqual(["3,2"]);
        expect(selected()).toEqual(["3,2"]);
      });
    });
  });

  describe("cell editing", () => {
    interface Person { id: number; ro: string; name: string; qty: number | null; status: string; due: string; done: boolean }
    const people = (): Person[] =>
      ["Ada", "Grace", "Linus"].map((name, id) => ({ id, ro: `r${id}`, name, qty: id + 1, status: "open", due: "2026-01-02", done: false }));
    const personColumns: DataGridColumnDef<Person>[] = [
      { accessorKey: "ro", header: "RO", size: 100 },
      { accessorKey: "name", header: "Name", size: 100, meta: { editor: "text" } },
      { accessorKey: "qty", header: "Qty", size: 100, meta: { editor: "number" } },
      {
        accessorKey: "status",
        header: "Status",
        size: 100,
        meta: { editor: "select", options: [{ label: "Open", value: "open" }, { label: "Done", value: "done" }] },
      },
      { accessorKey: "due", header: "Due", size: 100, meta: { editor: "date" } },
      { accessorKey: "done", header: "Done", size: 100, meta: { editor: "checkbox" } },
    ];
    // Columns: 1 RO (read-only), 2 text, 3 number, 4 select, 5 date, 6 checkbox. Body rows start at 2.
    const [RO, TEXT, NUM, SELECT, DATE, CHECK] = [1, 2, 3, 4, 5, 6];

    function Editable({ onEdit }: { onEdit: (e: unknown) => void }) {
      const [data, setData] = useState(people);
      const grid = useDataGrid({
        data,
        columns: personColumns,
        getRowId: idOf,
        onCellsEdit: ([e]) => {
          if (!e) return;
          onEdit(e);
          setData((rows) => rows.map((r) => (r.id === (e.row as Person).id ? { ...r, [e.columnId]: e.value } : r)));
        },
      });
      return (
        <>
          <DataGrid grid={grid} label="People" />
          <button type="button">Outside</button>
        </>
      );
    }
    const setup = () => {
      const onEdit = vi.fn();
      render(<Editable onEdit={onEdit} />);
      return { onEdit, user: userEvent.setup() };
    };
    const editing = () => document.querySelectorAll("[data-editing]");
    const input = () => screen.getByRole("textbox") as HTMLInputElement;

    it("marks only the non-editable cells aria-readonly", () => {
      setup();
      expect(cell(2, RO)).toHaveAttribute("aria-readonly", "true");
      for (const col of [TEXT, NUM, SELECT, DATE, CHECK]) expect(cell(2, col)).not.toHaveAttribute("aria-readonly");
    });

    it.each([["Enter", "{Enter}"], ["F2", "{F2}"]])("starts editing with %s, with the current value", async (_k, key) => {
      const { user } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard(key);
      expect(cell(2, TEXT)).toHaveAttribute("data-editing", "true");
      expect(input()).toHaveValue("Ada");
      expect(input()).toHaveFocus();
    });

    it("starts editing by double click", async () => {
      const { user } = setup();
      await user.dblClick(cell(3, TEXT));
      expect(cell(3, TEXT)).toHaveAttribute("data-editing", "true");
      expect(input()).toHaveValue("Grace");
    });

    it("seeds a typed character: it replaces the value", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("Zed");
      expect(input()).toHaveValue("Zed");
      await user.keyboard("{Enter}");
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 0, columnId: "name", value: "Zed" }));
      expect(cell(2, TEXT)).toHaveTextContent("Zed");
    });

    it.each(["{Delete}", "{Backspace}"])("starts a cleared edit with %s", async (key) => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard(key);
      expect(input()).toHaveValue("");
      await user.keyboard("{Enter}");
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "name", value: "" }));
    });

    it("commits with Enter and moves down, Shift+Enter up", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(3, TEXT));
      await user.keyboard("x{Enter}");
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 1, value: "x" }));
      expect(editing()).toHaveLength(0);
      expect(cell(4, TEXT)).toHaveFocus();
      await user.keyboard("{Enter}{Shift>}{Enter}{/Shift}");
      expect(cell(3, TEXT)).toHaveFocus();
      expect(onEdit).toHaveBeenCalledTimes(1); // the unchanged commit writes nothing
    });

    it("commits with Tab and Shift+Tab and moves to the next and previous cell", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("a{Tab}");
      expect(cell(2, NUM)).toHaveFocus();
      await user.keyboard("9{Shift>}{Tab}{/Shift}");
      expect(cell(2, TEXT)).toHaveFocus();
      expect(onEdit.mock.calls.map(([e]) => (e as { value: unknown }).value)).toEqual(["a", 9]);
    });

    it("commits when another cell is clicked", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("q");
      await user.click(cell(4, TEXT));
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 0, value: "q" }));
      expect(editing()).toHaveLength(0);
      expect(cell(4, TEXT)).toHaveFocus();
      expect(selected()).toEqual(["4," + TEXT]);
    });

    it("commits when focus leaves the grid, and does not pull focus back", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("q");
      const outside = screen.getByRole("button", { name: "Outside" });
      await user.click(outside);
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ value: "q" }));
      expect(editing()).toHaveLength(0);
      expect(outside).toHaveFocus();
    });

    it("cancels with Escape: the value stays, nothing is written, focus is on the cell", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("{Enter}changed{Escape}");
      expect(onEdit).not.toHaveBeenCalled();
      expect(editing()).toHaveLength(0);
      expect(cell(2, TEXT)).toHaveTextContent("Ada");
      expect(cell(2, TEXT)).toHaveFocus();
    });

    it("returns DOM focus to the cell after a commit", async () => {
      const { user } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("x{Enter}");
      expect(cell(3, TEXT)).toHaveFocus();
      expect(tabStops().map(at)).toEqual(["3," + TEXT]);
    });

    it("leaves the arrow keys to the editor", async () => {
      const { user } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("{Enter}{ArrowDown}{ArrowRight}{Home}");
      expect(input()).toHaveFocus();
      expect(tabStops().map(at)).toEqual(["2," + TEXT]);
    });

    it("does not commit on Enter while an IME composes", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, TEXT));
      await user.keyboard("{Enter}");
      fireEvent.keyDown(input(), { key: "Enter", isComposing: true });
      fireEvent.keyDown(input(), { key: "Tab", isComposing: true });
      expect(editing()).toHaveLength(1);
      expect(onEdit).not.toHaveBeenCalled();
    });

    it("keeps one editor at a time", async () => {
      const { user, onEdit } = setup();
      await user.dblClick(cell(2, TEXT));
      await user.keyboard("x");
      await user.dblClick(cell(3, TEXT));
      expect(editing()).toHaveLength(1);
      expect(cell(3, TEXT)).toHaveAttribute("data-editing", "true");
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 0, value: "Adax" }));
    });

    it("parses numbers: empty is null, invalid text stays in the editor", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, NUM));
      await user.keyboard("1x");
      expect(input()).toHaveAttribute("aria-invalid", "true");
      await user.keyboard("{Enter}");
      expect(editing()).toHaveLength(1);
      expect(onEdit).not.toHaveBeenCalled();
      await user.keyboard("{Backspace}2.5{Enter}");
      expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ columnId: "qty", value: 12.5 }));
      await user.click(cell(3, NUM));
      await user.keyboard("{Delete}{Enter}");
      expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ rowIndex: 1, columnId: "qty", value: null }));
    });

    it("drops an invalid number when focus leaves", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, NUM));
      await user.keyboard("zz");
      await user.click(screen.getByRole("button", { name: "Outside" }));
      expect(onEdit).not.toHaveBeenCalled();
      expect(editing()).toHaveLength(0);
    });

    it("toggles a checkbox with Space, Enter or a double click, with no editor", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, CHECK));
      await user.keyboard(" ");
      expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ columnId: "done", value: true }));
      expect(cell(2, CHECK)).toHaveTextContent(/^Checked$/);
      expect(editing()).toHaveLength(0);
      expect(cell(2, CHECK)).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ value: false }));
      await user.dblClick(cell(2, CHECK));
      expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ value: true }));
    });

    it("edits a date as an ISO string", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, DATE));
      await user.keyboard("{Enter}");
      expect(cell(2, DATE).querySelector("input")).toHaveValue("2026-01-02");
      fireEvent.change(cell(2, DATE).querySelector("input") as HTMLElement, { target: { value: "2026-02-03" } });
      await user.keyboard("{Enter}");
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "due", value: "2026-02-03" }));
    });

    it("does not start a text edit when a character is typed on a select or date cell", async () => {
      const { user } = setup();
      await user.click(cell(2, DATE));
      await user.keyboard("a");
      expect(editing()).toHaveLength(0);
    });

    it("picks a select option from the portaled list: commit, focus back on the cell", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, SELECT));
      await user.keyboard("{Enter}");
      expect(editing()).toHaveLength(1); // the open popup hides the grid from the accessibility tree
      await user.click(await screen.findByRole("option", { name: "Done" }));
      expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "status", value: "done" }));
      await waitFor(() => expect(editing()).toHaveLength(0));
      expect(cell(2, SELECT)).toHaveTextContent("done");
      expect(cell(2, SELECT)).toHaveFocus();
    });

    it("cancels a select with Escape", async () => {
      const { user, onEdit } = setup();
      await user.click(cell(2, SELECT));
      await user.keyboard("{Enter}");
      await screen.findByRole("option", { name: "Done" });
      await user.keyboard("{Escape}");
      await waitFor(() => expect(editing()).toHaveLength(0));
      expect(onEdit).not.toHaveBeenCalled();
      expect(cell(2, SELECT)).toHaveFocus();
    });

    describe("review round 5", () => {
      // A grid whose data and columns the test changes from outside, without moving focus.
      const api = {
        setData: (() => {}) as (f: (rows: Person[]) => Person[]) => void,
        setColumns: (() => {}) as (c: DataGridColumnDef<Person>[]) => void,
        setButton: (() => {}) as (show: boolean) => void,
        setShown: (() => {}) as (show: boolean) => void,
        setOther: (() => {}) as (show: boolean) => void,
        reserveTab: false,
        hideOnTab: false,
        focusOutside: false,
        onClick: vi.fn(),
      };
      function Live({ onEdit, columns: initialColumns = personColumns }: { onEdit: (e: unknown) => void; columns?: DataGridColumnDef<Person>[] }) {
        const [data, setData] = useState(people);
        const [columns, setColumns] = useState(initialColumns);
        const [button, setButton] = useState(false);
        const [other, setOther] = useState(false);
        api.setOther = setOther;
        const outside = useRef<HTMLButtonElement>(null);
        api.setData = setData;
        api.setColumns = setColumns;
        api.setButton = setButton;
        const grid = useDataGrid({
          data,
          columns,
          getRowId: idOf,
          onCellsEdit: ([e]) => {
            if (!e) return;
            onEdit(e);
            if (api.focusOutside) outside.current?.focus();
            setData((rows) => rows.map((r) => (r.id === (e.row as Person).id ? { ...r, [e.columnId]: e.value } : r)));
          },
        });
        return (
          <div onKeyDownCapture={(e) => api.reserveTab && e.key === "Tab" && e.preventDefault()}>
            <DataGrid grid={grid} label="People" />
            <button type="button" ref={outside}>Outside</button>
            {button && <button type="button" autoFocus>Mounted</button>}
            {other && (
              <div role="grid" aria-label="Other">
                <div role="row">
                  <div role="gridcell" tabIndex={-1} autoFocus>Other cell</div>
                </div>
              </div>
            )}
          </div>
        );
      }
      // The parent that owns the grid (and its hook): `hideOnTab` closes it in the same update as a Tab.
      function Host(props: { onEdit: (e: unknown) => void; columns?: DataGridColumnDef<Person>[] }) {
        const [shown, setShown] = useState(true);
        api.setShown = setShown;
        return (
          <div onKeyDownCapture={(e) => api.hideOnTab && e.key === "Tab" && setShown(false)}>
            {shown && <Live {...props} />}
          </div>
        );
      }
      const live = (columns?: DataGridColumnDef<Person>[]) => {
        api.focusOutside = false;
        api.reserveTab = false;
        api.hideOnTab = false;
        api.onClick = vi.fn();
        const onEdit = vi.fn();
        render(<Host onEdit={onEdit} columns={columns} />);
        return { onEdit, user: userEvent.setup() };
      };
      const [ro, name, qty, ...rest] = personColumns as [DataGridColumnDef<Person>, DataGridColumnDef<Person>, DataGridColumnDef<Person>, ...DataGridColumnDef<Person>[]];
      const edit = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(cell(2, TEXT));
        await user.keyboard("{Enter}X");
        expect(input()).toHaveValue("AdaX");
      };

      it.each([
        ["reordered", (d: Person[]) => d.slice().reverse()],
        ["removed and replaced by a new record", (d: Person[]) => [{ ...d[1]!, id: 9, name: "Zed" }, ...d.slice(1)]],
      ])("cancels the edit when the row at the index is %s", async (_n, change) => {
        const { user, onEdit } = live();
        await edit(user);
        act(() => api.setData(change));
        expect(editing()).toHaveLength(0);
        await user.keyboard("{Enter}{Enter}"); // opens a new editor on the new record, commits it untouched
        expect(onEdit).not.toHaveBeenCalled();
        expect(screen.queryByText(/X/)).toBeNull();
      });

      it("cancels the edit when the column at the index changes", async () => {
        const { user, onEdit } = live();
        await edit(user);
        act(() => api.setColumns([ro, qty, name, ...rest]));
        expect(editing()).toHaveLength(0);
        await user.keyboard("{Enter}{Enter}");
        expect(onEdit).not.toHaveBeenCalled();
      });

      it("writes once when onCellsEdit moves focus outside, and does not pull focus back", async () => {
        const { user, onEdit } = live();
        api.focusOutside = true;
        await edit(user);
        await user.keyboard("{Enter}");
        expect(onEdit).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
      });

      describe("with a button in another cell", () => {
        const withButton: DataGridColumnDef<Person>[] = [
          { accessorKey: "ro", header: "RO", size: 100, cell: () => <button type="button" onClick={() => api.onClick()}>Go</button> },
          name,
          qty,
        ];
        it("commits the draft when focus enters the widget, and Enter then activates it", async () => {
          const { user, onEdit } = live(withButton);
          await edit(user);
          await user.click(within(cell(3, RO)).getByRole("button"));
          expect(onEdit).toHaveBeenCalledTimes(1);
          expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "name", value: "AdaX" }));
          expect(editing()).toHaveLength(0);
          await user.keyboard("{Enter}");
          expect(api.onClick).toHaveBeenCalledTimes(2);
          expect(onEdit).toHaveBeenCalledTimes(1);
        });
      });

      it.each([
        ["isComposing", { key: "a", isComposing: true }],
        ["keyCode 229", { key: "a", keyCode: 229 }],
        ["Process", { key: "Process", keyCode: 229 }],
      ])("does not open an editor on a composing keydown (%s)", async (_n, init) => {
        const { user } = live();
        await user.click(cell(2, TEXT));
        fireEvent.keyDown(cell(2, TEXT), init);
        expect(editing()).toHaveLength(0);
      });

      it("keeps a select option value verbatim", () => {
        expect(parseDraft("select", " padded ")).toEqual({ ok: true, value: " padded " });
        expect(parseDraft("select", "")).toEqual({ ok: true, value: null });
      });

      it("does not write when a number or date draft parses to the current value", async () => {
        const { user, onEdit } = live();
        await user.click(cell(2, NUM));
        await user.keyboard("{Enter}.0");
        expect(input()).toHaveValue("1.0");
        await user.keyboard("{Enter}");
        expect(onEdit).not.toHaveBeenCalled();
        await user.click(cell(2, NUM));
        await user.keyboard("{Enter}{Backspace}{Backspace}2{Enter}");
        expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "qty", value: 2 }));
      });

      it("gives checkbox cells an accessible state in both states", async () => {
        const { user } = live();
        expect(cell(2, CHECK)).toHaveTextContent("Not checked");
        expect(cell(2, CHECK).querySelector("svg")).toHaveAttribute("aria-hidden", "true");
        await user.click(cell(2, CHECK));
        await user.keyboard(" ");
        expect(cell(2, CHECK)).toHaveTextContent(/^Checked$/);
      });

      it.each([["Tab", "{Tab}", DATE], ["Shift+Tab", "{Shift>}{Tab}{/Shift}", NUM]])(
        "commits the select with %s and moves",
        async (_n, keys, target) => {
          const { user, onEdit } = live();
          await user.click(cell(2, SELECT));
          await user.keyboard("{Enter}");
          await waitFor(() => expect(screen.getByRole("option", { name: "Open" })).toHaveFocus());
          await user.keyboard("{ArrowDown}");
          await waitFor(() => expect(screen.getByRole("option", { name: "Done" })).toHaveFocus());
          await user.keyboard(keys);
          await waitFor(() => expect(editing()).toHaveLength(0));
          expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: "status", value: "done" }));
          expect(cell(2, target)).toHaveFocus();
        },
      );

      describe("review round 6", () => {
        // Lets the popups' own timers run: React Aria restores focus in a frame, Radix in a timeout.
        const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 60)));
        const mounted = () => screen.getByRole("button", { name: "Mounted" });
        const openSelect = async (user: ReturnType<typeof userEvent.setup>) => {
          await user.click(cell(2, SELECT));
          await user.keyboard("{Enter}");
          await screen.findByRole("listbox");
        };

        it("drops the edit when rows move in the same update that mounts an autofocus button", async () => {
          const { user, onEdit } = live();
          await edit(user);
          act(() => {
            api.setData((d) => d.slice().reverse());
            api.setButton(true);
          });
          expect(onEdit).not.toHaveBeenCalled();
          expect(editing()).toHaveLength(0);
          expect(mounted()).toHaveFocus();
        });

        it("drops the edit when columns swap in the same update that mounts an autofocus button", async () => {
          const { user, onEdit } = live();
          await edit(user);
          act(() => {
            api.setColumns([ro, qty, name, ...rest]);
            api.setButton(true);
          });
          expect(onEdit).not.toHaveBeenCalled();
          expect(editing()).toHaveLength(0);
        });

        it("commits a select with Tab when no option has focus (focus is on the list)", async () => {
          const { user, onEdit } = live();
          await openSelect(user);
          fireEvent.keyDown(screen.getByRole("listbox"), { key: "Tab" });
          await waitFor(() => expect(editing()).toHaveLength(0));
          await settle();
          expect(onEdit).not.toHaveBeenCalled(); // the draft is the value already there
          expect(cell(2, DATE)).toHaveFocus();
        });

        it("commits the draft, not a disabled option, with Tab", async () => {
          const { user, onEdit } = live();
          await openSelect(user);
          const option = screen.getByRole("option", { name: "Done" });
          option.setAttribute("aria-disabled", "true");
          fireEvent.keyDown(option, { key: "Tab" });
          await waitFor(() => expect(editing()).toHaveLength(0));
          expect(onEdit).not.toHaveBeenCalled();
        });

        it.each([
          ["a composing Tab", { key: "Tab", isComposing: true }],
          ["keyCode 229", { key: "Tab", keyCode: 229 }],
          ["Ctrl+Tab", { key: "Tab", ctrlKey: true }],
          ["Meta+Tab", { key: "Tab", metaKey: true }],
          ["Alt+Tab", { key: "Tab", altKey: true }],
        ])("does not commit a select on %s", async (_n, init) => {
          const { user, onEdit } = live();
          await openSelect(user);
          fireEvent.keyDown(screen.getByRole("option", { name: "Done" }), init);
          await settle();
          expect(onEdit).not.toHaveBeenCalled();
        });

        it("moves focus to the next cell after the select's popup has restored focus", async () => {
          const { user } = live();
          await openSelect(user);
          await waitFor(() => expect(screen.getByRole("option", { name: "Open" })).toHaveFocus()); // the list is ready
          await user.keyboard("{ArrowDown}");
          await waitFor(() => expect(screen.getByRole("option", { name: "Done" })).toHaveFocus());
          await user.keyboard("{Tab}");
          await waitFor(() => expect(editing()).toHaveLength(0));
          await settle();
          expect(cell(2, DATE)).toHaveFocus();
        });

        // A select writes at once, while its popup is still mounted (a deferred write could be lost if the
        // grid unmounts). Radix and React Aria trap focus in the popup, so a focus move in `onCellsEdit` may be
        // undone by the popup: that is documented, not asserted. The write happens exactly once.
        it("writes a select commit once when onCellsEdit moves focus", async () => {
          const { user, onEdit } = live();
          api.focusOutside = true;
          await openSelect(user);
          await user.click(screen.getByRole("option", { name: "Done" }));
          await waitFor(() => expect(editing()).toHaveLength(0));
          await settle();
          expect(onEdit).toHaveBeenCalledTimes(1);
        });

        it("puts focus back on the active cell when a stale select is cancelled", async () => {
          const { user, onEdit } = live();
          await openSelect(user);
          act(() => api.setData((d) => d.slice().reverse()));
          await waitFor(() => expect(editing()).toHaveLength(0));
          await settle();
          expect(onEdit).not.toHaveBeenCalled();
          // React Aria restores focus to its trigger's cell a frame after the grid's one-time restore, so focus
          // stays in the grid but on that cell (documented); the next key moves it back to the active cell.
          if (base === "aria") expect(document.activeElement?.getAttribute("role")).toBe("gridcell");
          else expect(cell(2, SELECT)).toHaveFocus();
        });

        it("writes a select commit even when the grid unmounts in the same update", async () => {
          const { user, onEdit } = live();
          await openSelect(user);
          api.hideOnTab = true;
          fireEvent.keyDown(screen.getByRole("option", { name: "Done" }), { key: "Tab" });
          await settle();
          expect(screen.queryByRole("grid")).toBeNull();
          expect(onEdit).toHaveBeenCalledTimes(1);
          expect(onEdit.mock.calls[0]![0]).toMatchObject({ columnId: "status", value: "done" });
        });

        it("does not take focus back after a stale select is cancelled while focus went outside", async () => {
          const { user } = live();
          await openSelect(user);
          act(() => {
            api.setData((d) => d.slice().reverse());
            api.setButton(true);
          });
          await settle();
          act(() => mounted().focus()); // React Aria's popup puts focus back on its trigger first
          expect(mounted()).toHaveFocus();
          act(() => mounted().blur());
          act(() => api.setData((d) => d.slice()));
          await settle();
          expect(document.activeElement?.getAttribute("role")).not.toBe("gridcell");
        });

        it("puts focus back on the active cell when two select columns swap under an open select", async () => {
          const status = personColumns[3]!;
          const status2: DataGridColumnDef<Person> = { ...status, accessorKey: undefined, id: "status2", accessorFn: (r) => r.status } as DataGridColumnDef<Person>;
          const { user, onEdit } = live([ro, name, qty, status, status2]);
          await openSelect(user);
          act(() => api.setColumns([ro, name, qty, status2, status]));
          await waitFor(() => expect(editing()).toHaveLength(0));
          await settle();
          expect(onEdit).not.toHaveBeenCalled();
          expect(document.activeElement?.getAttribute("role")).toBe("gridcell");
          if (base !== "aria") expect(cell(2, SELECT)).toHaveFocus();
        });

        it("never takes focus back from another grid's cell after a stale select is cancelled", async () => {
          const { user } = live();
          await openSelect(user);
          act(() => {
            api.setColumns([ro, name, qty, { ...ro, id: "ro2", accessorKey: undefined, accessorFn: (r: Person) => r.ro } as DataGridColumnDef<Person>]);
            api.setOther(true);
          });
          await settle();
          // The open popup traps focus during the cancel (an autoFocus cannot win there): move focus to the
          // other grid once the popup is gone, then check later commits never take it back.
          act(() => screen.getByText("Other cell").focus());
          act(() => api.setData((d) => d.slice()));
          await settle();
          expect(screen.getByText("Other cell")).toHaveFocus();
        });

        it("leaves a select's Tab alone when an ancestor reserved it", async () => {
          const { user, onEdit } = live();
          api.reserveTab = true;
          await openSelect(user);
          fireEvent.keyDown(screen.getByRole("option", { name: "Done" }), { key: "Tab" });
          await settle();
          expect(onEdit).not.toHaveBeenCalled();
        });

        it("writes 0 over -0 when the open editor's text is replaced", async () => {
          const { user, onEdit } = live();
          act(() => api.setData((d) => d.map((r) => (r.id === 0 ? { ...r, qty: -0 } : r))));
          await user.click(cell(2, NUM));
          await user.keyboard("{Enter}");
          await user.clear(input());
          await user.type(input(), "0{Enter}");
          expect(onEdit).toHaveBeenCalledTimes(1);
          expect(Object.is(onEdit.mock.calls[0]![0].value, 0)).toBe(true);
        });

        it("writes from numeric -0 when 0 is typed, and not when nothing changed", async () => {
          const { user, onEdit } = live();
          act(() => api.setData((d) => d.map((r) => (r.id === 0 ? { ...r, qty: -0 } : r))));
          await user.click(cell(2, NUM));
          await user.keyboard("{Enter}{Enter}"); // untouched: no write
          expect(onEdit).not.toHaveBeenCalled();
          await user.click(cell(2, NUM));
          await user.keyboard("0{Enter}");
          expect(onEdit).toHaveBeenCalledTimes(1);
          expect(Object.is(onEdit.mock.calls[0]![0].value, 0)).toBe(true);
        });

        it("does not write a date that is typed back to the value it had", async () => {
          const { user, onEdit } = live();
          await user.click(cell(2, DATE));
          await user.keyboard("{Enter}");
          const date = cell(2, DATE).querySelector("input") as HTMLElement;
          fireEvent.change(date, { target: { value: "2026-02-03" } });
          fireEvent.change(date, { target: { value: "2026-01-02" } });
          await user.keyboard("{Enter}");
          expect(onEdit).not.toHaveBeenCalled();
        });

        it("does not write when clearing a checkbox that is already unchecked", async () => {
          const { user, onEdit } = live();
          await user.click(cell(2, CHECK));
          await user.keyboard("{Delete}");
          expect(onEdit).not.toHaveBeenCalled();
          await user.keyboard(" ");
          expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ value: true }));
          await user.keyboard("{Delete}");
          expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ value: false }));
        });
      });

      // Timing belongs in the benchmark suite (slice 5): a wall-clock bound flakes on a busy CI machine.
      // Here: only the edited record's Row is rebuilt (counted by `getRowId` calls and Row identity).
      describe("100k rows", () => {
        interface Big { id: number; name: string }
        let rowIds = 0;
        const bigRowId = (row: Big) => {
          rowIds += 1;
          return String(row.id);
        };
        const big: Big[] = Array.from({ length: ROWS }, (_, id) => ({ id, name: `n${id}` }));
        const cols: DataGridColumnDef<Big>[] = [{ accessorKey: "name", header: "Name", size: 100, meta: { editor: "text" } }];

        it("rebuilds one Row for one changed record and keeps the others", () => {
          const { result, rerender } = renderHook(({ data }: { data: Big[] }) =>
            useDataGrid({ data, columns: cols, getRowId: bigRowId }),
          { initialProps: { data: big } });
          const before = result.current.rows;
          rowIds = 0;
          const next = big.slice();
          next[0] = { ...next[0]!, name: "x" };
          rerender({ data: next });
          const after = result.current.rows;
          expect(rowIds).toBe(1);
          expect(after[0]).not.toBe(before[0]);
          expect(after[1]).toBe(before[1]);
          expect(after[ROWS - 1]).toBe(before[ROWS - 1]);
        });

        it("commits a controlled edit without rebuilding the rows", () => {
          function Editor() {
            const [data, setData] = useState(big);
            const grid = useDataGrid({
              data,
              columns: cols,
              getRowId: bigRowId,
              onCellsEdit: ([edit]) => {
                const { row, value } = edit!;
                setData((rows) => rows.map((r) => (r.id === (row as Big).id ? { ...r, name: value as string } : r)));
              },
            });
            return <DataGrid grid={grid} />;
          }
          render(<Editor />);
          fireEvent.click(cell(2, 1));
          rowIds = 0;
          fireEvent.keyDown(cell(2, 1), { key: "Enter" });
          fireEvent.change(document.querySelector("input") as HTMLElement, { target: { value: "c" } });
          fireEvent.keyDown(document.querySelector("input") as HTMLElement, { key: "Enter" });
          expect(cell(2, 1)).toHaveTextContent("c");
          expect(rowIds).toBeLessThan(10); // only the edited row is rebuilt, not 100k
        });
      });
    });

  });

  describe("clipboard and context menu", () => {
    interface P { id: number; ro: string; name: string; qty: number | null; status: string; due: string; done: boolean }
    const rows5 = (): P[] =>
      Array.from({ length: 5 }, (_, id) => ({ id, ro: `r${id}`, name: `n${id}`, qty: id, status: "open", due: "2026-01-02", done: false }));
    const cols: DataGridColumnDef<P>[] = [
      { accessorKey: "ro", header: "RO", size: 100 },
      { accessorKey: "name", header: "Name", size: 100, meta: { editor: "text" } },
      { accessorKey: "qty", header: "Qty", size: 100, meta: { editor: "number" } },
      {
        accessorKey: "status",
        header: "Status",
        size: 100,
        meta: { editor: "select", options: [{ label: "Open", value: "open" }, { label: "Done", value: "done" }] },
      },
      { accessorKey: "due", header: "Due", size: 100, meta: { editor: "date" } },
      { accessorKey: "done", header: "Done", size: 100, meta: { editor: "checkbox" } },
    ];
    // Grid columns (1-based, like `cell`): 1 RO, 2 text, 3 number, 4 select, 5 date, 6 checkbox. Data row 0 is row 2.
    const [RO, TEXT, NUM, , , CHECK] = [1, 2, 3, 4, 5, 6];

    interface Spies { onEdits: (e: CellEdit<P>[]) => void; onInsert?: (i: number) => void; onDelete?: (r: RowRef<P>[]) => void; columns?: DataGridColumnDef<P>[] }
    function Host({ onEdits, onInsert, onDelete, columns = cols }: Spies) {
      const [data, setData] = useState(rows5);
      const [cols, setCols] = useState(columns);
      const grid = useDataGrid({
        data,
        columns: cols,
        getRowId: idOf,
        onCellsEdit: (edits) => {
          onEdits(edits);
          setData((prev) => prev.map((r) => {
            const mine = edits.filter((e) => e.rowId === String(r.id));
            return mine.length ? { ...r, ...Object.fromEntries(mine.map((e) => [e.columnId, e.value])) } : r;
          }));
        },
        onRowInsert: onInsert,
        onRowsDelete: onDelete,
      });
      return (
        <>
          <button onClick={() => setData((prev) => [...prev].reverse())}>Reverse</button>
          <button onClick={() => setData((prev) => [prev[0]!, prev[2]!, prev[1]!, ...prev.slice(3)])}>Swap rows</button>
          <button onClick={() => setCols((prev) => [prev[0]!, prev[1]!, prev[3]!, prev[2]!, ...prev.slice(4)])}>Swap columns</button>
          <button onClick={() => setData((prev) => prev.map((r) => (r.id === 4 ? { ...r, ro: "other" } : r)))}>Touch last row</button>
          <button onClick={() => setData((prev) => prev.slice(0, -1))}>Drop last row</button>
          <DataGrid grid={grid} label="People" />
        </>
      );
    }
    const setup = (menu: { insert?: boolean; del?: boolean; columns?: DataGridColumnDef<P>[] } = { insert: true, del: true }) => {
      const onEdits = vi.fn();
      const onInsert = vi.fn();
      const onDelete = vi.fn();
      const view = render(<Host onEdits={onEdits} onInsert={menu.insert ? onInsert : undefined} onDelete={menu.del ? onDelete : undefined} columns={menu.columns} />);
      return { onEdits, onInsert, onDelete, user: userEvent.setup(), ...view };
    };
    const copied = (el: Element) => {
      const setData = vi.fn();
      fireEvent.copy(el, { clipboardData: { setData } });
      return setData;
    };
    const editing = () => document.querySelectorAll("[data-editing]");
    const input = () => screen.getByRole("textbox") as HTMLInputElement;
    const paste = (el: Element, text: string) => fireEvent.paste(el, { clipboardData: { getData: () => text } });
    const edits = (spy: ReturnType<typeof vi.fn>, call = 0) =>
      (spy.mock.calls[call]![0] as CellEdit<P>[]).map((e) => [e.rowIndex, e.columnId, e.value]);

    describe("copy", () => {
      it("copies the range as tab-separated text of what each cell shows", async () => {
        const { user } = setup();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{ArrowRight}{/Shift}");
        const set = copied(cell(2, TEXT));
        expect(set).toHaveBeenCalledWith("text/plain", "n0\t0\nn1\t1\n");
      });

      it("writes the select label, the date and a TRUE / FALSE checkbox; a read-only cell its value", async () => {
        const { user } = setup();
        await user.click(cell(2, RO));
        await user.keyboard("{Shift>}{ArrowRight>5/}{/Shift}");
        expect(copied(cell(2, RO))).toHaveBeenCalledWith("text/plain", "r0\tn0\t0\tOpen\t2026-01-02\tFALSE\n");
      });

      it("prevents the default copy, and does nothing while editing", async () => {
        const { user } = setup();
        await user.click(cell(2, TEXT));
        const event = createEvent.copy(cell(2, TEXT), { clipboardData: { setData: vi.fn() } });
        fireEvent(cell(2, TEXT), event);
        expect(event.defaultPrevented).toBe(true);
        await user.keyboard("{Enter}");
        expect(copied(input())).not.toHaveBeenCalled();
      });

      it("copies a select's value as is when no option has it, and uses a column's toText", async () => {
        const columns: DataGridColumnDef<P>[] = [
          { accessorKey: "qty", header: "Qty", size: 100, meta: { editor: "number", toText: (v, row) => `${(row as P).name}:$${v}` } },
          { accessorKey: "status", header: "Status", size: 100, meta: { editor: "select", options: [{ label: "Done", value: "done" }] } },
        ];
        const { user } = setup({ columns });
        await user.click(cell(2, 1));
        await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
        expect(copied(cell(2, 1))).toHaveBeenCalledWith("text/plain", "n0:$0\topen\n");
      });

      it("leaves copy and paste in an input of a custom header to the browser", async () => {
        const columns: DataGridColumnDef<P>[] = [
          { accessorKey: "name", header: () => <input aria-label="Filter" />, size: 100, meta: { editor: "text" } },
        ];
        const { user, onEdits } = setup({ columns });
        await user.click(cell(2, 1));
        const filter = screen.getByLabelText("Filter");
        const setData = vi.fn();
        const copy = createEvent.copy(filter, { clipboardData: { setData } });
        fireEvent(filter, copy);
        expect(copy.defaultPrevented).toBe(false);
        expect(setData).not.toHaveBeenCalled();
        const pasted = createEvent.paste(filter, { clipboardData: { getData: () => "x" } });
        fireEvent(filter, pasted);
        expect(pasted.defaultPrevented).toBe(false);
        expect(onEdits).not.toHaveBeenCalled();
      });
    });

    describe("paste", () => {
      it("pastes a block at the top-left of the range and selects what it covered", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(3, TEXT));
        paste(cell(3, TEXT), "a\t10\nb\t20\n");
        expect(onEdits).toHaveBeenCalledTimes(1);
        expect(edits(onEdits)).toEqual([[1, "name", "a"], [1, "qty", 10], [2, "name", "b"], [2, "qty", 20]]);
        expect(selected().sort()).toEqual(["3,2", "3,3", "4,2", "4,3"]);
        expect(cell(3, TEXT)).toHaveAttribute("data-active");
      });

      it("cuts off what does not fit", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(6, CHECK)); // data row 4: the last row, the last column
        paste(cell(6, CHECK), "yes\tx\nno\ty\n");
        expect(edits(onEdits)).toEqual([[4, "done", true]]);
        expect(selected()).toEqual(["6,6"]);
      });

      it("skips read-only columns and invalid values, and writes the rest in one call", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, RO));
        paste(cell(2, RO), "x\ty\tabc\tbogus\t2026-02-30\tmaybe\nx\tz\t7\tDone\t2026-03-04\t1\n");
        expect(onEdits).toHaveBeenCalledTimes(1);
        expect(edits(onEdits)).toEqual([[0, "name", "y"], [1, "name", "z"], [1, "qty", 7], [1, "status", "done"], [1, "due", "2026-03-04"], [1, "done", true]]);
      });

      it("skips a date that is no day at all (month 13) and still writes the rest", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        expect(() => paste(cell(2, TEXT), "x\t5\tdone\t2026-13-01\ttrue\n")).not.toThrow();
        expect(onEdits).toHaveBeenCalledTimes(1);
        expect(edits(onEdits)).toEqual([[0, "name", "x"], [0, "qty", 5], [0, "status", "done"], [0, "done", true]]);
      });

      it("skips values that did not change", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        paste(cell(2, TEXT), "n0\t0.0\n");
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("fills the whole range with a single value", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{ArrowRight}{/Shift}");
        paste(cell(2, TEXT), "z\n");
        expect(edits(onEdits)).toEqual([[0, "name", "z"], [1, "name", "z"], [2, "name", "z"]]); // "z" is no number
        expect(selected()).toHaveLength(6); // the selection stays
      });

      it("ignores a paste while editing, and empty text", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Enter}");
        const event = createEvent.paste(input(), { clipboardData: { getData: () => "q" } });
        fireEvent(input(), event);
        expect(event.defaultPrevented).toBe(false); // the input pastes it
        await user.keyboard("{Escape}");
        paste(cell(2, TEXT), "");
        expect(onEdits).not.toHaveBeenCalled();
      });
    });

    describe("clear", () => {
      it("clears every editable cell of a range in one call", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, RO));
        await user.keyboard("{Shift>}{ArrowDown}{ArrowRight>6/}{/Shift}{Delete}");
        expect(onEdits).toHaveBeenCalledTimes(1);
        // qty 0 and name -> empty; status -> none; due -> none; the checkbox is already false (unchanged).
        expect(edits(onEdits)).toEqual([
          [0, "name", ""], [1, "name", ""], [0, "qty", null], [1, "qty", null],
          [0, "status", null], [1, "status", null], [0, "due", null], [1, "due", null],
        ]);
        expect(cell(2, TEXT)).toHaveTextContent("");
        expect(editing()).toHaveLength(0);
        await user.keyboard("{Backspace}");
        expect(onEdits).toHaveBeenCalledTimes(1); // nothing left to clear
      });

      it("clears with Backspace too", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}{Backspace}");
        expect(edits(onEdits)).toEqual([[0, "name", ""], [1, "name", ""]]);
      });

      it("keeps a single cell's Delete: it opens the editor, emptied", async () => {
        const { user, onEdits } = setup();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Delete}");
        expect(cell(2, TEXT)).toHaveAttribute("data-editing", "true");
        expect(input()).toHaveValue("");
        expect(onEdits).not.toHaveBeenCalled();
      });
    });

    describe("context menu", () => {
      let writeText: ReturnType<typeof vi.fn>;
      let readText: ReturnType<typeof vi.fn>;
      // After `userEvent.setup()`, which installs a clipboard stub of its own.
      const setupMenu = (menu?: { insert?: boolean; del?: boolean; columns?: DataGridColumnDef<P>[] }) => {
        const result = setup(menu);
        writeText = vi.fn().mockResolvedValue(undefined);
        readText = vi.fn().mockResolvedValue("p\t5\n");
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText, readText } });
        return result;
      };
      // The open menu hides the grid from the accessibility tree: read the DOM.
      const domCell = (row: number, col: number) =>
        document.querySelector(`[role=row][aria-rowindex="${row}"] > [role=gridcell][aria-colindex="${col}"]`) as HTMLElement;
      const domSelected = () => [...document.querySelectorAll("[role=gridcell][aria-selected=true]")].map(at);

      const item = (name: RegExp) => screen.findByRole("menuitem", { name });
      const disabled = (el: HTMLElement) => el.hasAttribute("data-disabled") || el.getAttribute("aria-disabled") === "true";
      const open = async (el: Element) => {
        fireEvent.contextMenu(el, { clientX: 20, clientY: 20 });
        return screen.findByRole("menu");
      };

      it("opens on a right click, with the actions and shortcut hints", async () => {
        setupMenu();
        await open(cell(2, TEXT));
        for (const name of [/^Copy/, /^Paste/, /^Clear/, /^Insert row above/, /^Insert row below/, /^Delete row$/]) {
          expect(await item(name)).toBeInTheDocument();
        }
        expect(await item(/^Copy/)).toHaveTextContent(/(Ctrl\+|⌘)C/);
      });

      it("selects the clicked cell when it is outside the range, and keeps a range it is inside", async () => {
        const { user } = setupMenu();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
        await open(cell(3, TEXT)); // inside
        expect(domSelected().sort()).toEqual(["2,2", "3,2"]);
        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await open(cell(5, NUM)); // outside
        expect(domSelected()).toEqual(["5,3"]);
        expect(domCell(5, 3)).toHaveAttribute("data-active");
      });

      it("leaves the browser's menu to the header", async () => {
        setupMenu();
        const header = screen.getAllByRole("columnheader")[0]!;
        const event = createEvent.contextMenu(header);
        fireEvent(header, event);
        expect(event.defaultPrevented).toBe(false);
        expect(screen.queryByRole("menu")).toBeNull();
      });

      it("opens from the keyboard: Shift+F10 and the menu key", async () => {
        const { user } = setupMenu();
        await user.click(cell(3, NUM));
        await user.keyboard("{Shift>}{F10}{/Shift}");
        expect(await screen.findByRole("menu")).toBeInTheDocument();
        await user.keyboard("{Escape}");
        await waitFor(() => expect(cell(3, NUM)).toHaveFocus());
        await user.keyboard("{ContextMenu}");
        expect(await screen.findByRole("menu")).toBeInTheDocument();
      });

      it("gives focus back to the active cell when it closes", async () => {
        const { user } = setupMenu();
        await user.click(cell(3, NUM));
        await user.keyboard("{Shift>}{F10}{/Shift}");
        await screen.findByRole("menu");
        await user.keyboard("{Escape}");
        await waitFor(() => expect(cell(3, NUM)).toHaveFocus());
      });

      it("gives focus back after an action", async () => {
        const { user } = setupMenu();
        await user.click(cell(3, NUM));
        await open(cell(3, NUM));
        await user.click(await item(/^Copy/));
        await waitFor(() => expect(cell(3, NUM)).toHaveFocus());
      });

      it("Copy writes the range to the clipboard", async () => {
        const { user } = setupMenu();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
        await open(cell(2, TEXT));
        await user.click(await item(/^Copy/));
        expect(writeText).toHaveBeenCalledWith("n0\nn1\n");
      });

      // A delayed read: the user keeps working while the browser asks for permission.
      const pending = () => {
        let resolve!: (text: string) => void;
        readText.mockReturnValue(new Promise<string>((r) => (resolve = r)));
        return (text: string) => act(async () => resolve(text));
      };

      it("pastes where Paste was chosen, not where the selection moved meanwhile", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(cell(4, TEXT)); // the user moves on to row C while the read is pending
        await resolve("late\n");
        expect(edits(onEdits)).toEqual([[0, "name", "late"]]); // it lands on row A, not on C
        expect(domSelected()).toEqual(["4,2"]); // and does not drag the selection back
      });

      it("pastes into the same record when the selection did not move", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await open(cell(3, TEXT));
        await user.click(await item(/^Paste/));
        await resolve("late\n");
        expect(edits(onEdits)).toEqual([[1, "name", "late"]]);
      });

      it("drops a delayed paste when the rows moved under its cell, or the grid is gone", async () => {
        const { user, onEdits, unmount } = setupMenu();
        let resolve = pending();
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(screen.getByRole("button", { name: "Reverse" })); // row 0 is now another record
        await resolve("late\n");
        expect(onEdits).not.toHaveBeenCalled();

        resolve = pending();
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        unmount();
        await resolve("later\n");
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("drops a delayed paste when a row under any destination moved, not only the first", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}"); // rows A, B
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(screen.getByRole("button", { name: "Swap rows" })); // [A, B, C] -> [A, C, B]
        await resolve("a\nb\n");
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("drops a delayed paste when a destination row was deleted, not a partial write", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await open(cell(5, TEXT)); // row index 3; the block also covers index 4, the last row
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(screen.getByRole("button", { name: "Drop last row" }));
        await resolve("a\nb\n");
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("drops a delayed paste when a column right of the anchor moved", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(screen.getByRole("button", { name: "Swap columns" })); // qty and status trade places
        await resolve("a\tdone\n");
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("still pastes a delayed block when an unrelated update leaves its destinations in place", async () => {
        const { user, onEdits } = setupMenu();
        const resolve = pending();
        await user.click(cell(2, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await user.click(screen.getByRole("button", { name: "Touch last row" }));
        await resolve("a\nb\n");
        expect(edits(onEdits)).toEqual([[0, "name", "a"], [1, "name", "b"]]);
      });

      it("leaves a nested grid's copy, paste and menu to that grid", async () => {
        const inner = () => (
          <div role="grid" aria-label="Inner">
            <div role="row" aria-rowindex={2}>
              <div role="gridcell" aria-colindex={1} data-testid="inner">x</div>
            </div>
          </div>
        );
        const nested: DataGridColumnDef<P>[] = [{ accessorKey: "ro", header: "RO", size: 100, cell: inner }, cols[1]!];
        const { user, onEdits } = setupMenu({ columns: nested });
        await user.click(cell(2, 2));
        const target = screen.getAllByTestId("inner")[0]!;
        const setData = vi.fn();
        const copy = createEvent.copy(target, { clipboardData: { setData } });
        fireEvent(target, copy);
        expect(copy.defaultPrevented).toBe(false);
        expect(setData).not.toHaveBeenCalled();
        const pasted = createEvent.paste(target, { clipboardData: { getData: () => "q" } });
        fireEvent(target, pasted);
        expect(pasted.defaultPrevented).toBe(false);
        expect(onEdits).not.toHaveBeenCalled();
        fireEvent.contextMenu(target, { clientX: 20, clientY: 20 });
        expect(screen.queryByRole("menu")).toBeNull();
      });

      it("leaves a right click on a nested grid's header to that grid", async () => {
        const inner = () => (
          <div role="grid" aria-label="Inner">
            <div role="row">
              <div role="columnheader" data-testid="inner-header">H</div>
            </div>
          </div>
        );
        const nested: DataGridColumnDef<P>[] = [{ accessorKey: "ro", header: "RO", size: 100, cell: inner }, cols[1]!];
        setupMenu({ columns: nested });
        fireEvent.contextMenu(screen.getAllByTestId("inner-header")[0]!, { clientX: 20, clientY: 20 });
        await act(() => new Promise<void>((done) => setTimeout(done, 50)));
        expect(screen.queryByRole("menu")).toBeNull();
      });

      // A pending touch on the header must not veto a later keyboard menu (Radix keeps the pressed target).
      it.skipIf(base !== "radix")("opens from the keyboard after a touch that landed outside a cell", async () => {
        const { user } = setupMenu();
        await user.click(cell(3, NUM));
        fireEvent.pointerDown(screen.getAllByRole("columnheader")[0]!, { pointerType: "touch" });
        await user.keyboard("{Shift>}{F10}{/Shift}");
        expect(await screen.findByRole("menu")).toBeInTheDocument();
      });

      // jsdom has no layout, so a transformed ancestor cannot be simulated. The mechanism: React Aria gets the pointer
      // rectangle itself (`getTargetRect`), so the position never depends on where the anchor element sits.
      it("names the menu Cell actions", async () => {
        setupMenu();
        await open(cell(2, TEXT));
        expect(screen.getByRole("menu", { name: "Cell actions" })).toBeInTheDocument();
      });

      it.skipIf(base !== "aria")("positions the menu at the pointer, whatever the anchor's own box", async () => {
        setupMenu();
        const menu = await open(cell(2, TEXT));
        const popover = menu.closest("[data-slot=context-menu-content]") as HTMLElement;
        expect(popover.style.left).toBe("20px");
      });

      it("gives focus back to the active cell, not to an outside button, when Escape closes the menu", async () => {
        const { user } = setupMenu();
        await user.click(cell(3, NUM));
        screen.getByRole("button", { name: "Reverse" }).focus();
        await open(cell(3, NUM));
        await user.keyboard("{Escape}");
        await waitFor(() => expect(cell(3, NUM)).toHaveFocus());
      });

      it("focuses an item by typing its first letter", async () => {
        const { user } = setupMenu();
        const menu = await open(cell(2, TEXT));
        await waitFor(() => expect(menu).toContainElement(document.activeElement as HTMLElement)); // focus moves in a frame later
        await user.keyboard("p");
        await waitFor(() => expect(screen.getByRole("menuitem", { name: /^Paste/ })).toHaveFocus());
      });

      it("has no stray button in the accessibility tree", async () => {
        setupMenu();
        await open(cell(2, TEXT));
        expect(screen.queryAllByRole("button", { name: "" })).toHaveLength(0);
      });

      // jsdom has no layout: check the class. React Aria's popover is as wide as its (zero-size) anchor by default,
      // so "Insert row above" wrapped; the other bases size to their content.
      it.skipIf(base !== "aria")("sizes to its content", async () => {
        setupMenu();
        const menu = await open(cell(2, TEXT));
        expect(menu.closest("[data-slot=context-menu-content]")?.className).not.toContain("--trigger-width");
      });

      // Base UI and Radix open on a long press through their own touch handlers. React Aria has none: its menu opens
      // from the `contextmenu` event only (Android sends one on a long press).
      it.skipIf(base === "aria")("a long press acts on the pressed cell, not on the previous selection", async () => {
        const { user, onDelete } = setupMenu();
        await user.click(cell(2, TEXT));
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        try {
          const target = cell(4, TEXT);
          const point = { clientX: 20, clientY: 20 };
          if (base === "base") fireEvent.touchStart(target, { touches: [point] });
          else fireEvent.pointerDown(target, { pointerType: "touch", ...point });
          await act(async () => void vi.advanceTimersByTime(800));
        } finally {
          vi.useRealTimers();
        }
        await user.click(await screen.findByRole("menuitem", { name: /^Delete row$/ }));
        expect(onDelete).toHaveBeenCalledWith([expect.objectContaining({ rowIndex: 2, rowId: "2" })]);
      });

      it("Paste reads the clipboard and writes in one call", async () => {
        const { user, onEdits } = setupMenu();
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(onEdits).toHaveBeenCalledTimes(1));
        expect(edits(onEdits)).toEqual([[0, "name", "p"], [0, "qty", 5]]);
      });

      it("disables Paste when the clipboard read is refused (the API stays there), and survives it", async () => {
        const { user, onEdits } = setupMenu();
        let refuse!: () => void;
        readText.mockReturnValue(new Promise((_, reject) => (refuse = () => reject(new DOMException("denied", "NotAllowedError")))));
        await open(cell(2, TEXT));
        await user.click(await item(/^Paste/));
        await waitFor(() => expect(readText).toHaveBeenCalled());
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await open(cell(2, TEXT)); // opening resets the flag; the refusal arrives while the menu is open
        expect(disabled(await item(/^Paste/))).toBe(false);
        await act(async () => refuse());
        expect(disabled(await item(/^Paste/))).toBe(true);
        expect(onEdits).not.toHaveBeenCalled();
      });

      it("Clear writes the empty values; it is disabled when nothing in the range is editable", async () => {
        const { user, onEdits } = setupMenu();
        await open(cell(2, TEXT));
        await user.click(await item(/^Clear/));
        expect(edits(onEdits)).toEqual([[0, "name", ""]]); // a single cell is cleared directly, no editor
        expect(editing()).toHaveLength(0);
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await open(cell(2, RO));
        expect(disabled(await item(/^Clear/))).toBe(true);
      });

      it("inserts above and below the active row", async () => {
        const { user, onInsert } = setupMenu();
        await user.click(cell(3, TEXT)); // data row 1
        await open(cell(3, TEXT));
        await user.click(await item(/^Insert row above/));
        expect(onInsert).toHaveBeenLastCalledWith(1);
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
        await open(cell(3, TEXT));
        await user.click(await item(/^Insert row below/));
        expect(onInsert).toHaveBeenLastCalledWith(2);
      });

      it("deletes the rows of the selection by id", async () => {
        const { user, onDelete } = setupMenu();
        await user.click(cell(3, TEXT));
        await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
        await open(cell(3, TEXT));
        await user.click(await item(/^Delete 2 rows$/));
        expect(onDelete).toHaveBeenCalledWith([
          expect.objectContaining({ rowIndex: 1, rowId: "1", row: expect.objectContaining({ name: "n1" }) }),
          expect.objectContaining({ rowIndex: 2, rowId: "2" }),
        ]);
      });

      it("hides insert and delete without their callbacks", async () => {
        setupMenu({});
        await open(cell(2, TEXT));
        await item(/^Copy/);
        expect(screen.queryByRole("menuitem", { name: /Insert row/ })).toBeNull();
        expect(screen.queryByRole("menuitem", { name: /Delete/ })).toBeNull();
      });
    });

    describe("100k rows", () => {
      interface Big { id: number; [k: string]: string | number }
      let built = 0;
      const bigId = (row: Big) => {
        built += 1;
        return String(row.id);
      };
      const bigCols: DataGridColumnDef<Big>[] = Array.from({ length: 10 }, (_, c) => ({
        accessorKey: `c${c}`,
        header: `C${c}`,
        size: 100,
        meta: { editor: "text" as const },
      }));
      const big: Big[] = Array.from({ length: ROWS }, (_, id) => ({ id, ...Object.fromEntries(Array.from({ length: 10 }, (_, c) => [`c${c}`, "-"])) }));

      // The count of calls, not the time: the 200 ms budget is measured by the benchmark suite (slice 5).
      it("pastes 1,000 x 10 in one onCellsEdit call and builds only the 1,000 changed rows", () => {
        const onEdits = vi.fn();
        function BigHost() {
          const [data, setData] = useState(big);
          const grid = useDataGrid({
            data,
            columns: bigCols,
            getRowId: bigId,
            onCellsEdit: (batch) => {
              onEdits(batch);
              setData((prev) => {
                const next = prev.slice();
                for (const e of batch) next[e.rowIndex] = { ...next[e.rowIndex]!, [e.columnId]: e.value as string };
                return next;
              });
            },
          });
          return <DataGrid grid={grid} />;
        }
        render(<BigHost />);
        fireEvent.click(cell(2, 1));
        const text = Array.from({ length: 1000 }, (_, r) => Array.from({ length: 10 }, (_, c) => `v${r}-${c}`).join("\t")).join("\n");
        built = 0;
        paste(cell(2, 1), text);
        expect(onEdits).toHaveBeenCalledTimes(1);
        expect(onEdits.mock.calls[0]![0]).toHaveLength(10_000);
        expect(built).toBe(1000);
        expect(cell(2, 1)).toHaveTextContent("v0-0");
        expect(cell(11, 5)).toHaveTextContent("v9-4");
      });
    });
  });
});

describe("clipboard text of values", () => {
  const select = (options: { value: string; label: string }[]) => ({ editor: "select" as const, options });

  it("copies a select label only when pasting that label gives the same option back", () => {
    const options = [{ value: "a", label: "b" }, { value: "b", label: "c" }, { value: "x", label: "Same" }, { value: "y", label: "Same" }];
    const meta = select(options);
    expect(toText(meta, "a", {})).toBe("a"); // "b" would paste as the option whose value is "b"
    expect(toText(meta, "b", {})).toBe("c");
    expect(toText(meta, "y", {})).toBe("y"); // "Same" would paste as x
    expect(toText(meta, "x", {})).toBe("Same"); // the first of two equal labels does round-trip
    expect(toText(select([{ value: "o", label: "Open" }]), "o", {})).toBe("Open");
  });

  it("parses a select by value first, then by label", () => {
    const options = [{ value: "a", label: "b" }, { value: "b", label: "c" }];
    expect(parseText("select", "b", options)).toEqual({ ok: true, value: "b" });
    expect(parseText("select", "c", options)).toEqual({ ok: true, value: "b" });
    expect(parseText("select", "a", options)).toEqual({ ok: true, value: "a" });
  });

  it("pads the year of a copied date to four digits, and rejects year 0 when pasting", () => {
    const early = new Date(2000, 0, 1);
    early.setFullYear(9);
    expect(toText({ editor: "date" }, early, {})).toBe("0009-01-01");
    expect(parseText("date", "0000-02-29")).toEqual({ ok: false });
    expect(parseText("date", "0001-01-01")).toEqual({ ok: true, value: "0001-01-01" });
  });
});

describe("useDataGrid row ids", () => {
  const columns: DataGridColumnDef<{ n: string }>[] = [{ accessorKey: "n", header: "N" }];

  it("rebuilds every row when getRowId changes, so ids never mix", () => {
    const lower = (row: { n: string }) => row.n;
    const upper = (row: { n: string }) => row.n.toUpperCase();
    const a = { n: "a" };
    const b = { n: "b" };
    const { result, rerender } = renderHook((p: { data: { n: string }[]; getRowId: (r: { n: string }) => string }) =>
      useDataGrid({ columns, ...p }),
    { initialProps: { data: [a, b], getRowId: lower } });
    expect(result.current.rows.map((r) => r.id)).toEqual(["a", "b"]);
    rerender({ data: [a, b, { n: "c" }], getRowId: upper });
    expect(result.current.rows.map((r) => r.id)).toEqual(["A", "B", "C"]);
  });
});
