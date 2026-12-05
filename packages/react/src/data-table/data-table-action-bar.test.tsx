import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { createPortal } from "react-dom";
import * as ariaActionBar from "./aria/data-table-action-bar";
import * as ariaPagination from "./aria/data-table-pagination";
import * as ariaSelect from "./aria/data-table-select-column";
import * as ariaTable from "./aria/data-table";
import * as baseActionBar from "./base/data-table-action-bar";
import * as basePagination from "./base/data-table-pagination";
import * as baseSelect from "./base/data-table-select-column";
import * as baseTable from "./base/data-table";
import * as radixActionBar from "./radix/data-table-action-bar";
import * as radixPagination from "./radix/data-table-pagination";
import * as radixSelect from "./radix/data-table-select-column";
import * as radixTable from "./radix/data-table";
import { selectedPageRows } from "./selection";
import { useDataTable, type DataTableColumnDef, type DataTableInstance } from "./use-data-table";

// Every base must pass the same suite: same names, same props, same behavior.
const variants = {
  base: { ...baseTable, ...baseActionBar, ...basePagination, ...baseSelect },
  radix: { ...radixTable, ...radixActionBar, ...radixPagination, ...radixSelect },
  aria: { ...ariaTable, ...ariaActionBar, ...ariaPagination, ...ariaSelect },
};

describe.each(Object.entries(variants))("%s action bar", (name, ui) => {
  const { DataTable, DataTableActionBar, DataTablePagination, selectColumn } = ui;

  interface Task {
    id: string;
    title: string;
  }

  const rows = (length: number): Task[] =>
    Array.from({ length }, (_, i) => ({ id: String(i + 1), title: `Task ${i + 1}` }));
  const columns: DataTableColumnDef<Task>[] = [
    selectColumn<Task>(),
    { accessorKey: "title", header: "Title" },
  ];
  const data25 = rows(25);
  const data5 = rows(5);

  // A user's action: it gets the table and reads the rows the bar counted.
  function ShowIds({ table }: { table: DataTableInstance<Task> }) {
    return <output>ids {selectedPageRows(table).map((row) => row.original.id).join(",")}</output>;
  }

  function Harness({ data = data25, portal = false }: { data?: Task[]; portal?: boolean }) {
    const { table } = useDataTable({ data, columns, mode: "client", getRowId: (task) => task.id });
    return (
      <>
        <DataTable
          table={table}
          actionBar={
            <DataTableActionBar table={table}>
              <ShowIds table={table} />
              {/* An action whose result removes the bar, like "Mark done" under a status filter. */}
              <button type="button" onClick={() => table.resetRowSelection()}>
                Finish
              </button>
              {portal && createPortal(<input aria-label="Outside" />, document.body)}
            </DataTableActionBar>
          }
        />
        <DataTablePagination table={table} />
      </>
    );
  }

  function setup(node = <Harness />) {
    render(<NuqsTestingAdapter>{node}</NuqsTestingAdapter>);
    return userEvent.setup();
  }

  const row = (n: number) => screen.getByRole("checkbox", { name: `Select row ${n}` });
  const bar = () => screen.queryByRole("group", { name: "Bulk actions" });
  // Radix and Base UI checkboxes are role=checkbox buttons with aria-checked; React Aria's is a native input.
  const expectUnchecked = (box: HTMLElement) =>
    name === "aria" ? expect(box).not.toBeChecked() : expect(box).toHaveAttribute("aria-checked", "false");
  const status = () => screen.getAllByRole("status")[0]!;

  it("is hidden with no selection, and the live region is already mounted and empty", () => {
    setup();
    expect(bar()).not.toBeInTheDocument();
    expect(status()).toBeEmptyDOMElement();
  });

  it("shows the count of selected rows on the page and announces it", async () => {
    const user = setup();
    await user.click(row(1));
    expect(within(bar()!).getByText("1 row selected on this page")).toBeInTheDocument();
    expect(status()).toHaveTextContent("1 row selected on this page");

    await user.click(row(2));
    await user.click(row(3));
    expect(within(bar()!).getByText("3 rows selected on this page")).toBeInTheDocument();
    expect(status()).toHaveTextContent("3 rows selected on this page");
  });

  it("leaves out 'on this page' when there is a single page", async () => {
    const user = setup(<Harness data={data5} />);
    await user.click(row(1));
    expect(status()).toHaveTextContent(/^1 row selected$/);
  });

  it("gives the action children the table, with the same rows it counted", async () => {
    const user = setup();
    await user.click(row(2));
    await user.click(row(4));
    expect(screen.getByText("ids 2,4")).toBeInTheDocument();
  });

  it("counts the current page only: selecting on page 1 hides the bar on page 2", async () => {
    const user = setup();
    await user.click(row(1));
    expect(bar()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(bar()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(within(bar()!).getByText("1 row selected on this page")).toBeInTheDocument();
  });

  it("Clear selection deselects the rows, hides the bar and moves focus to Select all", async () => {
    const user = setup();
    await user.click(row(1));
    await user.click(row(2));
    await user.click(within(bar()!).getByRole("button", { name: "Clear selection" }));
    expect(bar()).not.toBeInTheDocument();
    expect(status()).toBeEmptyDOMElement();
    expect(screen.getByRole("checkbox", { name: "Select all rows on this page" })).toHaveFocus();
    expectUnchecked(row(1));
  });

  it("moves focus to Select all when an action removes the bar while focus is inside it", async () => {
    const user = setup();
    await user.click(row(1));
    act(() => within(bar()!).getByRole("button", { name: "Finish" }).focus());
    await user.keyboard("{Enter}");
    expect(bar()).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select all rows on this page" })).toHaveFocus();
  });

  it("leaves focus alone when the bar goes away while focus is elsewhere", async () => {
    const user = setup();
    await user.click(row(1));
    await user.click(row(1)); // Deselect from the row checkbox, which keeps focus.
    expect(bar()).not.toBeInTheDocument();
    expect(row(1)).toHaveFocus();
  });

  it("Escape inside the bar clears the selection", async () => {
    const user = setup();
    await user.click(row(1));
    const clear = within(bar()!).getByRole("button", { name: "Clear selection" });
    act(() => clear.focus());
    await user.keyboard("{Escape}");
    expect(bar()).not.toBeInTheDocument();
  });

  it("Escape in something portaled out of the bar (a dialog) does not clear it", async () => {
    const user = setup(<Harness portal />);
    await user.click(row(1));
    await user.click(screen.getByRole("textbox", { name: "Outside" }));
    await user.keyboard("{Escape}");
    expect(bar()).toBeInTheDocument();
  });

  it("comes after the table and before the pagination in tab order", async () => {
    const user = setup();
    await user.click(row(1));
    const order = [...document.querySelectorAll<HTMLElement>("button, input, [role=checkbox], [role=combobox]")];
    const clear = within(bar()!).getByRole("button", { name: "Clear selection" });
    const next = screen.getByRole("button", { name: "Go to next page" });
    expect(order.indexOf(row(10))).toBeLessThan(order.indexOf(clear));
    expect(order.indexOf(clear)).toBeLessThan(order.indexOf(next));
  });
});
