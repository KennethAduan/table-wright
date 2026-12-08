import { act, renderHook, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { useQueryState } from "nuqs";
import { useState } from "react";
import { useDataTable, useDataTableQuery, type DataTableColumnDef } from "./use-data-table";

// Hook behavior is base-agnostic, so this file runs once, not per base.
function setup(searchParams: string, hasMemory = false) {
  const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory={hasMemory}>
      {children}
    </NuqsTestingAdapter>
  );
  return { onUrlUpdate, wrapper };
}

describe("useDataTableQuery", () => {
  it("returns the parsed state and the toQuery result", () => {
    const { wrapper } = setup("?page=2&perPage=20&sort=title.asc");
    const { result } = renderHook(() => useDataTableQuery(), { wrapper });
    expect(result.current.state).toMatchObject({
      page: 2,
      perPage: 20,
      sort: [{ id: "title", desc: false }],
    });
    expect(result.current.query).toEqual({
      offset: 20,
      limit: 20,
      orderBy: [{ column: "title", direction: "asc" }],
      where: result.current.state.filters,
    });
    expect(result.current.query.where).toBe(result.current.state.filters);
  });

  it("keeps the query identity while the URL is the same and changes it with the URL", async () => {
    const { wrapper } = setup("?page=2");
    const { result, rerender } = renderHook(
      () => ({ table: useDataTableQuery(), page: useQueryState("page") }),
      { wrapper },
    );
    const first = result.current.table.query;
    rerender();
    expect(result.current.table.query).toBe(first);

    act(() => void result.current.page[1]("3"));
    await waitFor(() => expect(result.current.table.query.offset).toBe(20));
    expect(result.current.table.query).not.toBe(first);
  });
});

describe("useDataTable and useDataTableQuery together", () => {
  it("agree after nextPage and keep query identity when rows change", async () => {
    // hasMemory keeps URL writes, like a real router; without it the next render reads the initial URL again.
    const { wrapper } = setup("", true);
    const { result } = renderHook(
      () => {
        const [rows, setRows] = useState([{ id: "1" }]);
        return {
          setRows,
          url: useDataTableQuery(),
          dt: useDataTable({
            data: rows,
            columns: [{ accessorKey: "id" }],
            mode: "server",
            pageCount: 3,
            getRowId: (row) => row.id,
            shallow: true,
          }),
        };
      },
      { wrapper },
    );
    await act(async () => result.current.dt.table.nextPage());
    await waitFor(() => expect(result.current.url.query.offset).toBe(10));
    expect(result.current.dt.query).toEqual(result.current.url.query);

    const [a, b] = [result.current.url.query, result.current.dt.query];
    act(() => result.current.setRows([{ id: "2" }, { id: "3" }]));
    expect(result.current.url.query).toBe(a);
    expect(result.current.dt.query).toBe(b);
  });

  it("client mode: more rows on the same effective page keep the query identity", () => {
    const { wrapper } = setup("?page=1");
    const { result, rerender } = renderHook(
      ({ rows }: { rows: { id: string }[] }) =>
        useDataTable({ data: rows, columns: [{ accessorKey: "id" }], mode: "client" }),
      { wrapper, initialProps: { rows: [{ id: "1" }] } },
    );
    const first = result.current.query;
    rerender({ rows: [{ id: "1" }, { id: "2" }] });
    expect(result.current.query).toBe(first);
  });
});

describe("useDataTable server options", () => {
  const server = (shallow?: boolean) =>
    renderHook(
      () =>
        useDataTable({
          data: [{ id: "1" }],
          columns: [{ accessorKey: "id" }],
          mode: "server",
          pageCount: 3,
          getRowId: (row) => row.id,
          shallow,
        }),
      { wrapper: ctx.wrapper },
    );
  let ctx: ReturnType<typeof setup>;

  beforeEach(() => {
    ctx = setup("?page=2");
  });

  it("is not shallow by default", async () => {
    const { result } = server();
    await act(async () => result.current.table.nextPage());
    await waitFor(() =>
      expect(ctx.onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ options: expect.objectContaining({ shallow: false }) }),
      ),
    );
  });

  it("passes shallow: true to the URL update", async () => {
    const { result } = server(true);
    await act(async () => result.current.table.nextPage());
    await waitFor(() =>
      expect(ctx.onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ options: expect.objectContaining({ shallow: true }) }),
      ),
    );
  });

  it("returns the unclamped query", () => {
    ctx = setup("?page=9");
    expect(server().result.current.query.offset).toBe(80);
  });
});

