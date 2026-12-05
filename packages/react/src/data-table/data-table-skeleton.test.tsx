import { render, screen } from "@testing-library/react";
import * as ariaSkeleton from "./aria/data-table-skeleton";
import * as baseSkeleton from "./base/data-table-skeleton";
import * as radixSkeleton from "./radix/data-table-skeleton";

const variants = { base: baseSkeleton, radix: radixSkeleton, aria: ariaSkeleton };

describe.each(Object.entries(variants))("%s skeleton", (_name, { DataTableSkeleton }) => {
  it("renders the given columns and rows, with a header row", () => {
    render(<DataTableSkeleton columnCount={4} rowCount={3} />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(4);
    expect(screen.getAllByRole("row")).toHaveLength(1 + 3);
    expect(screen.getAllByRole("cell")).toHaveLength(4 * 3);
  });

  it("shows 10 rows by default", () => {
    render(<DataTableSkeleton columnCount={2} />);
    expect(screen.getAllByRole("row")).toHaveLength(1 + 10);
  });

  it("is a busy native table named Loading", () => {
    render(<DataTableSkeleton columnCount={2} rowCount={1} />);
    const table = screen.getByRole("table", { name: "Loading" });
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(table.tagName).toBe("TABLE");
  });
});
