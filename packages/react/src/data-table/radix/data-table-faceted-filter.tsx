import type { ColumnOption } from "@tablewright/core";
import { Badge } from "@repo/ui-radix/components/badge";
import { Button } from "@repo/ui-radix/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@repo/ui-radix/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui-radix/components/popover";
import { cn } from "@repo/ui-radix/lib/utils";
import { Check, PlusCircle } from "lucide-react";
import { optionIcon, selectedValues, type OptionIcons } from "../filter-model";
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
    <Command label={`Search ${title}`}>
      <CommandInput placeholder={`Search ${title}...`} />
      <CommandList aria-label={title}>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const isSelected = selected.includes(option.value);
            const Icon = optionIcon(icons, option);
            return (
              <CommandItem
                key={option.value}
                value={option.label}
                aria-checked={isSelected}
                onSelect={() =>
                  set(
                    isSelected
                      ? selected.filter((v) => v !== option.value)
                      : [...selected, option.value],
                  )
                }
              >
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
                    <span className="text-xs text-muted-foreground tabular-nums group-data-selected/command-item:text-foreground">
                      {counts[option.value] ?? 0}
                    </span>
                  )}
                </span>
              </CommandItem>
            );
          })}
        </CommandGroup>
        {selected.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem onSelect={() => set([])} className="justify-center">
                Clear filters
              </CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </Command>
  );
}

/** Enum column filter: a button with the selected values as badges, opening `DataTableFacetedList` in a popover. */
export function DataTableFacetedFilter({ className, ...props }: DataTableFacetedFilterProps) {
  const { filters, column, title, options, icons } = props;
  const selected = selectedValues(filters.model, column);
  const names = options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  return (
    <Popover>
      <PopoverTrigger asChild>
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
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={`${title} filter`} className="w-56 p-0">
        <DataTableFacetedList {...props} />
      </PopoverContent>
    </Popover>
  );
}
