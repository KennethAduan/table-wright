import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-base/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui-base/components/dropdown-menu";
import { cn } from "@repo/ui-base/lib/utils";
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
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn("ml-auto", className)}
          />
        }
      >
        <SlidersHorizontal aria-hidden />
        View
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {/* Base UI's group label needs a group around it. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {table
            .getAllColumns()
            .filter((column) => column.getCanHide())
            .map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                checked={column.getIsVisible()}
                onCheckedChange={(value) => column.toggleVisibility(value)}
              >
                {column.columnDef.meta?.label ?? column.id}
              </DropdownMenuCheckboxItem>
            ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
