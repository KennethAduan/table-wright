import type { ColumnOption } from "@tablewright/core";
import { Badge } from "@repo/ui-aria/components/badge";
import { Button } from "@repo/ui-aria/components/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@repo/ui-aria/components/command";
import { Popover, PopoverTrigger } from "@repo/ui-aria/components/popover";
import { cn } from "@repo/ui-aria/lib/utils";
import { Check, PlusCircle } from "lucide-react";
import { optionIcon, resultText, selectedValues, type OptionIcons } from "../filter-model";
import type { DataTableFilters } from "../use-data-table";

interface DataTableFacetedFilterProps {
  filters: DataTableFilters;
  /** Column id. */
  column: string;
  title: string;
  options: ColumnOption[];
  /** Icons for `options[].icon`. An option whose `icon` has no entry here shows no icon. */
  icons?: OptionIcons;
  className?: string;
}

/** The option list: multi-select, with a count per option. Maps to the core `in` operator. Also used inside the mobile drawer. */
export function DataTableFacetedList({
  filters,
  column,
  title,
  options,
  icons,
}: Omit<DataTableFacetedFilterProps, "className">) {
  const selected = selectedValues(filters.model, column);
  const counts = filters.facetCounts(column);
  const set = (values: string[]) =>
    filters.setRule(column, "in", values.length ? values : undefined);
  return (
    <>
      <Command>
        <CommandInput placeholder={`Search ${title}...`} />
        <CommandList
          aria-label={title}
          selectionMode="multiple"
          // Escape closes the popover; by default it first clears the selection.
          escapeKeyBehavior="none"
          selectedKeys={selected}
          onSelectionChange={(keys) =>
            set(keys === "all" ? options.map((o) => o.value) : [...keys].map(String))
          }
          renderEmptyState={() => <CommandEmpty>No results found.</CommandEmpty>}
        >
          {options.map((option) => {
            const Icon = optionIcon(icons, option);
            return (
            <CommandItem key={option.value} id={option.value} textValue={option.label}>
              {({ isSelected }) => (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-4 items-center justify-center rounded-sm border border-primary",
                      isSelected ? "bg-primary text-primary-foreground" : "[&_svg]:invisible",
                    )}
                  >
                    <Check />
                  </span>
                  {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
                  <span className="flex flex-1 items-center justify-between gap-2">
                    {option.label}
                    {counts && (
                      <span className="text-xs text-muted-foreground tabular-nums group-data-focused/command-item:text-foreground group-data-selected/command-item:text-foreground">
                        {counts[option.value] ?? 0}
                      </span>
                    )}
                  </span>
                </>
              )}
            </CommandItem>
            );
          })}
        </CommandList>
      </Command>
      {selected.length > 0 && (
        <Button type="button" variant="ghost" size="sm" onPress={() => set([])}>
          Clear filters
        </Button>
      )}
    </>
  );
}

/** Enum column filter: a button with the selected values as badges, opening `DataTableFacetedList` in a popover. */
export function DataTableFacetedFilter({ className, ...props }: DataTableFacetedFilterProps) {
  const { filters, column, title, options, icons } = props;
  const selected = selectedValues(filters.model, column);
  const names = options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  return (
    <PopoverTrigger>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={names.length ? `${title}: ${names.join(", ")}` : title}
        className={cn("border-dashed", className)}
      >
        <PlusCircle aria-hidden />
        {title}
        {selected.length > 0 && (
          <span className="flex items-center gap-1 border-l pl-2">
            {selected.length > 2 ? (
              <Badge variant="secondary">{selected.length} selected</Badge>
            ) : (
              options
                .filter((option) => selected.includes(option.value))
                .map((option) => {
                  const Icon = optionIcon(icons, option);
                  return (
                    <Badge key={option.value} variant="secondary">
                      {Icon && <Icon aria-hidden />}
                      {option.label}
                    </Badge>
                  );
                })
            )}
          </span>
        )}
      </Button>
      <Popover placement="bottom start" aria-label={`${title} filter`} className="w-56 p-0">
        <DataTableFacetedList {...props} />
        {/* This popover hides the toolbar from screen readers, so it carries the result count. */}
        <p role="status" className="sr-only">
          {resultText(filters.count)}
        </p>
      </Popover>
    </PopoverTrigger>
  );
}
