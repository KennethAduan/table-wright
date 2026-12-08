import { renderHook } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { useRawUrl, useUrlState } from "./use-url-state";

const filters = encodeURIComponent('[{"id":"1","column":"title","operator":"contains","value":"a"}]');
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <NuqsTestingAdapter searchParams={`?page=2&perPage=10&filters=${filters}`}>{children}</NuqsTestingAdapter>
);
const useState = (rowCount: number | null) => {
  const { raw, filters: model } = useRawUrl(true);
  return useUrlState(raw, rowCount, model);
};

describe("useUrlState", () => {
  it("shares one filter model between the state and the query, also when only the row count changes", () => {
    const { result, rerender } = renderHook(({ rowCount }) => useState(rowCount), { wrapper, initialProps: { rowCount: null as number | null } });
    expect(result.current.url.filters.rules).toHaveLength(1);
    expect(result.current.query.where).toBe(result.current.url.filters);
    const { query, url } = result.current;

    rerender({ rowCount: 100 });
    expect(result.current.url).not.toBe(url);
    expect(result.current.url.filters).toBe(url.filters);
    expect(result.current.query).toBe(query);
    expect(result.current.query.where).toBe(result.current.url.filters);
  });

  it("gives the query the effective page as a number: a NaN row count makes a NaN offset, as before", () => {
    const { result } = renderHook(() => useState(Number.NaN), { wrapper });
    expect(result.current.url.page).toBeNaN();
    expect(result.current.query.offset).toBeNaN();
  });
});
