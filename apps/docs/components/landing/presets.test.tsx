import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeAll, expect, it, vi } from "vitest";
import TasksTable from "@/components/demo/base-table";
import { Presets } from "./presets";

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
});

/** The real table next to the real presets, as in the hero: the table's own Reset and result count are in play. */
function setup(searchParams = "") {
  const onUrlUpdate = vi.fn();
  render(
    <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
      <div data-tw-demo>
        <Presets />
        <div data-tw-panel="base">
          <TasksTable />
        </div>
      </div>
    </NuqsTestingAdapter>,
  );
  const url = () => (onUrlUpdate.mock.calls.at(-1)?.[0].searchParams ?? new URLSearchParams(searchParams)) as URLSearchParams;
  return { url };
}
const statuses = () => screen.getAllByRole("status").map((el) => el.textContent ?? "");

it("Clear goes through the table's reset: a search still waiting to be written is dropped, and focus lands on the first preset", async () => {
  const { url } = setup("?sort=title.asc");
  const box = await screen.findByRole("searchbox", { name: "Search Title" });
  fireEvent.change(box, { target: { value: "zzz" } });
  const clear = screen.getByRole("button", { name: "Clear" });
  clear.focus();
  await act(async () => fireEvent.click(clear));
  // Past the search's 300 ms delay: nothing may be written after Clear.
  await act(async () => void (await new Promise((r) => setTimeout(r, 450))));
  expect(url().has("filters")).toBe(false);
  expect(url().has("sort")).toBe(false);
  expect(box).toHaveValue("");
  expect(screen.getByRole("button", { name: "Sort by title" })).toHaveFocus();
});

it("keeps one announcement per change: the toolbar's count for a filter, the presets' text for a sort", async () => {
  setup();
  await screen.findByRole("searchbox", { name: "Search Title" });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Open tasks" })));
  await waitFor(() => expect(statuses().filter(Boolean)).toHaveLength(1));
  expect(statuses().join("")).toMatch(/results?/i);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Sort by title" })));
  await waitFor(() => expect(statuses().join("|")).toContain("Sorted by Title, ascending."));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Clear" })));
  // Filters and sort cleared together: the toolbar's count is the one announcement.
  await waitFor(() => expect(statuses().filter(Boolean)).toHaveLength(1));
  expect(statuses().join("")).not.toContain("cleared");
});
