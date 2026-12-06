import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DataGrid } from "./data-grid";
import { useDataGrid, type DataGridColumnDef } from "./use-data-grid";

const ROWS = 100_000;
const COLS = 50;
// Cell (r, c) shows r * 1000 + c.
interface Row { n: number }

interface GridProps {
  rows?: number;
  cols?: number;
  size?: number;
  cell?: () => ReactNode;
}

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
  const grid = useDataGrid({ data, columns, getRowId: (row) => String(row.n) });
  return <DataGrid grid={grid} label="Numbers" />;
}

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

describe("DataGrid", () => {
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
    expect(screen.getAllByRole("columnheader")[1]).toHaveStyle({ left: "100px", width: "100px" });
    rerender(<Grid cols={10} size={175} />);
    expect(screen.getAllByRole("columnheader")[1]).toHaveStyle({ left: "175px", width: "175px" });
    expect(cell(2, 2)).toHaveStyle({ left: "175px", width: "175px" });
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
      return <DataGrid grid={useDataGrid({ data, columns, getRowId: (row) => String(row.n) })} />;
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
      return <DataGrid grid={useDataGrid({ data, columns, getRowId: (row) => String(row.n) })} />;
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
});
