import type { RowData } from "@tanstack/react-table";
import { Checkbox } from "@repo/ui-aria/components/checkbox";
import { SELECT_ALL_LABEL } from "../selection";
import type { DataTableColumnDef } from "../use-data-table";

/** 44px tap area on phones (the shadcn checkbox is 16px with a 40 by 32 area). Desktop is unchanged. */
const TOUCH = "max-sm:after:-inset-x-[15px] max-sm:after:-inset-y-[15px]";

/** Checkbox column: "Select all rows on this page" (indeterminate when some rows are selected) and "Select row N". */
export function selectColumn<
  TData extends RowData,
>(): DataTableColumnDef<TData> {
  return {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        slot={null}
        aria-label={SELECT_ALL_LABEL}
        className={TOUCH}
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
        className={TOUCH}
        isSelected={row.getIsSelected()}
        onChange={(value) => row.toggleSelected(value)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  };
}
