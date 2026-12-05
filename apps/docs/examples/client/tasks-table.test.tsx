import { render, screen, waitFor } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";
import { TasksTable } from "./tasks-table";

afterEach(() => vi.unstubAllGlobals());

const renderTable = () =>
  render(
    <NuqsTestingAdapter>
      <TasksTable />
    </NuqsTestingAdapter>,
  );

it("shows the skeleton while the first request is pending", () => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  renderTable();
  expect(screen.getByRole("table", { name: "Loading" })).toHaveAttribute("aria-busy", "true");
});

it("shows the error, not the skeleton, after the first request fails", async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 500 })));
  renderTable();
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load tasks.");
  await waitFor(() => expect(screen.queryByRole("table", { name: "Loading" })).not.toBeInTheDocument());
  expect(screen.queryByRole("table", { busy: true })).not.toBeInTheDocument();
});
