import { render, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import * as ariaSkeleton from "./aria/data-table-skeleton";
import * as ariaTable from "./aria/data-table";
import * as baseSkeleton from "./base/data-table-skeleton";
import * as baseTable from "./base/data-table";
import * as radixSkeleton from "./radix/data-table-skeleton";
import * as radixTable from "./radix/data-table";
import { useDataTable, type DataTableColumnDef } from "./use-data-table";

const variants = {
  base: { ...baseSkeleton, ...baseTable },
  radix: { ...radixSkeleton, ...radixTable },
  aria: { ...ariaSkeleton, ...ariaTable },
};

const columns: DataTableColumnDef<{ id: string }>[] = [
  { accessorKey: "id", header: "ID" },
];

describe.each(Object.entries(variants))(
  "%s skeleton",
  (_name, { DataTableSkeleton, DataTable }) => {
    it("uses the same mobile (max-sm:) height classes as the loaded table", () => {
      const maxSm = (el: HTMLElement) =>
        [...el.classList].filter((c) => c.startsWith("max-sm:")).sort();
      function Loaded() {
        const { table } = useDataTable({
          data: [{ id: "1" }],
          columns,
          mode: "client",
        });
        return <DataTable table={table} />;
      }
      const { unmount } = render(
        <NuqsTestingAdapter>
          <Loaded />
        </NuqsTestingAdapter>,
      );
      const loaded = {
        head: maxSm(screen.getByRole("columnheader")),
        cell: maxSm(screen.getByRole("cell")),
      };
      unmount();
      render(<DataTableSkeleton columnCount={1} rowCount={1} />);
      expect(loaded.head).toContain("max-sm:h-11");
      expect(loaded.cell).toContain("max-sm:py-3");
      expect(maxSm(screen.getByRole("columnheader"))).toEqual(loaded.head);
      expect(maxSm(screen.getByRole("cell"))).toEqual(loaded.cell);
    });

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
  },
);
