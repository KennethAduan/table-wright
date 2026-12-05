import { act, renderHook, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { useQueryState } from "nuqs";
import { Suspense, startTransition, use, useState } from "react";
import { useSearchFilter } from "./use-search-filter";
import { useDataTable } from "./use-data-table";

// Hook behavior is base-agnostic, so this file runs once, not per base.
const rule = (column: string, value: string) =>
  JSON.stringify([{ id: column, column, operator: "contains", value }]);

function setup(searchParams: string, gate?: Promise<void>) {
  const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
      <Suspense fallback={null}>{children}</Suspense>
    </NuqsTestingAdapter>
  );
  const hook = renderHook(
    () => {
      const [column, setColumn] = useState("title");
      const { filters } = useDataTable({
        data: [{ title: "a", note: "b" }],
        columns: [{ accessorKey: "title" }, { accessorKey: "note" }],
        mode: "client",
      });
      // Another writer of the same URL key: what Back and Forward do.
      const [raw, setRaw] = useQueryState("filters");
      // Suspends the render of the outside change, like a transition that waits for data.
      if (gate && raw?.includes("back")) use(gate);
      return { search: useSearchFilter(filters, column, 50), setColumn, setRaw };
    },
    { wrapper },
  );
  const lastRules = () =>
    JSON.parse(onUrlUpdate.mock.lastCall?.[0].searchParams.get("filters") ?? "[]");
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 150)));
  return { ...hook, onUrlUpdate, lastRules, settle };
}

describe("useSearchFilter", () => {
  it("writes after the delay and shows the URL value again", async () => {
    const { result, onUrlUpdate, lastRules, settle } = setup("");
    act(() => result.current.search.change("fix"));
    expect(result.current.search.value).toBe("fix");
    expect(onUrlUpdate).not.toHaveBeenCalled();
    await settle();
    expect(lastRules()).toEqual([{ id: "title", column: "title", operator: "contains", value: "fix" }]);
    await waitFor(() => expect(result.current.search.value).toBe("fix"));
  });

  it("an outside URL change (Back) cancels the pending write and resets the draft", async () => {
    const { result, onUrlUpdate, settle } = setup(`?filters=${rule("title", "old")}`);
    expect(result.current.search.value).toBe("old");
    act(() => result.current.search.change("typed"));
    act(() => void result.current.setRaw(rule("title", "back")));
    await waitFor(() => expect(result.current.search.value).toBe("back"));
    await settle();
    // The typed text never overwrote the navigation, and the box shows the URL value.
    expect(onUrlUpdate.mock.calls.map((c) => c[0].searchParams.get("filters"))).toEqual([
      rule("title", "back"),
    ]);
    expect(result.current.search.value).toBe("back");
  });

  it("a column change cancels the pending write instead of writing the old column", async () => {
    const { result, onUrlUpdate, settle } = setup("");
    act(() => result.current.search.change("fix"));
    act(() => result.current.setColumn("note"));
    await settle();
    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(result.current.search.value).toBe("");
    // The new column works normally.
    act(() => result.current.search.change("x"));
    await settle();
    expect(JSON.parse(onUrlUpdate.mock.lastCall![0].searchParams.get("filters")!)).toEqual([
      { id: "note", column: "note", operator: "contains", value: "x" },
    ]);
  });

  it("an outside change still waiting in a suspended transition is not overwritten, and the page stays", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { result, onUrlUpdate, settle } = setup(`?page=2&filters=${rule("title", "old")}`, gate);
    act(() => result.current.search.change("typed"));
    // The new URL value is queued, but its render is suspended: no effect has run to cancel the timer.
    await act(async () => startTransition(() => void result.current.setRaw(rule("title", "back"))));
    await settle();
    // Only the outside change reached the URL: the typed text did not overwrite it, and the page was not reset.
    expect(onUrlUpdate.mock.calls.map(([u]) => [u.searchParams.get("filters"), u.searchParams.get("page")])).toEqual([
      [rule("title", "back"), "2"],
    ]);
    release();
    await settle();
  });
});
