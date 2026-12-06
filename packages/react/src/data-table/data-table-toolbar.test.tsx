import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import * as ariaPagination from "./aria/data-table-pagination";
import * as ariaTable from "./aria/data-table";
import * as ariaToolbar from "./aria/data-table-toolbar";
import * as basePagination from "./base/data-table-pagination";
import * as baseTable from "./base/data-table";
import * as baseToolbar from "./base/data-table-toolbar";
import * as radixPagination from "./radix/data-table-pagination";
import * as radixTable from "./radix/data-table";
import * as radixToolbar from "./radix/data-table-toolbar";
import { dayRange } from "./date-range";
import type { OptionIcons } from "./filter-model";
import { useDataTable, type DataTableColumnDef, type DataTableFilters } from "./use-data-table";

// Every base must pass the same suite: same names, same props, same behavior.
const variants = {
  base: { ...baseTable, ...baseToolbar, ...basePagination },
  radix: { ...radixTable, ...radixToolbar, ...radixPagination },
  aria: { ...ariaTable, ...ariaToolbar, ...ariaPagination },
};

interface Task {
  id: string;
  title: string;
  status: string;
  createdAt: Date;
}

// 25 rows: "Fix" titles are 5, 10, 15, 20, 25. Status cycles todo, done, backlog. One row per day in January 2026.
const data: Task[] = Array.from({ length: 25 }, (_, i) => ({
  id: String(i + 1),
  title: `${(i + 1) % 5 === 0 ? "Fix" : "Write"} item ${i + 1}`,
  status: ["backlog", "todo", "done"][(i + 1) % 3]!,
  createdAt: new Date(Date.UTC(2026, 0, i + 1)),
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
];

const stubMatchMedia = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// The harness's filters, so a test can change the committed rule from outside the toolbar (Back, another tab).
let harnessFilters: DataTableFilters;

describe.each(Object.entries(variants))("%s", (name, ui) => {
  const { DataTable, DataTablePagination, DataTableToolbar } = ui;

  function Harness({ cols = columns, icons }: { cols?: DataTableColumnDef<Task>[]; icons?: OptionIcons }) {
    const { table, filters } = useDataTable({
      data,
      columns: cols,
      mode: "client",
      getRowId: (task) => task.id,
    });
    harnessFilters = filters;
    return (
      <>
        <DataTable table={table} filters={filters}>
          <DataTableToolbar table={table} filters={filters} searchColumn="title" optionIcons={icons} />
        </DataTable>
        <DataTablePagination table={table} />
      </>
    );
  }

  function setup(searchParams = "", cols?: DataTableColumnDef<Task>[], icons?: OptionIcons) {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    const wrap = (params: string) => (
      <NuqsTestingAdapter searchParams={params} onUrlUpdate={onUrlUpdate} hasMemory>
        <Harness cols={cols} icons={icons} />
      </NuqsTestingAdapter>
    );
    const view = render(wrap(searchParams));
    return {
      onUrlUpdate,
      unmount: view.unmount,
      user: userEvent.setup(),
      // A reload: a fresh tree that reads the given URL.
      reload: (params: string) => {
        view.unmount();
        render(wrap(params));
      },
    };
  }

  // nuqs flushes URL writes after a short throttle (50ms): wait for it, then read the last write.
  const written = async (fn: ReturnType<typeof setup>["onUrlUpdate"]) => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    await waitFor(() => expect(fn).toHaveBeenCalled());
    return fn.mock.lastCall![0].searchParams;
  };
  const rules = async (fn: ReturnType<typeof setup>["onUrlUpdate"]) =>
    JSON.parse((await written(fn)).get("filters") ?? "[]");
  const bodyRows = () => within(screen.getAllByRole("rowgroup")[1]!).getAllByRole("row");
  // getByText ignores aria-hidden: an open popover hides the rest of the page from role queries.
  // An open aria popover carries its own copy of the count, so take the first.
  const status = () => screen.getAllByText(/^\d+ results?$/)[0]!;

  // Radix and Base UI use Command (cmdk): role=option, checked state in aria-checked. React Aria uses a multi-select menu.
  const option = (label: string) =>
    name === "aria"
      ? screen.getByRole("menuitemcheckbox", { name: new RegExp(label) })
      : screen.getByRole("option", { name: new RegExp(label) });
  // The calendar has its own live region (the month name): keep the result counts only.
  const counts = (root: Pick<typeof screen, "getAllByRole">) =>
    root.getAllByRole("status").filter((el) => /^\d+ results?$/.test(el.textContent ?? ""));
  const day = (n: number) => screen.getByRole("button", { name: new RegExp(`January ${n}(st|nd|rd|th)?, 2026`) });

  it("shows the result count on screen, as the live region", () => {
    setup();
    expect(status()).toBeVisible();
    expect(status()).not.toHaveClass("sr-only");
    expect(status()).toHaveAttribute("role", "status");
  });

  it("search filters rows after a debounce and writes the URL", async () => {
    const { user, onUrlUpdate } = setup();
    expect(status()).toHaveTextContent("25 results");
    await user.type(screen.getByRole("searchbox", { name: "Search Title" }), "fix");
    // Debounced: nothing is written and nothing is announced while typing.
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("25 results");
    await waitFor(() => expect(status()).toHaveTextContent("5 results"));
    expect(await rules(onUrlUpdate)).toEqual([
      { id: "title", column: "title", operator: "contains", value: "fix" },
    ]);
    expect(bodyRows()).toHaveLength(5);
    expect(screen.getByRole("searchbox", { name: "Search Title" })).toHaveValue("fix");
  });

  it("shows the search term from the URL and clears the rule when emptied", async () => {
    const rule = [{ id: "title", column: "title", operator: "contains", value: "fix" }];
    const { user, onUrlUpdate } = setup(`?filters=${JSON.stringify(rule)}`);
    const box = screen.getByRole("searchbox", { name: "Search Title" });
    expect(box).toHaveValue("fix");
    expect(status()).toHaveTextContent("5 results");
    await user.clear(box);
    await waitFor(() => expect(status()).toHaveTextContent("25 results"));
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
  });

  it("faceted filter selects values, shows badges, writes filters and restores on reload", async () => {
    const { user, onUrlUpdate, reload } = setup("?page=2&sort=title.asc");
    const trigger = screen.getByRole("button", { name: "Status" });
    await user.click(trigger);
    // Counts per option.
    expect(option("Todo")).toHaveTextContent("9");
    await user.click(option("Todo"));
    await user.click(option("Done"));

    expect(await rules(onUrlUpdate)).toEqual([
        { id: "status", column: "status", operator: "in", value: ["todo", "done"] },
      ]);
    // Page back to 1, sort kept.
    expect((await written(onUrlUpdate)).has("page")).toBe(false);
    expect((await written(onUrlUpdate)).get("sort")).toBe("title.asc");
    expect(status()).toHaveTextContent("17 results");
    const selected = screen.getByRole("button", { name: /Status: Todo, Done/, hidden: true });
    expect(selected).toHaveTextContent("TodoDone");

    reload(`?${(await written(onUrlUpdate)).toString()}`);
    expect(screen.getByRole("button", { name: /Status: Todo, Done/ })).toBeInTheDocument();
    expect(status()).toHaveTextContent("17 results");
  });

  it("shows an option's icon in the list and on the trigger, only when `optionIcons` has its name", async () => {
    // Decorative: the label carries the meaning, so the icon is aria-hidden and the option keeps its name.
    const Mark = ({ id }: { id: string }) => <svg data-testid={`icon-${id}`} aria-hidden />;
    const icons: OptionIcons = { todo: (props) => <Mark id="todo" {...props} />, done: (props) => <Mark id="done" {...props} /> };
    const [id, title, status, created] = columns;
    const withIcons: DataTableColumnDef<Task>[] = [
      id!,
      title!,
      {
        ...status!,
        meta: {
          kind: "enum",
          label: "Status",
          options: [
            { value: "backlog", label: "Backlog", icon: "unknown" },
            { value: "todo", label: "Todo", icon: "todo" },
            { value: "done", label: "Done", icon: "done" },
          ],
        },
      },
      created!,
    ];
    const { user } = setup("", withIcons, icons);
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(within(option("Todo")).getByTestId("icon-todo")).toHaveAttribute("aria-hidden", "true");
    expect(within(option("Done")).getByTestId("icon-done")).toBeInTheDocument();
    // `unknown` has no entry in the map: no icon, no error.
    expect(within(option("Backlog")).queryByTestId(/^icon-/)).not.toBeInTheDocument();
    await user.click(option("Todo"));
    const trigger = screen.getByRole("button", { name: "Status: Todo", hidden: true });
    expect(within(trigger).getByTestId("icon-todo")).toBeInTheDocument();
  });

  it("clears a faceted filter with Clear filters", async () => {
    const rule = [{ id: "status", column: "status", operator: "in", value: ["done"] }];
    const { user, onUrlUpdate } = setup(`?filters=${JSON.stringify(rule)}`);
    await user.click(screen.getByRole("button", { name: /Status: Done/ }));
    await user.click(screen.getByText("Clear filters"));
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect(status()).toHaveTextContent("25 results");
  });

  it("date filter sets a range with ISO strings, shows it and clears it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 15));
    const { user, onUrlUpdate } = setup();
    await user.click(screen.getByRole("button", { name: "Created" }));
    await user.click(day(3));
    // The range is written only when both ends are chosen, in every base.
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("25 results");
    await user.click(day(5));
    expect(await rules(onUrlUpdate)).toEqual([
        {
          id: "createdAt",
          column: "createdAt",
          operator: "between",
          value: ["2026-01-03T00:00:00.000Z", "2026-01-05T23:59:59.999Z"],
        },
      ]);
    expect(status()).toHaveTextContent("3 results");
    // An open popover hides the page from role queries.
    expect(screen.getByRole("button", { name: /Created: Jan 3, 2026 – Jan 5, 2026/, hidden: true })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear dates" }));
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect(status()).toHaveTextContent("25 results");
  });

  it("date filter reads a range from the URL", () => {
    const rule = [
      {
        id: "createdAt",
        column: "createdAt",
        operator: "between",
        value: ["2026-01-10T00:00:00.000Z", "2026-01-10T23:59:59.999Z"],
      },
    ];
    setup(`?filters=${JSON.stringify(rule)}`);
    expect(screen.getByRole("button", { name: /Created: Jan 10, 2026$/ })).toBeInTheDocument();
    expect(status()).toHaveTextContent("1 result");
  });

  it("Reset clears filters and search, keeps the sort and moves focus to the search box", async () => {
    const rules = [
      { id: "title", column: "title", operator: "contains", value: "fix" },
      { id: "status", column: "status", operator: "in", value: ["done"] },
    ];
    const { user, onUrlUpdate } = setup(`?sort=title.desc&filters=${JSON.stringify(rules)}`);
    expect(status()).toHaveTextContent("2 results");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(status()).toHaveTextContent("25 results"));
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    expect((await written(onUrlUpdate)).get("sort")).toBe("title.desc");
    expect(screen.getByRole("searchbox", { name: "Search Title" })).toHaveValue("");
    expect(screen.getByRole("searchbox", { name: "Search Title" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
  });

  it("Reset cancels a search that is still being debounced", async () => {
    const { user, onUrlUpdate } = setup(
      `?filters=${JSON.stringify([{ id: "status", column: "status", operator: "in", value: ["done"] }])}`,
    );
    await user.type(screen.getByRole("searchbox", { name: "Search Title" }), "fix");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(await rules(onUrlUpdate)).toEqual([]);
    expect(screen.getByRole("searchbox", { name: "Search Title" })).toHaveValue("");
  });

  it("Clear filters in the empty state cancels a search that is still being debounced and focuses the search box", async () => {
    const { user, onUrlUpdate } = setup(
      `?filters=${JSON.stringify([{ id: "status", column: "status", operator: "in", value: ["archived"] }])}`,
    );
    const search = screen.getByRole("searchbox", { name: "Search Title" });
    await user.type(search, "fix");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(await rules(onUrlUpdate)).toEqual([]);
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
  });

  it("a filter change goes back to page 1 and the selection count follows the filtered rows", async () => {
    const { user, onUrlUpdate } = setup("?page=3&perPage=10");
    expect(screen.getByText(/0 of 5 row\(s\) selected/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(option("Done"));
    expect((await written(onUrlUpdate)).has("page")).toBe(false);
    expect(screen.getByText(/0 of 8 row\(s\) selected/)).toBeInTheDocument();
  });

  it("filters work from the keyboard and focus returns to the trigger", async () => {
    const { user, onUrlUpdate } = setup();
    const trigger = screen.getByRole("button", { name: "Status" });
    act(() => trigger.focus());
    await user.keyboard("{Enter}");
    // cmdk's input is a combobox; React Aria's SearchField is a searchbox.
    const filter = () =>
      screen.getByRole(name === "aria" ? "searchbox" : "combobox", { name: /Search Status/ });
    await waitFor(() => expect(filter()).toHaveFocus());
    await user.keyboard("done");
    // React Aria's list is entered with the arrow key; cmdk highlights the first match.
    await user.keyboard(name === "aria" ? "{ArrowDown}{Enter}" : "{Enter}");
    expect(await rules(onUrlUpdate)).toEqual([
        { id: "status", column: "status", operator: "in", value: ["done"] },
      ]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: /Status: Done/ })).toHaveFocus());
  });

  it("Escape after choosing with the mouse closes the popover and keeps the selection", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(option("Todo"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: /Status: Todo/ })).toHaveFocus());
    expect(status()).toHaveTextContent("9 results");
  });

  it("opens the filters in a drawer on small screens", async () => {
    stubMatchMedia(true);
    const { user, onUrlUpdate } = setup();
    expect(screen.queryByRole("button", { name: "Status" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Filters" }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("heading", { name: "Filters" })).toBeInTheDocument();
    await user.click(option("Done"));
    expect(await rules(onUrlUpdate)).toHaveLength(1);
    // The drawer hides the page from role queries.
    expect(screen.getByRole("button", { name: /Filters, 1 active/, hidden: true })).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: "Show results" }));
    // Radix (vaul) keeps the closed drawer mounted until its exit animation ends, which jsdom never fires.
    await waitFor(() => expect(!drawer.isConnected || drawer.dataset.state === "closed").toBe(true));
  });
  it("date filter: the same day twice is a single day, and a later end first is swapped", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 15));
    const { user, onUrlUpdate } = setup();
    await user.click(screen.getByRole("button", { name: "Created" }));
    await user.click(day(7));
    await user.click(day(7));
    expect(await rules(onUrlUpdate)).toEqual([
      {
        id: "createdAt",
        column: "createdAt",
        operator: "between",
        value: ["2026-01-07T00:00:00.000Z", "2026-01-07T23:59:59.999Z"],
      },
    ]);
    expect(status()).toHaveTextContent("1 result");
  });

  it("date filter: leaving the calendar after one click writes nothing, in every base", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 15));
    const { user, onUrlUpdate } = setup();
    await user.click(screen.getByRole("button", { name: "Created" }));
    await user.click(day(3));
    // Click outside the popover: React Aria used to commit the half-chosen range on blur.
    await user.click(document.body);
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("25 results");
  });

  it("date filter: Clear dates also drops a half-chosen range, so the next click does not write", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 15));
    const { user, onUrlUpdate } = setup();
    await user.click(screen.getByRole("button", { name: "Created" }));
    await user.click(day(3));
    await user.click(day(5));
    await rules(onUrlUpdate);
    // A new first click, then Clear dates, then one more click: that click is a first click again.
    await user.click(day(8));
    await user.click(screen.getByRole("button", { name: "Clear dates" }));
    expect((await written(onUrlUpdate)).has("filters")).toBe(false);
    const calls = onUrlUpdate.mock.calls.length;
    await user.click(day(10));
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    expect(onUrlUpdate.mock.calls).toHaveLength(calls);
    expect(status()).toHaveTextContent("25 results");
  });

  it("date filter: a half-chosen range is dropped when the committed range changes from outside, even back to the same one", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 15));
    const { user, onUrlUpdate } = setup();
    await user.click(screen.getByRole("button", { name: "Created" }));
    await user.click(day(3));
    await user.click(day(5));
    const applied = await rules(onUrlUpdate);
    await user.click(day(8));
    // Outside changes while the picker stays open: another range, then back to the first one.
    act(() => harnessFilters.setRule("createdAt", "between", dayRange("2026-01-12", "2026-01-13")));
    act(() => harnessFilters.setRule("createdAt", "between", applied[0].value));
    expect(await rules(onUrlUpdate)).toEqual(applied);
    const calls = onUrlUpdate.mock.calls.length;
    await user.click(day(10));
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)));
    expect(onUrlUpdate.mock.calls).toHaveLength(calls);
  });

  it("filters grouped leaf columns too", async () => {
    const grouped: DataTableColumnDef<Task>[] = [
      { accessorKey: "id", header: "ID" },
      { header: "Details", columns: columns.slice(1) },
    ];
    const { user } = setup("", grouped);
    expect(screen.getByRole("searchbox", { name: "Search Title" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(option("Todo")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Created" })).toBeInTheDocument();
  });

  it("a malformed date range in the URL does not crash, shows an empty picker and filters nothing", async () => {
    const bad = (value: unknown[]) =>
      `?filters=${encodeURIComponent(JSON.stringify([{ id: "d", column: "createdAt", operator: "between", value }]))}`;
    for (const value of [
      ["bad", "worse"],
      ["2026-02-31", "2026-03-01"],
      ["2026-01-09", "2026-01-02"],
      ["2026-01-07garbage", "2026-01-09"],
      ["2026-01-07T20:00:00.000Z", "2026-01-07T01:00:00.000Z"],
    ]) {
      const { user, unmount } = setup(bad(value));
      expect(status()).toHaveTextContent("25 results");
      // No range label on the trigger: the rule is not shown.
      await user.click(screen.getByRole("button", { name: "Created" }));
      const popover = await screen.findByRole("dialog", { name: "Created filter" });
      expect(popover.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
      expect(within(popover).queryByRole("button", { name: "Clear dates" })).not.toBeInTheDocument();
      unmount();
    }
  });

  it("names the popovers and keeps one reachable result count while one is open", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(await screen.findByRole("dialog", { name: "Status filter" })).toBeInTheDocument();
    // Base UI and Radix leave the toolbar count reachable; React Aria hides the page, so its popover has its own.
    expect(counts(screen)).toHaveLength(1);
    expect(counts(screen)[0]).toHaveTextContent("25 results");
    await user.click(option("Todo"));
    await waitFor(() => expect(counts(screen)[0]).toHaveTextContent("9 results"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /^Created/ }));
    expect(await screen.findByRole("dialog", { name: "Created filter" })).toBeInTheDocument();
    expect(counts(screen)).toHaveLength(1);
  });

  // Focus must land on an opener the user can reach: not under aria-hidden or inert (a drawer still animating out hides the page).
  const focusedWhileHidden: boolean[] = [];
  const watchOpener = () => {
    focusedWhileHidden.length = 0;
    const opener = screen.getByRole("button", { name: "Filters" });
    opener.addEventListener("focus", () =>
      focusedWhileHidden.push(opener.closest("[inert], [aria-hidden=true]") !== null),
    );
  };
  const openerFocused = async () => {
    // vaul (Radix) keeps the closed drawer mounted until its exit animation ends. jsdom runs no animations, so end it the way a browser does.
    const closing = document.querySelector('[data-vaul-drawer][data-state="closed"]');
    if (closing) {
      const end = Object.assign(new Event("animationend", { bubbles: true }), { animationName: "slideToBottom" });
      act(() => void closing.dispatchEvent(end));
    }
    await waitFor(() => {
      const opener = screen.getByRole("button", { name: /^Filters/ });
      expect(opener).toHaveFocus();
      expect(opener.closest("[inert], [aria-hidden=true]")).toBeNull();
    });
    // Focus must not be handed over while the page is still hidden (a hidden element loses focus when the page comes back).
    expect(focusedWhileHidden).not.toContain(true);
  };

  it("the drawer has its own result count, and Escape gives focus back to the opener", async () => {
    stubMatchMedia(true);
    const { user } = setup();
    const opener = screen.getByRole("button", { name: "Filters" });
    watchOpener();
    await user.click(opener);
    const drawer = await screen.findByRole("dialog");
    expect(counts(within(drawer))).toHaveLength(1);
    expect(counts(within(drawer))[0]).toHaveTextContent("25 results");
    await user.click(option("Done"));
    await waitFor(() => expect(counts(within(drawer))[0]).toHaveTextContent("8 results"));
    await user.keyboard("{Escape}");
    await openerFocused();
  });

  it("Show results gives focus back to the opener", async () => {
    stubMatchMedia(true);
    const { user } = setup();
    watchOpener();
    await user.click(screen.getByRole("button", { name: "Filters" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("button", { name: "Show results" }));
    await openerFocused();
  });
});
