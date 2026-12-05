import { Button } from "@repo/ui-base/components/button";
import { Calendar } from "@repo/ui-base/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui-base/components/popover";
import { cn } from "@repo/ui-base/lib/utils";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { dayRange, formatDay, fromDay, rangeDays, toDay } from "../date-range";
import { ruleFor } from "../filter-model";
import type { DataTableFilters } from "../use-data-table";

interface DataTableDateFilterProps {
  filters: DataTableFilters;
  /** Column id. */
  column: string;
  title: string;
  className?: string;
}

/**
 * Calendar for one day or a range of days (the core `between` operator, ISO strings). Also used inside the mobile drawer.
 * The rule is written when both ends are chosen; the same day twice is one day.
 */
export function DataTableDateRange(props: Omit<DataTableDateFilterProps, "className">) {
  // Any change to the committed rule (Clear dates, Back, another tab) remounts the picker, dropping a half-chosen range.
  const committed = JSON.stringify(ruleFor(props.filters.model, props.column, "between")?.value ?? null);
  return <RangePicker key={committed} {...props} />;
}

function RangePicker({
  filters,
  column,
  title,
}: Omit<DataTableDateFilterProps, "className">) {
  const days = rangeDays(ruleFor(filters.model, column, "between"));
  // The first click of a range, until the second one completes it.
  const [anchor, setAnchor] = useState<Date>();
  const selected = anchor ? { from: anchor, to: anchor } : days && { from: fromDay(days.from), to: fromDay(days.to) };
  const pick = (day: Date) => {
    if (!anchor) return setAnchor(day);
    const [from, to] = day < anchor ? [day, anchor] : [anchor, day];
    setAnchor(undefined);
    filters.setRule(column, "between", dayRange(toDay(from), toDay(to)));
  };
  return (
    <div role="group" aria-label={title} className="flex flex-col items-center gap-1">
      <Calendar
        mode="range"
        selected={selected}
        defaultMonth={days && fromDay(days.from)}
        onDayClick={pick}
      />
      {days && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => filters.setRule(column, "between")}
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
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={label ? `${title}: ${label}` : title}
            className={cn("border-dashed", className)}
          />
        }
      >
        <CalendarIcon aria-hidden />
        {title}
        {label && <span className="border-l pl-2 font-normal">{label}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={`${title} filter`} className="w-auto p-0">
        <DataTableDateRange {...props} />
      </PopoverContent>
    </Popover>
  );
}
