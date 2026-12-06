import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  NuqsTestingAdapter,
  type OnUrlUpdateFunction,
} from "nuqs/adapters/testing";
import * as ariaHeader from "./aria/data-table-column-header";
import * as ariaPagination from "./aria/data-table-pagination";
import * as ariaSelect from "./aria/data-table-select-column";
import * as ariaTable from "./aria/data-table";
import * as ariaView from "./aria/data-table-view-options";
import * as baseHeader from "./base/data-table-column-header";
import * as basePagination from "./base/data-table-pagination";
import * as baseSelect from "./base/data-table-select-column";
import * as baseTable from "./base/data-table";
import * as baseView from "./base/data-table-view-options";
import * as radixHeader from "./radix/data-table-column-header";
import * as radixPagination from "./radix/data-table-pagination";
import * as radixSelect from "./radix/data-table-select-column";
import * as radixTable from "./radix/data-table";
import * as radixView from "./radix/data-table-view-options";
import {
  useDataTable,
  type DataTableColumnDef,
  type DataTableInstance,
} from "./use-data-table";

// Every base must pass the same suite: same names, same props, same behavior.
const variants = {
  base: { ...baseTable, ...baseHeader, ...basePagination, ...baseSelect, ...baseView },
  radix: { ...radixTable, ...radixHeader, ...radixPagination, ...radixSelect, ...radixView },
  aria: { ...ariaTable, ...ariaHeader, ...ariaPagination, ...ariaSelect, ...ariaView },
};

describe.each(Object.entries(variants))("%s", (name, ui) => {
const {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableViewOptions,
  selectColumn,
} = ui;

interface Task {
  id: string;
  title: string;
}

const data: Task[] = Array.from({ length: 25 }, (_, i) => ({
  id: String(i + 1),
  title: `Task ${String.fromCharCode(90 - i)}`,
}));

const columns: DataTableColumnDef<Task>[] = [
  selectColumn<Task>(),
  {
    accessorKey: "id",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="ID" />
    ),
  },
  {
    accessorKey: "title",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Title" />
    ),
  },
];

let table: DataTableInstance<Task>;

function Harness({ rows = data }: { rows?: Task[] }) {
  const result = useDataTable({ data: rows, columns, mode: "client" });
  table = result.table;
  return (
    <>
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </>
  );
}

function ServerHarness({
  rows,
  pageCount,
}: {
  rows: Task[];
  pageCount: number;
}) {
  const result = useDataTable({
    data: rows,
    columns,
    mode: "server",
    pageCount,
    getRowId: (task) => task.id,
  });
  return <DataTable table={result.table} />;
}

function setup(searchParams = "", ui = <Harness />) {
  const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
  const wrap = (node: React.ReactNode) => (
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
      {node}
    </NuqsTestingAdapter>
  );
  const view = render(wrap(ui));
  return {
    onUrlUpdate,
    user: userEvent.setup(),
    rerender: (node: React.ReactNode) => view.rerender(wrap(node)),
  };
}

// Radix and Base UI checkboxes are role=checkbox buttons with aria-checked; React Aria's is a native input.
const expectUnchecked = (box: HTMLElement) =>
  name === "aria"
    ? expect(box).not.toBeChecked()
    : expect(box).toHaveAttribute("aria-checked", "false");

// React Aria's select trigger is a button whose name is "<value> <label>" (aria-labelledby the value and itself); the others are comboboxes named by their label. Tests start at the default size, 10.
const pageSizeControl = () =>
  name === "aria"
    ? screen.getByRole("button", { name: "10 Rows per page" })
    : screen.getByRole("combobox", { name: "Rows per page" });

const titleHeader = () => screen.getByRole("columnheader", { name: /title/i });

