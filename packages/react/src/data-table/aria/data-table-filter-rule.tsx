import type { FilterRule } from "@tablewright/core";
import { Button } from "@repo/ui-aria/components/button";
import { Input } from "@repo/ui-aria/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui-aria/components/select";
import { cn } from "@repo/ui-aria/lib/utils";
import { Check, X } from "lucide-react";
import type { ComponentProps } from "react";
import { dayOf } from "../date-range";
import {
  builderOperators,
  dayValue,
  daysValue,
  operatorLabel,
  outOfOrder,
  ruleSummary,
  valueKind,
  type BuilderField,
} from "../filter-rule-values";
import type { AdvancedFilter } from "../use-advanced-filter";
import { useDebouncedText } from "../use-debounced-text";

type Seen = ReturnType<AdvancedFilter["seen"]>;

interface Choice {
  value: string;
  label: string;
}

/** A Select over a list of choices. `label` is its accessible name. */
function FilterSelect({
  label,
  value,
  choices,
  onChange,
  className,
  ...props
}: {
  label: string;
  value?: string;
  choices: Choice[];
  onChange: (value: string) => void;
  className?: string;
} & Omit<ComponentProps<typeof SelectTrigger>, "onChange" | "value">) {
  return (
    <Select
      aria-label={label}
      value={value ?? null}
      placeholder="Select..."
      onChange={(next) => next !== null && onChange(String(next))}
      className={cn("w-full", className)}
    >
      <SelectTrigger {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {choices.map((choice) => (
          <SelectItem key={choice.value} id={choice.value} textValue={choice.label}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A text box whose value is committed 300 ms after the last key, or on blur (the same debounce as the search box). */
function DebouncedInput({
  value,
  onCommit,
  snapshot,
  ...props
}: {
  value: string;
  onCommit: (text: string, seen: Seen) => void;
  snapshot: () => Seen;
} & Omit<ComponentProps<typeof Input>, "value" | "onChange" | "onBlur">) {
  const text = useDebouncedText(value, onCommit, snapshot);
  return (
    <Input
      {...props}
      value={text.value}
      onChange={(event) => text.change(event.target.value)}
      onBlur={text.blur}
    />
  );
}

const toNumber = (text: string) => (text.trim() === "" || Number.isNaN(Number(text)) ? undefined : Number(text));

/** The value control that fits the column kind and the operator. */
function RuleValue({ rule, field, name, builder }: { rule: FilterRule; field: BuilderField; name: string; builder: AdvancedFilter }) {
  const label = `${name} value`;
  const set = (change: (value: unknown) => unknown, seen?: Seen) => builder.setValue(rule.id, change, seen);
  // Typed values are committed later: they are written only if the rule is still what it was when typing began.
  const typed = (change: (text: string) => (value: unknown) => unknown) => ({
    snapshot: () => builder.seen(rule.id),
    onCommit: (text: string, seen: Seen) => set(change(text), seen),
  });
  const pair = (value: unknown) => (Array.isArray(value) ? value : [undefined, undefined]);
  const kind = valueKind(field.meta.kind, rule.operator);
  switch (kind) {
    case "none":
      return null;
    case "text":
      return (
        <DebouncedInput
          aria-label={label}
          value={typeof rule.value === "string" ? rule.value : ""}
          {...typed((text) => () => text)}
        />
      );
    case "number":
      return (
        <DebouncedInput
          type="number"
          aria-label={label}
          value={typeof rule.value === "number" ? String(rule.value) : ""}
          {...typed((text) => () => toNumber(text))}
        />
      );
    case "range":
      return (
        <div role="group" aria-label={label} className="flex min-w-0 flex-1 gap-2">
          {(["from", "to"] as const).map((end, i) => (
            <DebouncedInput
              key={end}
              type="number"
              aria-label={`${label} ${end}`}
              value={typeof pair(rule.value)[i] === "number" ? String(pair(rule.value)[i]) : ""}
              {...typed((text) => (prev) => Object.assign([...pair(prev)], { [i]: toNumber(text) }))}
            />
          ))}
        </div>
      );
    case "one":
    case "boolean": {
      const choices =
        kind === "one"
          ? (field.meta.options ?? [])
          : [
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ];
      return (
        <FilterSelect
          label={label}
          value={rule.value === undefined ? undefined : String(rule.value)}
          choices={choices}
          onChange={(next) => set(() => (kind === "boolean" ? next === "true" : next))}
        />
      );
    }
    case "many": {
      const selected = Array.isArray(rule.value) ? rule.value.map(String) : [];
      return (
        <div role="group" aria-label={label} className="flex min-w-0 flex-1 flex-wrap gap-1">
          {(field.meta.options ?? []).map((option) => {
            const on = selected.includes(option.value);
            return (
              <Button
                key={option.value}
                type="button"
                variant={on ? "secondary" : "outline"}
                size="sm"
                aria-pressed={on}
                onPress={() =>
                  set(() => (on ? selected.filter((v) => v !== option.value) : [...selected, option.value]))
                }
              >
                {on && <Check aria-hidden />}
                {option.label}
              </Button>
            );
          })}
        </div>
      );
    }
    case "day":
      return (
        <Input
          type="date"
          aria-label={label}
          value={dayOf(rule.value) ?? ""}
          onChange={(event) => set(() => dayValue(rule.operator, event.target.value || undefined))}
        />
      );
    case "days":
      return (
        <div role="group" aria-label={label} className="flex min-w-0 flex-1 gap-2">
          {(["from", "to"] as const).map((end, i) => (
            <Input
              key={end}
              type="date"
              aria-label={`${label} ${end}`}
              value={dayOf(pair(rule.value)[i]) ?? ""}
              onChange={(event) =>
                set((prev) => {
                  const [from, to] = pair(prev).map(dayOf);
                  const day = event.target.value || undefined;
                  return i === 0 ? daysValue(day, to) : daysValue(from, day);
                })
              }
            />
          ))}
        </div>
      );
  }
}

interface DataTableFilterRuleProps {
  rule: FilterRule;
  /** Position in the list, from 0. */
  index: number;
  total: number;
  builder: AdvancedFilter;
}

/** One row of the rule builder: column, operator, value, Remove. A labelled group ("Filter 1 of 3"). */
export function DataTableFilterRule({ rule, index, total, builder }: DataTableFilterRuleProps) {
  const field = builder.fields.find((f) => f.id === rule.column);
  if (!field) return null;
  const { kind } = field.meta;
  const name = `Filter ${index + 1}`;
  return (
    <div role="group" aria-label={`${name} of ${total}`} className="flex flex-wrap items-center gap-2">
      <div className="w-16 shrink-0 text-sm text-muted-foreground">
        {index === 0 && "Where"}
        {index === 1 && (
          <FilterSelect
            label="Join filters with"
            value={builder.join}
            choices={[
              { value: "and", label: "and" },
              { value: "or", label: "or" },
            ]}
            onChange={(join) => builder.setJoin(join as "and" | "or")}
          />
        )}
        {index > 1 && builder.join}
      </div>
      <FilterSelect
        label={`${name} column`}
        data-rule-column={rule.id}
        value={rule.column}
        choices={builder.fields.map((f) => ({ value: f.id, label: f.meta.label }))}
        onChange={(column) => builder.setColumn(rule.id, column)}
        className="w-36"
      />
      <FilterSelect
        label={`${name} operator`}
        value={rule.operator}
        choices={builderOperators(kind, rule.operator).map((operator) => ({ value: operator, label: operatorLabel(kind, operator) }))}
        onChange={(operator) => builder.setOperator(rule.id, operator as FilterRule["operator"])}
        className="w-40"
      />
      <div className="flex min-w-40 flex-1 items-center">
        <RuleValue rule={rule} field={field} name={name} builder={builder} />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove filter: ${ruleSummary(field, rule)}`}
        onPress={() => builder.remove(rule.id)}
      >
        <X aria-hidden />
      </Button>
      {outOfOrder(kind, rule) && (
        <p role="alert" className="basis-full text-xs text-destructive">
          The first value must not be above the second, so this filter is not applied yet.
        </p>
      )}
    </div>
  );
}
