import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-aria/components/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui-aria/components/dropdown-menu";
import { cn } from "@repo/ui-aria/lib/utils";
import { SlidersHorizontal } from "lucide-react";
import type { DataTableInstance } from "../use-data-table";

interface DataTableViewOptionsProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
}

/** Column visibility menu. */
export function DataTableViewOptions<TData extends RowData>({
  table,
  className,
}: DataTableViewOptionsProps<TData>) {
  const columns = table.getAllColumns().filter((column) => column.getCanHide());
  return (
    <DropdownMenuTrigger>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn("ml-auto", className)}
      >
        <SlidersHorizontal aria-hidden />
        View
      </Button>
      <DropdownMenu
        placement="bottom end"
        selectionMode="multiple"
        selectedKeys={columns.filter((c) => c.getIsVisible()).map((c) => c.id)}
        onSelectionChange={(keys) => {
          const visible = new Set(keys === "all" ? columns.map((c) => c.id) : keys);
          for (const column of columns) column.toggleVisibility(visible.has(column.id));
        }}
      >
        <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => (
          <DropdownMenuItem key={column.id} id={column.id}>
            {column.columnDef.meta?.label ?? column.id}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    </DropdownMenuTrigger>
  );
}
