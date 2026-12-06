import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";
import { TasksTable as AriaTable } from "./aria/tasks-table";
import { TasksTable as BaseTable } from "./base/tasks-table";
import { TasksTable as RadixTable } from "./radix/tasks-table";

// The three demos must behave the same.
const variants = { base: BaseTable, radix: RadixTable, aria: AriaTable };

describe.each(Object.entries(variants))("%s demo bulk actions", (name, TasksTable) => {
  // `hasMemory` makes the adapter follow a new `searchParams` prop, like the browser's back button.
  const ui = (searchParams: string) => (
    <NuqsTestingAdapter hasMemory searchParams={searchParams}>
      <TasksTable />
    </NuqsTestingAdapter>
  );
  function setup() {
    const view = render(ui(""));
    return { user: userEvent.setup(), goToUrl: (search: string) => view.rerender(ui(search)) };
  }

  // Radix and Base UI checkboxes are role=checkbox buttons with aria-checked; React Aria's is a native input.
  const isChecked = (box: HTMLElement) =>
    name === "aria" ? (box as HTMLInputElement).checked : box.getAttribute("aria-checked") === "true";
  const row = (n: number) => screen.getByRole("checkbox", { name: `Select row ${n}` });
  const next = () => screen.getByRole("button", { name: "Go to next page" });
  const previous = () => screen.getByRole("button", { name: "Go to previous page" });
  const bar = () => screen.getByRole("group", { name: "Bulk actions" });
  const openDelete = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(within(bar()).getByRole("button", { name: "Delete" }));

  it("shows status and priority as badges", () => {
    setup();
    // Header row first; then row 1 holds one Status and one Priority badge, each with a text label.
    const badges = within(screen.getAllByRole("row")[1]!).getAllByText(/\S/, { selector: "[data-slot=badge]" });
    expect(badges).toHaveLength(2);
    expect(badges[0]).toHaveTextContent(/^(Backlog|Todo|In progress|Done|Canceled)$/);
    expect(badges[1]).toHaveTextContent(/^(Low|Medium|High)$/);
  });

  it("does not delete other rows when the page changes while the confirm dialog is open", async () => {
    const { user, goToUrl } = setup();
    await user.click(row(1));
    await user.click(next());
    await user.click(row(11));
    await openDelete(user);
    expect(await screen.findByRole("dialog")).toHaveTextContent("Delete 1 task?");

    goToUrl("page=1"); // Back: page 1 has its own selected row, TASK-001.

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("TASK-001")).toBeInTheDocument();
  });

  it("deletes only the rows it counted, and the selection on other pages survives", async () => {
    const { user } = setup();
    await user.click(row(1));
    await user.click(next());
    await user.click(row(11));
    await openDelete(user);
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("TASK-011")).not.toBeInTheDocument());

    await user.click(previous());
    expect(isChecked(row(1))).toBe(true);
    expect(screen.getByText("TASK-001")).toBeInTheDocument();
  });

  it("keeps a selected row on the same task when an earlier row is deleted", async () => {
    const { user } = setup();
    await user.click(next());
    await user.click(row(11)); // TASK-011
    await user.click(previous());
    await user.click(row(1)); // TASK-001
    await openDelete(user);
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("TASK-001")).not.toBeInTheDocument());

    // TASK-011 moved up from the 11th to the 10th place and is still the selected one.
    expect(isChecked(row(10))).toBe(true);
    expect(row(10).closest("tr")).toHaveTextContent("TASK-011");
  });
});