describe("useDataTable filters", () => {
  interface Row {
    id: string;
    status: string;
    at: Date;
  }
  const rows: Row[] = Array.from({ length: 25 }, (_, i) => ({
    id: String(i + 1),
    status: i % 5 === 0 ? "done" : "todo",
    at: new Date(Date.UTC(2026, 0, i + 1)),
  }));
  const columns: DataTableColumnDef<Row>[] = [
    { accessorKey: "id" },
    { accessorKey: "status" },
    { accessorKey: "at" },
  ];
  const url = (rules: object[], join?: string) =>
    `?filters=${encodeURIComponent(JSON.stringify(rules))}${join ? `&join=${join}` : ""}`;
  const done = { id: "status", column: "status", operator: "in", value: ["done"] };
  const client = (searchParams: string, hasMemory = false) => {
    const ctx = setup(searchParams, hasMemory);
    const hook = renderHook(
      () => useDataTable({ data: rows, columns, mode: "client", getRowId: (row) => row.id }),
      { wrapper: ctx.wrapper },
    );
    return { ...ctx, ...hook };
  };

  it("client mode: evaluates the URL rules before sorting and paging", () => {
    const { result } = client(url([done]) + "&sort=id.desc&perPage=2&page=2");
    // 5 rows are "done" (1, 6, 11, 16, 21); sorted desc and paged by 2, page 2 holds 11 and 6.
    expect(result.current.table.getRowModel().rows.map((r) => r.id)).toEqual(["11", "6"]);
    expect(result.current.table.getPageCount()).toBe(3);
    expect(result.current.table.getRowCount()).toBe(5);
  });

  it("client mode: compares Date cells with ISO operands, and honors join", () => {
    const between = {
      id: "at",
      column: "at",
      operator: "between",
      value: ["2026-01-02T00:00:00.000Z", "2026-01-06T23:59:59.999Z"],
    };
    expect(client(url([between])).result.current.table.getRowCount()).toBe(5);
    // done is 1, 6, 11, 16, 21 and the range is 2..6: and keeps 6; or keeps 5 + 5 - 1 rows.
    expect(client(url([done, between])).result.current.table.getRowCount()).toBe(1);
    expect(client(url([done, between], "or")).result.current.table.getRowCount()).toBe(9);
  });

  it("client mode: a page beyond the filtered rows is clamped", () => {
    const { result } = client(url([done]) + "&page=9");
    expect(result.current.table.state.pagination.pageIndex).toBe(0);
  });

  it("setRule resets the page, writes only the changed keys and removes the rule with undefined", async () => {
    const { result, onUrlUpdate } = client("?page=2&sort=id.asc", true);
    await act(async () => result.current.filters.setRule("status", "in", ["done"]));
    await waitFor(() => expect(result.current.table.getRowCount()).toBe(5));
    const written = onUrlUpdate.mock.lastCall![0].searchParams;
    expect(JSON.parse(written.get("filters")!)).toEqual([done]);
    expect(written.get("sort")).toBe("id.asc");
    expect(written.has("page")).toBe(false);
    expect(written.has("join")).toBe(false);

    await act(async () => result.current.filters.setModel((prev) => ({ ...prev, join: "or" })));
    await waitFor(() => expect(onUrlUpdate.mock.lastCall![0].searchParams.get("join")).toBe("or"));

    await act(async () => result.current.filters.setRule("status", "in"));
    await waitFor(() => expect(result.current.table.getRowCount()).toBe(25));
    expect(onUrlUpdate.mock.lastCall![0].searchParams.has("filters")).toBe(false);
  });

  it("a batch of reset and two nextPage lands on page 3, not on a page clamped to the old filtered count", async () => {
    // One row matches at 2 per page (1 page); without the filter there are 25 rows.
    const one = { id: "id", column: "id", operator: "eq", value: "1" };
    const { result, onUrlUpdate } = client(url([one]) + "&perPage=2", true);
    expect(result.current.table.getRowCount()).toBe(1);
    act(() => {
      result.current.filters.reset();
      result.current.table.nextPage();
      result.current.table.nextPage();
    });
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const written = onUrlUpdate.mock.lastCall![0].searchParams;
    expect(written.get("page")).toBe("3");
    expect(written.has("filters")).toBe(false);
  });

  it("reset removes every rule and keeps the sort", async () => {
    const { result, onUrlUpdate } = client(url([done]) + "&sort=id.asc&page=1", true);
    await act(async () => result.current.filters.reset());
    await waitFor(() => expect(result.current.filters.model.rules).toEqual([]));
    const written = onUrlUpdate.mock.lastCall![0].searchParams;
    expect(written.has("filters")).toBe(false);
    expect(written.get("sort")).toBe("id.asc");
  });

  it("facetCounts ignores the column's own rule", () => {
    const { result } = client(url([done]));
    expect(result.current.filters.facetCounts("status")).toEqual({ done: 5, todo: 20 });
  });

  it("server mode: does not filter, has no facet counts, and query.where carries the model", async () => {
    const ctx = setup(url([done]), true);
    const { result } = renderHook(
      () =>
        useDataTable({
          data: rows,
          columns,
          mode: "server",
          pageCount: 1,
          rowCount: 99,
          getRowId: (row) => row.id,
          shallow: true,
        }),
      { wrapper: ctx.wrapper },
    );
    expect(result.current.table.getRowModel().rows).toHaveLength(25);
    expect(result.current.table.getRowCount()).toBe(99);
    expect(result.current.filters.facetCounts("status")).toBeUndefined();
    expect(result.current.query.where).toEqual({ join: "and", rules: [done] });

    const before = result.current.query;
    await act(async () => result.current.filters.setRule("status", "in", ["todo"]));
    await waitFor(() => expect(result.current.query).not.toBe(before));
    expect(result.current.query.where.rules[0]!.value).toEqual(["todo"]);
    const after = result.current.query;
    act(() => void 0);
    expect(result.current.query).toBe(after);
  });
});

