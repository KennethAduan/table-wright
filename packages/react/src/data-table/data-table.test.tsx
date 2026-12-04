import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  NuqsTestingAdapter,
  type OnUrlUpdateFunction,
} from "nuqs/adapters/testing";
import { DataTable } from "./data-table";
import { DataTableColumnHeader } from "./data-table-column-header";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableViewOptions } from "./data-table-view-options";
import { selectColumn } from "./data-table-select-column";
import {
  useDataTable,
  type DataTableColumnDef,
  type DataTableInstance,
} from "./use-data-table";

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
});

describe("row selection", () => {
  it("labels checkboxes and marks selected rows", async () => {
    const { user } = setup();
    const all = screen.getByRole("checkbox", { name: "Select all" });
    expect(all).toHaveAttribute("aria-checked", "false");

    const row3 = screen.getByRole("checkbox", { name: "Select row 3" });
    await user.click(row3);
    expect(row3).toBeChecked();
    expect(row3.closest("tr")).toHaveAttribute("data-state", "selected");
    expect(all).toHaveAttribute("aria-checked", "mixed");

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
    expect(
      screen.getByRole("checkbox", { name: "Select row 1" }),
    ).not.toBeChecked();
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
    await user.click(screen.getByRole("checkbox", { name: "Select all" }));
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
    await user.click(screen.getByRole("combobox", { name: "Rows per page" }));
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["10", "50"]);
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
  });
});
