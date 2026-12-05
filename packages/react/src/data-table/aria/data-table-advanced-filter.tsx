import type { RowData } from "@tanstack/react-table";
import { Badge } from "@repo/ui-aria/components/badge";
import { Button } from "@repo/ui-aria/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui-aria/components/drawer";
import { Popover, PopoverTrigger } from "@repo/ui-aria/components/popover";
import { Plus, SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { resultText } from "../filter-model";
import { useAdvancedFilter } from "../use-advanced-filter";
import { useIsMobile } from "../use-is-mobile";
import type { DataTableFilters, DataTableInstance } from "../use-data-table";
import { DataTableFilterRule } from "./data-table-filter-rule";

interface DataTableAdvancedFilterProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  /** `filters` from `useDataTable`. */
  filters: DataTableFilters;
  className?: string;
}

/**
 * Rule builder over the filter model: any number of rules on any column with `meta`, an operator per rule, and one `and` / `or`.
 * Edits apply live. Rules without a value yet stay in the builder and are not written to the URL.
 * A popover, and below 640px a drawer.
 */
export function DataTableAdvancedFilter<TData extends RowData>({
  table,
  filters,
  className,
}: DataTableAdvancedFilterProps<TData>) {
  const isMobile = useIsMobile();
  const { root, ...builder } = useAdvancedFilter(table, filters);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  if (builder.fields.length === 0) return null;

  const body = (
    <div ref={root} className="flex flex-col gap-3 max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11 max-sm:[&_input]:min-h-11 max-sm:[&_[data-slot=select-trigger]]:min-h-11">
      {builder.rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No filters yet. Add one to narrow the rows.</p>
      )}
      {builder.rows.map((rule, index) => (
        <DataTableFilterRule
          key={rule.id}
          rule={rule}
          index={index}
          total={builder.rows.length}
          builder={builder}
        />
      ))}
      <div className="flex items-center justify-between gap-2">
        <Button data-add-filter type="button" variant="outline" size="sm" onPress={builder.add}>
          <Plus aria-hidden />
          Add filter
        </Button>
        {(builder.rows.length > 0 || builder.count > 0) && (
          <Button type="button" variant="ghost" size="sm" onPress={builder.clear}>
            Clear all
          </Button>
        )}
      </div>
    </div>
  );
  const label = builder.count > 0 ? `Advanced filters, ${builder.count} active` : "Advanced filters";
  // Under 640px the toolbar has two filter buttons, so this one names itself.
  const trigger = (text: string) => (
    <>
      <SlidersHorizontal aria-hidden />
      {text}
      {builder.count > 0 && <Badge variant="secondary">{builder.count}</Badge>}
    </>
  );

  return isMobile ? (
    <>
      <Button
        ref={opener}
        type="button"
        variant="outline"
        size="sm"
        aria-label={label}
        className={className}
        onPress={() => setOpen(true)}
      >
        {trigger("Advanced filters")}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent finalFocus={opener}>
          <DrawerHeader>
            <DrawerTitle>Advanced filters</DrawerTitle>
            <DrawerDescription role="status">{resultText(filters.count)}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto p-4">{body}</div>
          <DrawerFooter className="[&_button]:min-h-11 [&_button]:min-w-11">
            <Button type="button" onPress={() => setOpen(false)}>
              Show results
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  ) : (
    <PopoverTrigger>
      <Button type="button" variant="outline" size="sm" aria-label={label} className={className}>
        {trigger("Filters")}
      </Button>
      <Popover placement="bottom start" aria-label="Advanced filters" className="w-[46rem] max-w-[calc(100vw-2rem)]">
        {body}
        {/* This popover hides the toolbar from screen readers, so it carries the result count. */}
        <p role="status" className="sr-only">
          {resultText(filters.count)}
        </p>
      </Popover>
    </PopoverTrigger>
  );
}
