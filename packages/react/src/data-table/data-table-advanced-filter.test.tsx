import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import * as ariaAdvanced from "./aria/data-table-advanced-filter";
import * as ariaTable from "./aria/data-table";
import * as ariaToolbar from "./aria/data-table-toolbar";
import * as baseAdvanced from "./base/data-table-advanced-filter";
import * as baseTable from "./base/data-table";
import * as baseToolbar from "./base/data-table-toolbar";
import * as radixAdvanced from "./radix/data-table-advanced-filter";
import * as radixTable from "./radix/data-table";
import * as radixToolbar from "./radix/data-table-toolbar";
import { useDataTable, type DataTableColumnDef, type DataTableFilters } from "./use-data-table";

// Every base must pass the same suite: same names, same props, same behavior.
const variants = {
  base: { ...baseTable, ...baseToolbar, ...baseAdvanced },
  radix: { ...radixTable, ...radixToolbar, ...radixAdvanced },
  aria: { ...ariaTable, ...ariaToolbar, ...ariaAdvanced },
};

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: Date;
  hours: number;
  blocked: boolean;
}

// 25 rows: "Fix" titles are 5, 10, 15, 20, 25. Status cycles backlog, todo, done. hours = row number.
const data: Task[] = Array.from({ length: 25 }, (_, i) => ({
  id: String(i + 1),
  title: `${(i + 1) % 5 === 0 ? "Fix" : "Write"} item ${i + 1}`,
  status: ["backlog", "todo", "done"][(i + 1) % 3]!,
  createdAt: new Date(Date.UTC(2026, 0, i + 1)),
  hours: i + 1,
  blocked: i % 2 === 0,
}));

const columns: DataTableColumnDef<Task>[] = [
  { accessorKey: "id", header: "ID" },
  { accessorKey: "title", header: "Title", meta: { kind: "text", label: "Title" } },
  {
    accessorKey: "status",
    header: "Status",
    meta: {
      kind: "enum",
      label: "Status",
      options: [
        { value: "backlog", label: "Backlog" },
        { value: "todo", label: "Todo" },
        { value: "done", label: "Done" },
      ],
    },
  },
  { accessorKey: "createdAt", header: "Created", meta: { kind: "date", label: "Created" } },
  { accessorKey: "hours", header: "Hours", meta: { kind: "number", label: "Hours" } },
  { accessorKey: "blocked", header: "Blocked", meta: { kind: "boolean", label: "Blocked" } },
];

const stubMatchMedia = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

afterEach(() => vi.unstubAllGlobals());