describe("column header", () => {
  it("names the sort action and cycles asc, desc, none with aria-sort", async () => {
    const { user } = setup();
    expect(titleHeader()).not.toHaveAttribute("aria-sort");

    await user.click(
      screen.getByRole("button", { name: "Sort by Title, ascending" }),
    );
    expect(titleHeader()).toHaveAttribute("aria-sort", "ascending");

    await user.click(
      screen.getByRole("button", { name: "Sort by Title, descending" }),
    );
    expect(titleHeader()).toHaveAttribute("aria-sort", "descending");

    await user.click(
      screen.getByRole("button", { name: "Clear sort by Title" }),
    );
    expect(titleHeader()).not.toHaveAttribute("aria-sort");
  });

  it("restores sort from the URL and sorts the rows", () => {
    setup("?sort=title.asc");
    expect(titleHeader()).toHaveAttribute("aria-sort", "ascending");
    const [, first] = screen.getAllByRole("row");
    expect(first).toHaveTextContent("Task B"); // 25 rows from "Task Z" down to "Task B"
  });

  it("writes sort to the URL and resets the page", async () => {
    const { onUrlUpdate, user } = setup("?page=2");
    await user.click(
      screen.getByRole("button", { name: "Sort by Title, ascending" }),
    );
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?sort=title.asc" }),
    );
  });

  it("adds a column to the sort from a visible button, without Shift", async () => {
    const { onUrlUpdate, user } = setup("?sort=title.asc");
    await user.click(screen.getByRole("button", { name: "Add ID to sort" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?sort=title.asc,id.asc" }),
    );
    // It keeps working as a cycle for a column that is already in the sort, and keeps the others.
    await user.click(screen.getByRole("button", { name: "Change ID to descending, keep other sorts" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?sort=title.asc,id.desc" }),
    );
    await user.click(screen.getByRole("button", { name: "Remove ID from sort" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?sort=title.asc" }),
    );
  });

  it("sizes its buttons for touch on phones only", () => {
    setup();
    expect(screen.getByRole("button", { name: "Sort by Title, ascending" })).toHaveClass("max-sm:min-h-11");
    expect(screen.getByRole("button", { name: "Add Title to sort" })).toHaveClass("max-sm:min-h-11", "max-sm:min-w-11");
  });

  it("shows the place in the sort order next to the icon, only for a multi-sort", () => {
    setup("?sort=title.asc");
    expect(screen.getByRole("button", { name: "Sort by Title, descending" })).toHaveTextContent(/^Title$/);
    cleanup();
    setup("?sort=title.desc,id.asc");
    expect(screen.getByRole("button", { name: "Clear sort by Title" })).toHaveTextContent(/^Title1$/);
    expect(screen.getByRole("button", { name: "Sort by ID, descending" })).toHaveTextContent(/^ID2$/);
    // aria-sort stays on the primary only; the rank is a visual extra, hidden from the accessibility tree.
    expect(titleHeader()).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader", { name: /^ID/ })).not.toHaveAttribute("aria-sort");
  });

  it("shows what the add-to-sort button does in a tooltip on hover", async () => {
    const { user } = setup("?sort=title.asc");
    await user.hover(screen.getByRole("button", { name: "Add ID to sort" }));
    expect((await screen.findAllByText("Add to sort"))[0]).toBeInTheDocument();
  });
});

describe("scroll region", () => {
  const sizes = (scrollWidth: number, clientWidth: number) => {
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => scrollWidth });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => clientWidth });
  };
  afterEach(() => {
    delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth;
    delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  });
  const cues = (region: HTMLElement) => [...region.parentElement!.querySelectorAll(":scope > [aria-hidden]")];

  it("is a named region that holds the table, and no tab stop while the table fits", () => {
    sizes(400, 400);
    setup();
    const region = screen.getByRole("region", { name: "Table" });
    expect(region).not.toHaveAttribute("tabindex");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });

  it("is a tab stop while the table overflows", () => {
    sizes(1000, 400);
    setup();
    expect(screen.getByRole("region", { name: "Table" })).toHaveAttribute("tabindex", "0");
  });

  it("mirrors the edge cues for dir=rtl", () => {
    sizes(1000, 400);
    setup();
    const [start, end] = cues(screen.getByRole("region", { name: "Table" }));
    expect(start).toHaveClass("start-0", "rtl:bg-linear-to-l");
    expect(end).toHaveClass("end-0", "rtl:bg-linear-to-r");
  });

  it("takes its name from the label prop", () => {
    const Named = () => {
      const { table } = useDataTable({ data, columns, mode: "client" });
      return <DataTable table={table} label="Tasks" />;
    };
    setup("", <Named />);
    expect(screen.getByRole("region", { name: "Tasks" })).toBeInTheDocument();
  });

  it("says to swipe for more columns while the table overflows, and not while it fits", () => {
    sizes(1000, 400);
    setup();
    expect(screen.getByText("Swipe for more columns")).toHaveClass("sm:hidden");
    cleanup();
    sizes(400, 400);
    setup();
    expect(screen.queryByText("Swipe for more columns")).not.toBeInTheDocument();
  });

  it("shows no cue while the table fits", () => {
    sizes(400, 400);
    setup();
    const [start, end] = cues(screen.getByRole("region", { name: "Table" }));
    expect(start).toHaveClass("opacity-0");
    expect(end).toHaveClass("opacity-0");
  });

  it("shows a cue on the side that still has columns, and updates it on scroll", () => {
    sizes(1000, 400);
    setup();
    const region = screen.getByRole("region", { name: "Table" });
    const [start, end] = cues(region);
    expect(start).toHaveClass("opacity-0");
    expect(end).toHaveClass("opacity-100");

    region.scrollLeft = 600; // the end
    fireEvent.scroll(region);
    expect(start).toHaveClass("opacity-100");
    expect(end).toHaveClass("opacity-0");
  });
});

describe("filtered empty state", () => {
  const miss = `?filters=${encodeURIComponent(JSON.stringify([{ id: "title", column: "title", operator: "contains", value: "nothing like this" }]))}`;
  const FilteredHarness = () => {
    const { table, filters } = useDataTable({ data, columns, mode: "client" });
    return <DataTable table={table} filters={filters} />;
  };

  it("says no rows match the filters and clears them from a button", async () => {
    const { user, onUrlUpdate } = setup(miss, <FilteredHarness />);
    expect(screen.getByText("No rows match these filters")).toBeInTheDocument();
    expect(screen.queryByText("No results.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ queryString: "" }));
    expect(await screen.findByText("Task Z")).toBeInTheDocument();
  });

  it("moves focus to the first sort button when Clear filters leaves and there is no search box", async () => {
    const { user } = setup(miss, <FilteredHarness />);
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Task Z")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Sort by ID/ })).toHaveFocus();
  });

  it("keeps plain 'No results.' with no filters, or when `filters` is not passed", () => {
    setup("", <FilteredHarness />);
    expect(screen.queryByText("No rows match these filters")).not.toBeInTheDocument();
    cleanup();
    setup(miss);
    expect(screen.getByText("No results.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});

describe("row selection", () => {
  it("labels checkboxes and marks selected rows", async () => {
    const { user } = setup();
    const all = screen.getByRole("checkbox", { name: "Select all rows on this page" });
    expectUnchecked(all);
    expect(all).not.toBePartiallyChecked();

    const row3 = screen.getByRole("checkbox", { name: "Select row 3" });
    await user.click(row3);
    expect(row3).toBeChecked();
    expect(row3.closest("tr")).toHaveAttribute("data-state", "selected");
    expect(all).toBePartiallyChecked();

    await user.click(all);
    expect(all).toBeChecked();
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(11); // header + 10 rows
  });
});

describe("pagination", () => {
  it("reads the page from the URL and writes page changes back", async () => {
    const { onUrlUpdate, user } = setup("?page=2");
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?page=3" }),
    );

    await user.click(screen.getByRole("button", { name: "Go to first page" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "" }),
    );
  });

  it("shows the empty state when there are no rows", () => {
    setup("", <Harness rows={[]} />);
    expect(
      within(screen.getAllByRole("row")[1]!).getByText("No results."),
    ).toBeInTheDocument();
  });

  it("puts a decorative icon above the empty-state text", () => {
    setup("", <Harness rows={[]} />);
    const cell = screen.getByText("No results.").closest("td")!;
    // The text is the message; the icon adds nothing for a screen reader.
    expect(cell.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(cell).toHaveTextContent(/^No results\.$/);
  });

  it("right-aligns a header with align=\"end\" and keeps the sort button's name", () => {
    function End() {
      const result = useDataTable({
        data,
        columns: [{ accessorKey: "id", header: ({ column }) => <DataTableColumnHeader column={column} title="Hours" align="end" /> }],
        mode: "client",
      });
      return <DataTable table={result.table} />;
    }
    setup("", <End />);
    const button = screen.getByRole("button", { name: "Sort by Hours, ascending" });
    // Tab order stays sort button, then "+"; "+" is drawn on the left so the label sits over the numbers.
    expect(button.parentElement).toHaveClass("flex-row-reverse");
    expect(screen.getByRole("button", { name: "Add Hours to sort" })).toBeInTheDocument();
  });
});

describe("view options and page size", () => {
  it("hides a column from the View menu", async () => {
    function View() {
      const result = useDataTable({ data, columns, mode: "client" });
      return (
        <DataTable table={result.table}>
          <DataTableViewOptions table={result.table} />
        </DataTable>
      );
    }
    const { user } = setup("", <View />);
    await user.click(screen.getByRole("button", { name: "View" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "title" }));
    expect(screen.queryByRole("columnheader", { name: /title/i })).not.toBeInTheDocument();
  });

  it("changing rows per page writes perPage to the URL", async () => {
    const { onUrlUpdate, user } = setup();
    await user.click(pageSizeControl());
    await user.click(await screen.findByRole("option", { name: "20" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?perPage=20" }),
    );
  });
});

describe("review regressions", () => {
  it("server mode: selection does not carry over to the next page", async () => {
    const { user, rerender } = setup(
      "",
      <ServerHarness rows={data.slice(0, 10)} pageCount={3} />,
    );
    await user.click(screen.getByRole("checkbox", { name: "Select row 1" }));
    expect(
      screen.getByRole("checkbox", { name: "Select row 1" }),
    ).toBeChecked();

    rerender(<ServerHarness rows={data.slice(10, 20)} pageCount={3} />);
    expectUnchecked(screen.getByRole("checkbox", { name: "Select row 1" }));
  });

  it("hidden columns lose their body cells and the empty state spans visible columns", () => {
    setup("", <Harness />);
    act(() => table.getColumn("title")!.toggleVisibility(false));
    expect(screen.queryByText("Task Z")).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")[1]!.children).toHaveLength(2); // select + id

    const { unmount } = render(
      <NuqsTestingAdapter>
        <Harness rows={[]} />
      </NuqsTestingAdapter>,
    );
    act(() => table.getColumn("title")!.toggleVisibility(false));
    expect(screen.getByText("No results.").closest("td")).toHaveAttribute(
      "colspan",
      "2",
    );
    unmount();
  });

  it("action buttons do not submit an enclosing form", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const { user } = setup(
      "",
      <form onSubmit={onSubmit}>
        <Harness />
      </form>,
    );
    await user.click(
      screen.getByRole("button", { name: "Sort by Title, ascending" }),
    );
    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    await user.click(screen.getByRole("button", { name: "Go to last page" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("view options trigger is not a submit button", () => {
    function View() {
      const result = useDataTable({ data, columns, mode: "client" });
      return <DataTableViewOptions table={result.table} />;
    }
    setup("", <View />);
    expect(screen.getByRole("button", { name: "View" })).toHaveAttribute(
      "type",
      "button",
    );
  });

  it("client mode clamps a stale page from the URL", () => {
    setup("?page=9");
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    expect(screen.getByText("Task F")).toBeInTheDocument(); // row 21 of 25
  });

  it("server mode does not clamp; the server's pageCount drives the label", () => {
    setup("?page=9", <ServerHarness rows={[]} pageCount={3} />);
    expect(screen.getByText("No results.")).toBeInTheDocument();
  });

  it("counts selected rows in the same scope as the visible page", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("checkbox", { name: "Select all rows on this page" }));
    expect(screen.getByText("10 of 10 row(s) selected.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to last page" }));
    expect(screen.getByText("0 of 5 row(s) selected.")).toBeInTheDocument();
  });

  it("two page changes in one batch both apply", async () => {
    const { onUrlUpdate } = setup();
    act(() => {
      table.nextPage();
      table.nextPage();
    });
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ queryString: "?page=3" }),
      ),
    );
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
  });

  it("never writes a page size above MAX_PER_PAGE", async () => {
    const { onUrlUpdate } = setup();
    act(() => table.setPageSize(200));
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ queryString: "?perPage=100" }),
      ),
    );
  });

  it("drops offered page sizes above MAX_PER_PAGE", async () => {
    function Sizes() {
      const result = useDataTable({ data, columns, mode: "client" });
      return (
        <DataTablePagination
          table={result.table}
          pageSizeOptions={[10, 50, 200]}
        />
      );
    }
    const { user } = setup("", <Sizes />);
    await user.click(pageSizeControl());
    const options = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(options).toEqual(["10", "50"]);
  });

  it("offers page sizes as plain numbers (and typeahead can match them)", async () => {
    const { user } = setup();
    await user.click(pageSizeControl());
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["10", "20", "50", "100"]);
    if (name === "aria") {
      // React Aria matches typeahead against textValue; ListBoxItem's default needs string children.
      await user.keyboard("5");
      expect(screen.getByRole("option", { name: "50" })).toHaveFocus();
    }
  });

  it("grouped columns render one header row per level with a spanning group header", () => {
    const grouped: DataTableColumnDef<Task>[] = [
      selectColumn<Task>(),
      {
        id: "task",
        header: "Task",
        columns: [
          { accessorKey: "title", header: "Title" },
          { accessorKey: "id", header: "ID" },
        ],
      },
    ];
    function Grouped() {
      const result = useDataTable({ data, columns: grouped, mode: "client" });
      return <DataTable table={result.table} />;
    }
    setup("?sort=title.asc", <Grouped />);
    const rows = screen.getAllByRole("row");
    const [top, leaf] = [rows[0]!, rows[1]!];
    const groupTh = within(top).getByRole("columnheader", { name: "Task" });
    expect(groupTh).toHaveAttribute("colspan", "2");
    // The select column has no group, so its top cell is a placeholder: no content, no aria-sort.
    const placeholder = within(top).getAllByRole("columnheader").find((th) => th !== groupTh)!;
    expect(placeholder).toBeEmptyDOMElement();
    expect(placeholder).not.toHaveAttribute("aria-sort");
    expect(groupTh).not.toHaveAttribute("aria-sort");
    expect(top.querySelectorAll("[aria-sort]")).toHaveLength(0);
    expect(within(leaf).getByRole("columnheader", { name: "Title" })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("a sorted standalone column beside a group puts aria-sort on its leaf header only", () => {
    const grouped: DataTableColumnDef<Task>[] = [
      { accessorKey: "title", header: "Title" },
      { id: "meta", header: "Meta", columns: [{ accessorKey: "id", header: "ID" }] },
    ];
    function Grouped() {
      const result = useDataTable({ data, columns: grouped, mode: "client" });
      return <DataTable table={result.table} />;
    }
    setup("?sort=title.asc", <Grouped />);
    const sorted = document.querySelectorAll("[aria-sort]");
    expect(sorted).toHaveLength(1);
    expect(sorted[0]).toHaveTextContent("Title");
    expect(sorted[0]!.closest("tr")).toBe(screen.getAllByRole("row")[1]);
  });

  it("a row id equal to a column id does not collide", () => {
    function Collide() {
      const result = useDataTable({
        data: [{ id: "1", title: "Only" }],
        columns,
        mode: "client",
        getRowId: () => "title",
      });
      return <DataTable table={result.table} />;
    }
    setup("", <Collide />);
    expect(screen.getByText("Only")).toBeInTheDocument();
    expect(titleHeader()).toBeInTheDocument();
  });

  it("hiding the only hideable column of an empty table does not crash", () => {
    const one: DataTableColumnDef<Task>[] = [
      selectColumn<Task>(),
      { accessorKey: "title", header: "Title" },
    ];
    let instance!: DataTableInstance<Task>;
    function Empty() {
      instance = useDataTable({ data: [], columns: one, mode: "client" }).table;
      return <DataTable table={instance} />;
    }
    setup("", <Empty />);
    act(() => instance.getColumn("title")!.toggleVisibility(false));
    expect(screen.getByText("No results.").closest("td")).toHaveAttribute("colspan", "1");
  });

  it("renders a native table, never a grid", () => {
    setup();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(screen.getByRole("table").tagName).toBe("TABLE");
    expect(titleHeader()).toHaveAttribute("scope", "col");
    // The select column header is not promoted to a row header.
    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
  });

  it("puts aria-sort on the primary sort only and names the priority of the rest", () => {
    setup("?sort=title.asc,id.desc");
    expect(titleHeader()).toHaveAttribute("aria-sort", "ascending");
    expect(
      screen.getByRole("columnheader", { name: /priority 2/ }),
    ).not.toHaveAttribute("aria-sort");
    expect(
      screen.getByText("(sort priority 2, descending)"),
    ).toBeInTheDocument();
  });

  it("a new page size from a clamped stale page clears the stale page", async () => {
    const { onUrlUpdate } = setup("?page=9&perPage=50");
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    act(() => table.setPageSize(10));
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ queryString: "" }),
      ),
    );
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("ignores fractional page sizes", async () => {
    const { onUrlUpdate } = setup("?page=2");
    act(() => table.setPageSize(2.5));
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("skips stale sort ids when numbering sort priority", () => {
    setup("?sort=gone.asc,title.desc,id.asc");
    expect(titleHeader()).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByText("(sort priority 2, ascending)")).toBeInTheDocument();
  });

  it("announces the shown direction for invertSorting columns", () => {
    function Inverted() {
      const cols = columns.map((c) => (c.id === "title" || ("accessorKey" in c && c.accessorKey === "title") ? { ...c, invertSorting: true } : c));
      const result = useDataTable({ data, columns: cols, mode: "client" });
      return <DataTable table={result.table} />;
    }
    setup("?sort=title.asc", <Inverted />);
    expect(titleHeader()).toHaveAttribute("aria-sort", "descending");
    // Next click goes to state desc, which an inverted column shows ascending.
    expect(screen.getByRole("button", { name: "Sort by Title, ascending" })).toBeInTheDocument();
    // The "+" button changes the same state to desc: the shown order becomes ascending.
    expect(screen.getByRole("button", { name: "Change Title to ascending, keep other sorts" })).toBeInTheDocument();
  });

  it("a rejected page size does not rewrite a stale clamped page", () => {
    const { onUrlUpdate } = setup("?page=9");
    act(() => table.setPageSize(2.5));
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it("server mode does not flip invertSorting columns", () => {
    function InvertedServer() {
      const cols = columns.map((c) => (c.id === "title" || ("accessorKey" in c && c.accessorKey === "title") ? { ...c, invertSorting: true } : c));
      const result = useDataTable({ data, columns: cols, mode: "server", pageCount: 3, getRowId: (t) => t.id });
      return <DataTable table={result.table} />;
    }
    setup("?sort=title.asc", <InvertedServer />);
    expect(titleHeader()).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("button", { name: "Change Title to descending, keep other sorts" })).toBeInTheDocument();
  });
});

});
