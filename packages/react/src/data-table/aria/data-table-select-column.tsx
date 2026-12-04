import type { RowData } from "@tanstack/react-table";
import { Checkbox } from "@repo/ui-aria/components/checkbox";
import type { DataTableColumnDef } from "../use-data-table";

/** Checkbox column: "Select all" (indeterminate when some rows are selected) and "Select row N". */
export function selectColumn<
  TData extends RowData,
>(): DataTableColumnDef<TData> {
  return {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        slot={null}
        aria-label="Select all"
        isSelected={table.getIsAllPageRowsSelected()}
        isIndeterminate={
          !table.getIsAllPageRowsSelected() && table.getIsSomePageRowsSelected()
        }
        onChange={(value) => table.toggleAllPageRowsSelected(value)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        slot={null}
        aria-label={`Select row ${row.index + 1}`}
        isSelected={row.getIsSelected()}
        onChange={(value) => row.toggleSelected(value)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  };
}
