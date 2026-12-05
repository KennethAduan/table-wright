import type { RowData } from "@tanstack/react-table";
import { Checkbox } from "@repo/ui-radix/components/checkbox";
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
        aria-label={SELECT_ALL_LABEL}
        className={TOUCH}
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) =>
          table.toggleAllPageRowsSelected(value === true)
        }
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Select row ${row.index + 1}`}
        className={TOUCH}
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(value === true)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  };
}
