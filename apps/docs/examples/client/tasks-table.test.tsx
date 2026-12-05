import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const page = { rows: [{ id: "1", title: "First task", status: "todo" }], pageCount: 2 };
const ok = () => Promise.resolve(Response.json(page));

it("keeps the rows and says it is updating while the next request is pending", async () => {
  const fetchMock = vi.fn(ok);
  vi.stubGlobal("fetch", fetchMock);
  renderTable();
  expect(await screen.findByText("First task")).toBeInTheDocument();
  expect(screen.queryByText("Updating rows…")).not.toBeInTheDocument();

  fetchMock.mockImplementation(() => new Promise(() => {}));
  fireEvent.click(screen.getByRole("button", { name: "Sort by Title, ascending" }));
  expect(await screen.findByText("Updating rows…")).toBeInTheDocument();
  expect(screen.getByText("First task")).toBeInTheDocument();
});

it("offers Retry after a failure and loads the rows when it works", async () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response("", { status: 500 })));
  vi.stubGlobal("fetch", fetchMock);
  renderTable();
  const retry = await screen.findByRole("button", { name: "Retry" });

  fetchMock.mockImplementation(ok);
  fireEvent.click(retry);
  expect(await screen.findByText("First task")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("clears the error when a request key that failed earlier succeeds later", async () => {
  let failPage2 = true;
  vi.stubGlobal("fetch", (url: string) =>
    failPage2 && url.includes("page=2") ? Promise.resolve(new Response("", { status: 500 })) : ok(),
  );
  renderTable();
  expect(await screen.findByText("First task")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load tasks.");

  fireEvent.click(screen.getByRole("button", { name: "Go to previous page" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());

  // Page 2 works now. The earlier failure of the same key must not come back.
  failPage2 = false;
  fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));
  await waitFor(() => expect(screen.queryByText("Updating rows…")).not.toBeInTheDocument());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