describe.each(Object.entries(variants))("%s", (name, ui) => {
  const { DataTable, DataTableToolbar, DataTableAdvancedFilter } = ui;

  function Harness({ searchColumn = "title" }: { searchColumn?: string }) {
    const { table, filters } = useDataTable({
      data,
      columns,
      mode: "client",
      getRowId: (task) => task.id,
    });
    outside.setModel = filters.setModel;
    return (
      <DataTable table={table}>
        <DataTableToolbar table={table} filters={filters} searchColumn={searchColumn}>
          <DataTableAdvancedFilter table={table} filters={filters} />
        </DataTableToolbar>
      </DataTable>
    );
  }

  // An edit from outside the builder (Back, another tab, a recipe) goes straight to the URL state, without a click that would close the popover.
  const outside = { setModel: (() => {}) as DataTableFilters["setModel"] };
  function setup(searchParams = "", searchColumn?: string) {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    const wrap = (params: string) => (
      <NuqsTestingAdapter searchParams={params} onUrlUpdate={onUrlUpdate} hasMemory>
        <Harness searchColumn={searchColumn} />
      </NuqsTestingAdapter>
    );
    const view = render(wrap(searchParams));
    return {
      onUrlUpdate,
      user: userEvent.setup(),
      // A reload: a fresh tree that reads the given URL.
      reload: (params: string) => {
        view.unmount();
        render(wrap(params));
      },
    };
  }
  type Setup = ReturnType<typeof setup>;
  const edit = (rules: (rules: any[]) => unknown[]) =>
    act(() => outside.setModel((prev) => ({ ...prev, rules: rules(prev.rules) as never })));

  // nuqs flushes URL writes after a short throttle (50ms): wait for it, then read the last write.
  const written = async (fn: Setup["onUrlUpdate"]) => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    await waitFor(() => expect(fn).toHaveBeenCalled());
    return fn.mock.lastCall![0].searchParams;
  };
  const rules = async (fn: Setup["onUrlUpdate"]) => JSON.parse((await written(fn)).get("filters") ?? "[]");
  const idless = (list: { id: string }[]) => list.map(({ id: _id, ...rule }) => rule);
  const pastDebounce = () => act(() => new Promise((resolve) => setTimeout(resolve, 450)));
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 120)));

  const status = () => screen.getAllByText(/^\d+ results?$/)[0]!;
  const opener = () => screen.getByRole("button", { name: /^Advanced filters/, hidden: true });
  const open = async (user: Setup["user"]) => {
    await user.click(opener());
    return screen.findByRole("dialog", { name: "Advanced filters" });
  };
  // React Aria's select trigger is a button named "<value> <label>"; the others are comboboxes named by their label.
  const control = (label: string) =>
    name === "aria"
      ? screen.getByRole("button", { name: new RegExp(`${label}$`) })
      : screen.getByRole("combobox", { name: label });
  const choose = async (user: Setup["user"], label: string, option: string) => {
    await user.click(control(label));
    await user.click(await screen.findByRole("option", { name: option }));
  };
  const optionNames = async (user: Setup["user"], label: string) => {
    await user.click(control(label));
    const listbox = await screen.findByRole("listbox");
    const names = within(listbox).getAllByRole("option").map((o) => o.textContent);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    return names;
  };
  const addRow = (user: Setup["user"]) => user.click(screen.getByRole("button", { name: "Add filter" }));
  const row = (n: number, of: number) => screen.getByRole("group", { name: `Filter ${n} of ${of}` });
  const facetOption = (label: string) =>
    name === "aria"
      ? screen.getByRole("menuitemcheckbox", { name: new RegExp(label) })
      : screen.getByRole("option", { name: new RegExp(label) });
  const urlFor = (model: unknown[], join?: string) =>
    `?filters=${encodeURIComponent(JSON.stringify(model))}${join ? `&join=${join}` : ""}`;

  it("has a Filters trigger with the number of active rules", () => {
    setup();
    expect(opener()).toHaveAccessibleName("Advanced filters");
    expect(opener()).toHaveTextContent("Filters");
  });

  it("counts the rules of the URL on the trigger", () => {
    setup(urlFor([{ id: "a", column: "hours", operator: "gt", value: 3 }]));
    expect(opener()).toHaveAccessibleName("Advanced filters, 1 active");
    expect(opener()).toHaveTextContent("1");
  });

  it("Add filter adds a labelled row, moves focus to its column select and writes nothing", async () => {
    const { user, onUrlUpdate } = setup();
    const dialog = await open(user);
    expect(within(dialog).getByText(/No filters yet/)).toBeInTheDocument();
    await addRow(user);
    expect(row(1, 1)).toBeInTheDocument();
    await waitFor(() => expect(control("Filter 1 column")).toHaveFocus());
    expect(control("Filter 1 operator")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toBeInTheDocument();
    await settle();
    // An incomplete rule is a draft: not in the URL, no change in the count, badge stays off.
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("25 results");
    expect(opener()).toHaveAccessibleName("Advanced filters");
  });

  it("lists the operators of each column kind with human labels", async () => {
    const { user } = setup();
    await open(user);
    await addRow(user);
    expect(await optionNames(user, "Filter 1 operator")).toEqual([
      "is", "is not", "contains", "does not contain", "is empty", "is not empty",
    ]);
    await choose(user, "Filter 1 column", "Hours");
    expect(await optionNames(user, "Filter 1 operator")).toEqual([
      "is", "is not", "is less than", "is at most", "is greater than", "is at least", "is between", "is empty", "is not empty",
    ]);
    await choose(user, "Filter 1 column", "Created");
    expect(await optionNames(user, "Filter 1 operator")).toEqual([
      "is before", "is on or before", "is after", "is on or after", "is between", "is empty", "is not empty",
    ]);
    await choose(user, "Filter 1 column", "Status");
    expect(await optionNames(user, "Filter 1 operator")).toEqual(["is", "is not", "is in", "is not in", "is empty", "is not empty"]);
    await choose(user, "Filter 1 column", "Blocked");
    expect(await optionNames(user, "Filter 1 operator")).toEqual(["is", "is empty", "is not empty"]);
  });

  it("shows the value control that fits the column kind and the operator", async () => {
    const { user } = setup();
    await open(user);
    await addRow(user);
    // text
    expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toBeInTheDocument();
    await choose(user, "Filter 1 operator", "is empty");
    expect(screen.queryByRole("textbox", { name: "Filter 1 value" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter 1 value" })).not.toBeInTheDocument();
    // number
    await choose(user, "Filter 1 column", "Hours");
    expect(screen.getByRole("spinbutton", { name: "Filter 1 value" })).toBeInTheDocument();
    await choose(user, "Filter 1 operator", "is between");
    expect(screen.getByRole("spinbutton", { name: "Filter 1 value from" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Filter 1 value to" })).toBeInTheDocument();
    // date
    await choose(user, "Filter 1 column", "Created");
    await choose(user, "Filter 1 operator", "is before");
    expect(screen.getByLabelText("Filter 1 value")).toHaveAttribute("type", "date");
    await choose(user, "Filter 1 operator", "is between");
    expect(screen.getByLabelText("Filter 1 value from")).toHaveAttribute("type", "date");
    expect(screen.getByLabelText("Filter 1 value to")).toHaveAttribute("type", "date");
    // enum: one value is a select, several are toggle buttons
    await choose(user, "Filter 1 column", "Status");
    expect(control("Filter 1 value")).toBeInTheDocument();
    await choose(user, "Filter 1 operator", "is in");
    const group = screen.getByRole("group", { name: "Filter 1 value" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["Backlog", "Todo", "Done"]);
    // boolean
    await choose(user, "Filter 1 column", "Blocked");
    expect(control("Filter 1 value")).toBeInTheDocument();
    await user.click(control("Filter 1 value"));
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["True", "False"]);
  });

  it("changing the column resets the operator and the value", async () => {
    const { user, onUrlUpdate } = setup(urlFor([{ id: "a", column: "title", operator: "contains", value: "fix" }]));
    await open(user);
    expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toHaveValue("fix");
    await choose(user, "Filter 1 column", "Hours");
    expect(control("Filter 1 operator")).toHaveTextContent("is");
    expect(screen.getByRole("spinbutton", { name: "Filter 1 value" })).toHaveValue(null);
    // The rule has no value any more: it leaves the URL but stays in the builder, with the same row.
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect(row(1, 1)).toBeInTheDocument();
    expect(status()).toHaveTextContent("25 results");
  });

  it("an incomplete rule is not written; a complete one is, with a page reset", async () => {
    const { user, onUrlUpdate } = setup("?page=2&sort=title.asc");
    await open(user);
    await addRow(user);
    await choose(user, "Filter 1 operator", "contains");
    await settle();
    expect(onUrlUpdate).not.toHaveBeenCalled();

    await user.type(screen.getByRole("textbox", { name: "Filter 1 value" }), "fix");
    // Debounced like the search box: nothing yet.
    expect(onUrlUpdate).not.toHaveBeenCalled();
    await waitFor(() => expect(status()).toHaveTextContent("5 results"));
    const params = await written(onUrlUpdate);
    expect(idless(JSON.parse(params.get("filters")!))).toEqual([{ column: "title", operator: "contains", value: "fix" }]);
    // Page back to 1, sort kept.
    expect(params.has("page")).toBe(false);
    expect(params.get("sort")).toBe("title.asc");
    expect(opener()).toHaveAccessibleName("Advanced filters, 1 active");
  });

  it("writes a number range and holds an out-of-order one back", async () => {
    const { user, onUrlUpdate } = setup();
    await open(user);
    await addRow(user);
    await choose(user, "Filter 1 column", "Hours");
    await choose(user, "Filter 1 operator", "is between");
    await user.type(screen.getByRole("spinbutton", { name: "Filter 1 value from" }), "6");
    await user.type(screen.getByRole("spinbutton", { name: "Filter 1 value to" }), "2");
    expect(await screen.findByRole("alert")).toHaveTextContent(/must not be above the second/);
    await settle();
    expect(onUrlUpdate).not.toHaveBeenCalled();

    await user.clear(screen.getByRole("spinbutton", { name: "Filter 1 value from" }));
    await user.type(screen.getByRole("spinbutton", { name: "Filter 1 value from" }), "2");
    await user.clear(screen.getByRole("spinbutton", { name: "Filter 1 value to" }));
    await user.type(screen.getByRole("spinbutton", { name: "Filter 1 value to" }), "6");
    await waitFor(() => expect(status()).toHaveTextContent("5 results"));
    expect(idless(await rules(onUrlUpdate))).toEqual([{ column: "hours", operator: "between", value: [2, 6] }]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("writes dates: a day for is before, whole UTC days for between", async () => {
    const { user, onUrlUpdate } = setup();
    await open(user);
    await addRow(user);
    await choose(user, "Filter 1 column", "Created");
    await choose(user, "Filter 1 operator", "is before");
    fireEvent.change(screen.getByLabelText("Filter 1 value"), { target: { value: "2026-01-04" } });
    await waitFor(() => expect(status()).toHaveTextContent("3 results"));
    expect(idless(await rules(onUrlUpdate))).toEqual([
      { column: "createdAt", operator: "lt", value: "2026-01-04T00:00:00.000Z" },
    ]);

    await choose(user, "Filter 1 operator", "is between");
    // The day does not carry over to a range: incomplete again.
    await waitFor(() => expect(status()).toHaveTextContent("25 results"));
    fireEvent.change(screen.getByLabelText("Filter 1 value from"), { target: { value: "2026-01-02" } });
    await settle();
    expect(status()).toHaveTextContent("25 results");
    fireEvent.change(screen.getByLabelText("Filter 1 value to"), { target: { value: "2026-01-04" } });
    await waitFor(() => expect(status()).toHaveTextContent("3 results"));
    expect(idless(await rules(onUrlUpdate))).toEqual([
      { column: "createdAt", operator: "between", value: ["2026-01-02T00:00:00.000Z", "2026-01-04T23:59:59.999Z"] },
    ]);
  });

  it("builds Status is in Todo, Done AND Hours between 2 and 6, and the join toggle writes it", async () => {
    const { user, onUrlUpdate } = setup();
    await open(user);
    await addRow(user);
    await choose(user, "Filter 1 column", "Status");
    await choose(user, "Filter 1 operator", "is in");
    const group = () => screen.getByRole("group", { name: "Filter 1 value" });
    await user.click(within(group()).getByRole("button", { name: "Todo" }));
    await user.click(within(group()).getByRole("button", { name: "Done" }));
    expect(within(group()).getByRole("button", { name: "Todo" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(status()).toHaveTextContent("17 results"));

    // The join selector appears with the second rule.
    expect(screen.queryByRole("combobox", { name: "Join filters with" })).not.toBeInTheDocument();
    await addRow(user);
    await choose(user, "Filter 2 column", "Hours");
    await choose(user, "Filter 2 operator", "is between");
    await user.type(screen.getByRole("spinbutton", { name: "Filter 2 value from" }), "2");
    await user.type(screen.getByRole("spinbutton", { name: "Filter 2 value to" }), "6");
    await waitFor(() => expect(status()).toHaveTextContent("3 results"));
    expect(idless(await rules(onUrlUpdate))).toEqual([
      { column: "status", operator: "in", value: ["todo", "done"] },
      { column: "hours", operator: "between", value: [2, 6] },
    ]);

    await choose(user, "Join filters with", "or");
    await waitFor(() => expect(status()).toHaveTextContent("19 results"));
    expect((await written(onUrlUpdate)).get("join")).toBe("or");
    // A third row shows the join as text.
    await addRow(user);
    expect(within(row(3, 3)).getByText("or")).toBeInTheDocument();
    await choose(user, "Join filters with", "and");
    await waitFor(() => expect(status()).toHaveTextContent("3 results"));
    expect((await written(onUrlUpdate)).has("join")).toBe(false);
  });

  it("restores the builder from the URL after a reload", async () => {
    const model = [
      { id: "a", column: "status", operator: "in", value: ["todo", "done"] },
      { id: "b", column: "hours", operator: "between", value: [2, 6] },
    ];
    const { user, reload } = setup(urlFor(model, "or"));
    reload(urlFor(model, "or"));
    expect(status()).toHaveTextContent("19 results");
    await open(user);
    expect(row(1, 2)).toBeInTheDocument();
    expect(control("Filter 1 column")).toHaveTextContent("Status");
    expect(control("Filter 1 operator")).toHaveTextContent("is in");
    const group = screen.getByRole("group", { name: "Filter 1 value" });
    expect(within(group).getByRole("button", { name: "Todo" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Backlog" })).toHaveAttribute("aria-pressed", "false");
    expect(control("Join filters with")).toHaveTextContent("or");
    expect(screen.getByRole("spinbutton", { name: "Filter 2 value from" })).toHaveValue(2);
    expect(screen.getByRole("spinbutton", { name: "Filter 2 value to" })).toHaveValue(6);
  });

  it("names every control and the Remove button after the rule", async () => {
    const { user } = setup(
      urlFor([
        { id: "a", column: "status", operator: "in", value: ["todo", "done"] },
        { id: "b", column: "title", operator: "contains", value: "fix" },
      ]),
    );
    const dialog = await open(user);
    expect(row(1, 2)).toBeInTheDocument();
    expect(row(2, 2)).toBeInTheDocument();
    expect(within(row(1, 2)).getByText("Where")).toBeInTheDocument();
    for (const control of within(dialog).getAllByRole("textbox")) expect(control).toHaveAccessibleName();
    expect(screen.getByRole("button", { name: "Remove filter: Status is in Todo, Done" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter: Title contains fix" })).toBeInTheDocument();
  });

  it("Remove drops the rule from the URL and moves focus to the next row, then the previous one, then Add filter", async () => {
    const { user, onUrlUpdate } = setup(
      urlFor([
        { id: "a", column: "status", operator: "in", value: ["todo"] },
        { id: "b", column: "title", operator: "contains", value: "fix" },
        { id: "c", column: "hours", operator: "gt", value: 3 },
      ]),
    );
    await open(user);
    await user.click(screen.getByRole("button", { name: "Remove filter: Title contains fix" }));
    expect(row(2, 2)).toBeInTheDocument();
    await waitFor(() => expect(control("Filter 2 column")).toHaveFocus());
    expect(control("Filter 2 column")).toHaveTextContent("Hours");
    expect((await rules(onUrlUpdate)).map((r: { id: string }) => r.id)).toEqual(["a", "c"]);

    await user.click(screen.getByRole("button", { name: "Remove filter: Hours is greater than 3" }));
    await waitFor(() => expect(control("Filter 1 column")).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Remove filter: Status is in Todo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add filter" })).toHaveFocus());
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect(status()).toHaveTextContent("25 results");
  });

  it("Clear all removes every rule, drafts included, and focuses Add filter", async () => {
    const { user, onUrlUpdate } = setup(urlFor([{ id: "a", column: "hours", operator: "gt", value: 3 }]));
    await open(user);
    await addRow(user);
    expect(row(2, 2)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.queryByRole("group", { name: /^Filter/ })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Add filter" })).toHaveFocus());
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect(status()).toHaveTextContent("25 results");
    expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
  });

  it("shows a faceted filter's rule in the builder, and builder edits show in the faceted filter, without dropping other rules", async () => {
    const title = { id: "a", column: "title", operator: "contains", value: "fix" };
    const { user, onUrlUpdate } = setup(urlFor([title]));
    // Faceted -> builder.
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(facetOption("Todo"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(idless(await rules(onUrlUpdate))).toEqual([
      { column: "title", operator: "contains", value: "fix" },
      { column: "status", operator: "in", value: ["todo"] },
    ]);

    await open(user);
    expect(control("Filter 2 column")).toHaveTextContent("Status");
    const group = screen.getByRole("group", { name: "Filter 2 value" });
    expect(within(group).getByRole("button", { name: "Todo" })).toHaveAttribute("aria-pressed", "true");
    // Builder -> faceted: choosing Done in the builder is what the faceted filter shows.
    await user.click(within(group).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toHaveValue("fix");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /^Status: Todo, Done/ })).toBeInTheDocument();
    expect(idless(await rules(onUrlUpdate))).toEqual([
      { column: "title", operator: "contains", value: "fix" },
      { column: "status", operator: "in", value: ["todo", "done"] },
    ]);
  });

  it("a builder rule with another operator on the same column is left alone by the faceted filter", async () => {
    const isNot = { id: "n", column: "status", operator: "neq", value: "backlog" };
    const { user, onUrlUpdate } = setup(urlFor([isNot]));
    // The faceted filter owns the `in` rule only: nothing selected yet.
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(facetOption("Done"));
    expect(await rules(onUrlUpdate)).toEqual([
      isNot,
      { id: expect.any(String), column: "status", operator: "in", value: ["done"] },
    ]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await open(user);
    expect(row(2, 2)).toBeInTheDocument();
    expect(control("Filter 1 operator")).toHaveTextContent("is not");
  });

  it("keeps a draft row when the faceted filter edits the URL", async () => {
    const { user } = setup();
    await open(user);
    await addRow(user);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(facetOption("Todo"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await open(user);
    // The draft stays in its row; the faceted rule follows.
    expect(row(1, 2)).toBeInTheDocument();
    expect(control("Filter 1 column")).toHaveTextContent("Title");
    expect(control("Filter 2 column")).toHaveTextContent("Status");
  });

  it("a pending typed value does not overwrite a newer value of the same rule", async () => {
    const { user, onUrlUpdate } = setup(urlFor([{ id: "a", column: "title", operator: "contains", value: "fix" }]), "none");
    await open(user);
    await user.type(screen.getByRole("textbox", { name: "Filter 1 value" }), "x");
    edit((rules) => rules.map((rule) => ({ ...rule, value: "other" })));
    await pastDebounce();
    expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toHaveValue("other");
    expect(idless(await rules(onUrlUpdate))).toEqual([{ column: "title", operator: "contains", value: "other" }]);
  });

  it("a pending typed value patches only its rule: a rule removed or added meanwhile stays that way", async () => {
    const a = { id: "a", column: "title", operator: "contains", value: "fix" };
    const b = { id: "b", column: "hours", operator: "gt", value: 3 };
    const facet = { id: "s", column: "status", operator: "in", value: ["todo"] };
    const { user, onUrlUpdate } = setup(urlFor([a, b]), "none");
    await open(user);
    await user.type(screen.getByRole("textbox", { name: "Filter 1 value" }), "x");
    edit((rules) => [rules[0], facet]);
    await pastDebounce();
    expect(await rules(onUrlUpdate)).toEqual([{ ...a, value: "fixx" }, facet]);
  });

  it("a draft that shares an id with a live toolbar rule is shown once and keeps its own row", async () => {
    const { user, onUrlUpdate } = setup(urlFor([{ id: "title", column: "title", operator: "contains", value: "fix" }]));
    await open(user);
    await user.clear(screen.getByRole("textbox", { name: "Filter 1 value" }));
    await waitFor(() => expect(status()).toHaveTextContent("25 results"));
    await settle();
    expect(row(1, 1)).toBeInTheDocument();
    // The builder rule is a draft now; the toolbar search writes a live rule with the same id.
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.type(screen.getByRole("searchbox", { name: "Search Title" }), "fix");
    await waitFor(() => expect(status()).toHaveTextContent(/^5 results$/));
    await open(user);
    expect(row(1, 2)).toBeInTheDocument();
    expect(row(2, 2)).toBeInTheDocument();
    // Removing the draft leaves the search alone.
    await user.click(screen.getAllByRole("button", { name: /^Remove filter/ })[0]!);
    await settle();
    expect(row(1, 1)).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search Title", hidden: true })).toHaveValue("fix");
    expect(status()).toHaveTextContent(/^5 results$/);
    expect(idless(await rules(onUrlUpdate))).toEqual([{ column: "title", operator: "contains", value: "fix" }]);
  });

  it("keeps a date rule written with is / is not, and lets it be edited, though the builder does not offer them", async () => {
    const { user } = setup(urlFor([{ id: "d", column: "createdAt", operator: "eq", value: "2026-01-03T00:00:00.000Z" }]));
    await open(user);
    expect(control("Filter 1 operator")).toHaveTextContent("is");
    expect(screen.getByLabelText("Filter 1 value")).toHaveValue("2026-01-03");
    expect((await optionNames(user, "Filter 1 operator"))[0]).toBe("is");
    await choose(user, "Filter 1 operator", "is between");
    expect(await optionNames(user, "Filter 1 operator")).not.toContain("is");
  });

  it("shows Reset when the only filter is an advanced rule on the search column", () => {
    setup(urlFor([{ id: "a", column: "title", operator: "eq", value: "Fix item 5" }]));
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });

  it("clears the join when the rules are removed down to one", async () => {
    const { user, onUrlUpdate } = setup(
      urlFor([
        { id: "a", column: "status", operator: "in", value: ["todo"] },
        { id: "b", column: "hours", operator: "gt", value: 3 },
      ], "or"),
    );
    await open(user);
    await user.click(screen.getByRole("button", { name: "Remove filter: Hours is greater than 3" }));
    const params = await written(onUrlUpdate);
    expect(params.has("join")).toBe(false);
    expect(JSON.parse(params.get("filters")!)).toHaveLength(1);
  });

  it("works from the keyboard", async () => {
    const { user, onUrlUpdate } = setup();
    act(() => opener().focus());
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Advanced filters" });
    // Where the popover puts initial focus differs per base (and arrives a moment after opening): start from Add filter.
    const add = screen.getByRole("button", { name: "Add filter" });
    act(() => add.focus());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(control("Filter 1 column")).toHaveFocus());
    // Tab to the operator and open it with the keyboard.
    await user.tab();
    expect(control("Filter 1 operator")).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "contains" }));
    // The select gives focus back to its trigger once its list has closed.
    await waitFor(() => expect(control("Filter 1 operator")).toHaveFocus());
    await user.tab();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Filter 1 value" })).toHaveFocus());
    await user.keyboard("fix");
    await waitFor(() => expect(status()).toHaveTextContent("5 results"));
    expect(idless(await rules(onUrlUpdate))).toEqual([{ column: "title", operator: "contains", value: "fix" }]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener()).toHaveFocus());
  });

  it("opens in a drawer on small screens, with its own result count", async () => {
    stubMatchMedia(true);
    const { user } = setup();
    // Beside the toolbar's own "Filters" button, so the visible text names it fully.
    expect(opener()).toHaveTextContent("Advanced filters");
    await user.click(opener());
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("heading", { name: "Advanced filters" })).toBeInTheDocument();
    const count = () =>
      within(drawer).getAllByRole("status").find((el) => /^\d+ results?$/.test(el.textContent ?? ""))!;
    expect(count()).toHaveTextContent("25 results");
    await user.click(within(drawer).getByRole("button", { name: "Add filter" }));
    await choose(user, "Filter 1 column", "Status");
    await choose(user, "Filter 1 operator", "is in");
    await user.click(within(drawer).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(count()).toHaveTextContent("8 results"));
    await user.click(within(drawer).getByRole("button", { name: "Show results" }));
    await waitFor(() => expect(!drawer.isConnected || drawer.dataset.state === "closed").toBe(true));
  });
});
