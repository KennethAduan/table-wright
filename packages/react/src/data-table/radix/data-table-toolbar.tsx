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
import { InputGroup, InputGroupAddon, InputGroupInput } from "@repo/ui-radix/components/input-group";
import { cn } from "@repo/ui-radix/lib/utils";
import { ListFilter, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { useRef } from "react";
import { resultText, type OptionIcons } from "../filter-model";
import { useIsMobile } from "../use-is-mobile";
import { useSearchFilter } from "../use-search-filter";
import type { DataTableFilters, DataTableInstance } from "../use-data-table";
import { DataTableDateFilter, DataTableDateRange } from "./data-table-date-filter";
import { DataTableFacetedFilter, DataTableFacetedList } from "./data-table-faceted-filter";

interface DataTableToolbarProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  /** `filters` from `useDataTable`. */
  filters: DataTableFilters;
  /** Column id of the search box (a `contains` rule). No search box without it. */
  searchColumn?: string;
  /** Icons for the faceted filters' options: `meta.options[].icon` is the key, for example `{ circle: Circle }` from lucide. */
  optionIcons?: OptionIcons;
  className?: string;
  /** Rendered at the end, for example `DataTableViewOptions`. */
  children?: ReactNode;
}

/**
 * Search box, one faceted filter per enum column with `meta.options`, one date filter per date column,
 * Reset, and a live region with the result count. Below 640px the filters move into one drawer.
 */
export function DataTableToolbar<TData extends RowData>({
  table,
  filters,
  searchColumn,
  optionIcons,
  className,
  children,
}: DataTableToolbarProps<TData>) {
  const isMobile = useIsMobile();
  const searchRef = useRef<HTMLInputElement>(null);
  const search = useSearchFilter(filters, searchColumn ?? "");

  const columns = table.getAllLeafColumns().filter((column) => column.columnDef.meta);
  const facets = columns.flatMap(({ id, columnDef: { meta } }) =>
    meta?.kind === "enum" && meta.options ? [{ id, title: meta.label, options: meta.options }] : [],
  );
  const dates = columns.flatMap(({ id, columnDef: { meta } }) =>
    meta?.kind === "date" ? [{ id, title: meta.label }] : [],
  );
  const active = filters.model.rules.filter((rule) => rule.column !== searchColumn).length;
  const count = table.getRowCount();
  const searchLabel = columns.find((c) => c.id === searchColumn)?.columnDef.meta?.label;

  const reset = () => {
    search.cancel();
    filters.reset();
    searchRef.current?.focus();
  };

  return (
    <div className={cn(
        "flex flex-wrap items-center gap-2 max-sm:[&_button]:min-h-11 max-sm:[&_input]:min-h-11",
        className,
      )}>
      {searchColumn && (
        <InputGroup className="h-8 w-40 max-sm:h-11 lg:w-64">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            ref={searchRef}
            type="search"
            aria-label={`Search ${searchLabel ?? searchColumn}`}
            placeholder={`Search ${searchLabel?.toLowerCase() ?? searchColumn}...`}
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
          />
        </InputGroup>
      )}
      {isMobile ? (
        // No focus code: Radix's close-autofocus gives the trigger focus after the exit animation, when the page is visible again.
        <Drawer>
          <DrawerTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={active > 0 ? `Filters, ${active} active` : "Filters"}
            >
              <ListFilter aria-hidden />
              Filters
              {active > 0 && <Badge variant="secondary">{active}</Badge>}
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>Filters</DrawerTitle>
              <DrawerDescription role="status">{resultText(count)}</DrawerDescription>
            </DrawerHeader>
            <div className="flex flex-col gap-4 overflow-y-auto p-4 [&_button]:min-h-11 [&_button]:min-w-11 [&_[data-slot=command-item]]:min-h-11">
              {facets.map((facet) => (
                <section key={facet.id} className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium">{facet.title}</h3>
                  <DataTableFacetedList filters={filters} column={facet.id} icons={optionIcons} {...facet} />
                </section>
              ))}
              {dates.map((date) => (
                <section key={date.id} className="flex flex-col gap-1">
                  <h3 className="text-sm font-medium">{date.title}</h3>
                  <DataTableDateRange filters={filters} column={date.id} {...date} />
                </section>
              ))}
            </div>
            <DrawerFooter className="[&_button]:min-h-11 [&_button]:min-w-11">
              <DrawerClose asChild>
                <Button type="button">Show results</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <>
          {facets.map((facet) => (
            <DataTableFacetedFilter key={facet.id} filters={filters} column={facet.id} icons={optionIcons} {...facet} />
          ))}
          {dates.map((date) => (
            <DataTableDateFilter key={date.id} filters={filters} column={date.id} {...date} />
          ))}
        </>
      )}
      {(filters.model.rules.length > 0 || search.value !== "") && (
        <Button type="button" variant="ghost" size="sm" onClick={reset}>
          Reset
          <X aria-hidden />
        </Button>
      )}
      {/* Visible and live: the same text a screen reader hears. */}
      <p role="status" className="px-1 text-sm text-muted-foreground tabular-nums">
        {resultText(count)}
      </p>
      {children}
    </div>
  );
}
