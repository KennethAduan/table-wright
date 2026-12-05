import { act, renderHook, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { useQueryState } from "nuqs";
import { useState } from "react";
import { useDataTable, useDataTableQuery } from "./use-data-table";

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
