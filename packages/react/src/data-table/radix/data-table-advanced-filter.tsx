import type { RowData } from "@tanstack/react-table";
import { Badge } from "@repo/ui-radix/components/badge";
import { Button } from "@repo/ui-radix/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui-radix/components/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui-radix/components/popover";
import { Plus, SlidersHorizontal } from "lucide-react";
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
        <Button data-add-filter type="button" variant="outline" size="sm" onClick={builder.add}>
          <Plus aria-hidden />
          Add filter
        </Button>
        {(builder.rows.length > 0 || builder.count > 0) && (
          <Button type="button" variant="ghost" size="sm" onClick={builder.clear}>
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
    <Drawer>
      <DrawerTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={label} className={className}>
          {trigger("Advanced filters")}
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Advanced filters</DrawerTitle>
          <DrawerDescription role="status">{resultText(filters.count)}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto p-4">{body}</div>
        <DrawerFooter className="[&_button]:min-h-11 [&_button]:min-w-11">
          <DrawerClose asChild>
            <Button type="button">Show results</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  ) : (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={label} className={className}>
          {trigger("Filters")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Advanced filters" className="w-[46rem] max-w-[calc(100vw-2rem)]">
        {body}
      </PopoverContent>
    </Popover>
  );
}