describe("useDataTable client filtering inside TanStack", () => {
  interface Fruit {
    name: string;
    status: string;
    at: Date;
  }
  const fruits: Fruit[] = [
    { name: "Apple", status: "red", at: new Date(Date.UTC(2026, 0, 1)) },
    { name: "Banana", status: "yellow", at: new Date(Date.UTC(2026, 0, 2)) },
    { name: "Cherry", status: "red", at: new Date(Date.UTC(2026, 0, 3)) },
  ];
  const rule = (column: string, operator: string, value: unknown) => ({
    id: column,
    column,
    operator,
    value,
  });
  const url = (...rules: object[]) => `?filters=${encodeURIComponent(JSON.stringify(rules))}`;
  const run = (columns: DataTableColumnDef<Fruit>[], searchParams = "", hasMemory = false) => {
    const ctx = setup(searchParams, hasMemory);
    return renderHook(() => useDataTable({ data: fruits, columns, mode: "client" }), {
      wrapper: ctx.wrapper,
    });
  };
  const names = (result: { current: ReturnType<typeof useDataTable<Fruit>> }) =>
    result.current.table.getRowModel().rows.map((row) => row.original.name);

  it("selection stays on the same row when filtering, without getRowId", async () => {
    const { result } = run([{ accessorKey: "name" }, { accessorKey: "status" }], "", true);
    act(() => result.current.table.getRow("0").toggleSelected(true));
    const selected = () => result.current.table.getSelectedRowModel().rows.map((r) => r.original.name);
    expect(selected()).toEqual(["Apple"]);

    // Apple is filtered out: Banana is now the first row, and it must not inherit Apple's selection.
    await act(async () => result.current.filters.setRule("status", "in", ["yellow"]));
    await waitFor(() => expect(names(result)).toEqual(["Banana"]));
    expect(result.current.table.getRowModel().rows[0]!.getIsSelected()).toBe(false);
    expect(selected()).toEqual(["Apple"]);

    // Clearing the filter brings the original selection back.
    await act(async () => result.current.filters.setRule("status", "in"));
    await waitFor(() => expect(names(result)).toEqual(["Apple", "Banana", "Cherry"]));
    expect(result.current.table.getRowModel().rows.map((r) => r.getIsSelected())).toEqual([true, false, false]);
  });

  it("filters a column even when its definition has enableGlobalFilter: false", () => {
    const { result } = run(
      [{ accessorKey: "name", header: "Name", enableGlobalFilter: false }],
      url(rule("name", "contains", "an")),
    );
    expect(names(result)).toEqual(["Banana"]);
  });

  it("an accessorFn gets the row's real index, not 0", () => {
    const columns: DataTableColumnDef<Fruit>[] = [
      { id: "position", accessorFn: (_row, index) => String(index) },
    ];
    const { result } = run(columns, url(rule("position", "eq", "2")));
    expect(names(result)).toEqual(["Cherry"]);
    expect(result.current.filters.facetCounts("position")).toEqual({ "0": 1, "1": 1, "2": 1 });
  });

  it("filters and counts a leaf column inside a column group", () => {
    const columns: DataTableColumnDef<Fruit>[] = [
      { header: "Fruit", columns: [{ accessorKey: "name" }, { accessorKey: "status" }] },
    ];
    const { result } = run(columns, url(rule("status", "in", ["red"])));
    expect(names(result)).toEqual(["Apple", "Cherry"]);
    expect(result.current.filters.facetCounts("status")).toEqual({ red: 2, yellow: 1 });
  });

  it("facet counts work for option values that are Object.prototype names", () => {
    const rows = [{ k: "constructor" }, { k: "constructor" }, { k: "__proto__" }, { k: "x" }];
    const ctx = setup("");
    const { result } = renderHook(
      () => useDataTable({ data: rows, columns: [{ accessorKey: "k" }], mode: "client" }),
      { wrapper: ctx.wrapper },
    );
    const counts = result.current.filters.facetCounts("k")!;
    expect(counts.constructor).toBe(2);
    expect(counts["__proto__"]).toBe(1);
    expect(counts.x).toBe(1);
    expect(counts.toString).toBeUndefined();
  });

  it("facet counts skip values that are not strings instead of crashing on String(value)", () => {
    const rows = [{ k: "a" }, { k: { toString: 5 } }, { k: 3 }, { k: null }, { k: "a" }];
    const ctx = setup("");
    const { result } = renderHook(
      () => useDataTable({ data: rows, columns: [{ accessorKey: "k" }], mode: "client" }),
      { wrapper: ctx.wrapper },
    );
    expect(result.current.filters.facetCounts("k")).toEqual({ a: 2 });
  });

  it("ignores a malformed or inverted date range instead of applying it", () => {
    const columns: DataTableColumnDef<Fruit>[] = [
      { accessorKey: "name" },
      { accessorKey: "at", meta: { kind: "date", label: "At" } },
    ];
    expect(names(run(columns, url(rule("at", "between", ["bad", "worse"]))).result)).toHaveLength(3);
    const inverted = rule("at", "between", ["2026-01-03T00:00:00.000Z", "2026-01-01T23:59:59.999Z"]);
    expect(names(run(columns, url(inverted)).result)).toHaveLength(3);
    // A prefix is not a date, and a same-day range must not run backwards in time either.
    for (const value of [
      ["2026-01-02garbage", "2026-01-03"],
      ["2026-01-02T20:00:00.000Z", "2026-01-02T01:00:00.000Z"],
    ]) {
      expect(names(run(columns, url(rule("at", "between", value))).result)).toHaveLength(3);
    }
    const good = rule("at", "between", ["2026-01-02T00:00:00.000Z", "2026-01-02T23:59:59.999Z"]);
    expect(names(run(columns, url(good)).result)).toEqual(["Banana"]);
  });
});
