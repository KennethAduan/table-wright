import type { RowData } from "@tanstack/react-table";
import { Button } from "@repo/ui-radix/components/button";
import { cn } from "@repo/ui-radix/lib/utils";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { clearPageSelection, selectedPageRows, selectionText, useFocusSelectAllOnUnmount } from "../selection";
import type { DataTableInstance } from "../use-data-table";

interface DataTableActionBarProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  className?: string;
  /** Your action buttons. They sit between the count and "Clear selection". */
  children?: ReactNode;
}

/**
 * Bulk actions for the selected rows on the current page. Pass it to `DataTable`'s `actionBar` prop:
 * `DataTable` renders it only while a row is selected, and announces the count.
 */
export function DataTableActionBar<TData extends RowData>({
  table,
  className,
  children,
}: DataTableActionBarProps<TData>) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusSelectAllOnUnmount(ref);
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Bulk actions"
      data-slot="data-table-action-bar"
      className={cn(
        "sticky bottom-4 z-10 max-sm:[&_button]:min-h-11 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-md border bg-background p-2 text-sm shadow-lg",
        className,
      )}
      onKeyDown={(event) => {
        // A dialog opened from an action is portaled out of this element but still bubbles here in React.
        if (event.key === "Escape" && event.currentTarget.contains(event.target as Node)) {
          clearPageSelection(table, event.currentTarget);
        }
      }}
    >
      <span className="px-2 font-medium">
        {selectionText(table, selectedPageRows(table).length)}
      </span>
      {children}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => clearPageSelection(table, ref.current)}
      >
        <X aria-hidden />
        Clear selection
      </Button>
    </div>
  );
}
