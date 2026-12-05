import { parseDate } from "@internationalized/date";
import { Button } from "@repo/ui-aria/components/button";
import { RangeCalendar } from "@repo/ui-aria/components/calendar";
import { Popover, PopoverTrigger } from "@repo/ui-aria/components/popover";
import { cn } from "@repo/ui-aria/lib/utils";
import { CalendarIcon } from "lucide-react";
import { dayRange, formatDay, rangeDays } from "../date-range";
import { resultText, ruleFor } from "../filter-model";
import type { DataTableFilters } from "../use-data-table";

interface DataTableDateFilterProps {
  filters: DataTableFilters;
  /** Column id. */
  column: string;
  title: string;
  className?: string;
}

/** Calendar for one day or a range of days (the core `between` operator, ISO strings). Also used inside the mobile drawer. React Aria's range calendar needs two clicks: click one day twice for a single day. */
export function DataTableDateRange({
  filters,
  column,
  title,
}: Omit<DataTableDateFilterProps, "className">) {
  const days = rangeDays(ruleFor(filters.model, column, "between"));
  return (
    <div className="flex flex-col items-center gap-1">
      <RangeCalendar
        // Any change to the committed rule remounts the calendar, dropping a half-chosen range.
        key={JSON.stringify(ruleFor(filters.model, column, "between")?.value ?? null)}
        aria-label={title}
        // Leaving the calendar after one click discards the unfinished range instead of committing it.
        commitBehavior="reset"
        value={days ? { start: parseDate(days.from), end: parseDate(days.to) } : null}
        onChange={(range) =>
          filters.setRule(column, "between", dayRange(range.start.toString(), range.end.toString()))
        }
      />
      {days && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onPress={() => filters.setRule(column, "between")}
        >
          Clear dates
        </Button>
      )}
    </div>
  );
}

/** Date column filter: a button showing the chosen days, opening `DataTableDateRange` in a popover. */
export function DataTableDateFilter({ className, ...props }: DataTableDateFilterProps) {
  const { filters, column, title } = props;
  const days = rangeDays(ruleFor(filters.model, column, "between"));
  const label = days && (days.from === days.to ? formatDay(days.from) : `${formatDay(days.from)} – ${formatDay(days.to)}`);
  return (
    <PopoverTrigger>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={label ? `${title}: ${label}` : title}
        className={cn("border-dashed", className)}
      >
        <CalendarIcon aria-hidden />
        {title}
        {label && <span className="border-l pl-2 font-normal">{label}</span>}
      </Button>
      <Popover placement="bottom start" aria-label={`${title} filter`} className="w-auto p-0">
        <DataTableDateRange {...props} />
        {/* This popover hides the toolbar from screen readers, so it carries the result count. */}
        <p role="status" className="sr-only">
          {resultText(filters.count)}
        </p>
      </Popover>
    </PopoverTrigger>
  );
}
