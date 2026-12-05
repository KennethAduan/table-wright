import { operatorsFor, type ColumnKind, type ColumnMeta, type FilterOperator, type FilterRule } from "@tablewright/core";
import { dayOf, dayRange, dayRangeOf, formatDay } from "./date-range";

/** A column the rule builder can filter: a leaf column with `meta`. */
export interface BuilderField {
  id: string;
  meta: ColumnMeta;
}

/** The control a rule's value needs. */
export type ValueKind = "none" | "text" | "number" | "range" | "one" | "many" | "boolean" | "day" | "days";

const LABELS: Record<FilterOperator, string> = {
  eq: "is",
  neq: "is not",
  contains: "contains",
  notContains: "does not contain",
  lt: "is less than",
  lte: "is at most",
  gt: "is greater than",
  gte: "is at least",
  between: "is between",
  in: "is in",
  notIn: "is not in",
  isEmpty: "is empty",
  isNotEmpty: "is not empty",
};
const DATE_LABELS: Partial<Record<FilterOperator, string>> = {
  lt: "is before",
  lte: "is on or before",
  gt: "is after",
  gte: "is on or after",
};

/** Human label of an operator: "is", "is not", "contains", "is before" (dates), "is between", "is empty". */
export const operatorLabel = (kind: ColumnKind, operator: FilterOperator) =>
  (kind === "date" && DATE_LABELS[operator]) || LABELS[operator];

/**
 * The operators the builder offers. Dates have no is / is not: a day is a whole UTC day and `eq` compares instants,
 * so "is Jan 3" would miss a row at 13:00. Whole-day equality is "is between" with the same day at both ends.
 * A rule that already has one of them (an old URL) keeps it in its own list.
 */
export const builderOperators = (kind: ColumnKind, current?: FilterOperator) =>
  operatorsFor(kind).filter((op) => kind !== "date" || (op !== "eq" && op !== "neq") || op === current);

export function valueKind(kind: ColumnKind, operator: FilterOperator): ValueKind {
  if (operator === "isEmpty" || operator === "isNotEmpty") return "none";
  switch (kind) {
    case "text": return "text";
    case "number": return operator === "between" ? "range" : "number";
    case "enum": return operator === "in" || operator === "notIn" ? "many" : "one";
    case "boolean": return "boolean";
    case "date": return operator === "between" ? "days" : "day";
  }
}

// A day is a whole UTC day, like the toolbar's date filter: "after" and "at most" mean the end of the day, the others its start.
const END = new Set<FilterOperator>(["lte", "gt"]);
/** The ISO string a single-day operator writes for a "YYYY-MM-DD" day. */
export const dayValue = (operator: FilterOperator, day?: string) =>
  day && (END.has(operator) ? dayRange(day, day)[1] : dayRange(day, day)[0]);
/** A `between` value from two days; an end that is not chosen yet stays `undefined` (the rule is then incomplete). */
export const daysValue = (from?: string, to?: string) => [from && dayRange(from, from)[0], to && dayRange(to, to)[1]];

/** Does the rule have a value its operator can use? Only complete rules are written to the URL. */
export function isComplete(kind: ColumnKind, rule: FilterRule): boolean {
  const { value } = rule;
  const finite = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  switch (valueKind(kind, rule.operator)) {
    case "none": return true;
    case "text": return typeof value === "string" && value.trim() !== "";
    case "number": return finite(value);
    case "range": return Array.isArray(value) && value.length === 2 && finite(value[0]) && finite(value[1]) && value[0] <= value[1];
    case "one": return typeof value === "string" && value !== "";
    case "many": return Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === "string");
    case "boolean": return typeof value === "boolean";
    case "day": return dayOf(value) !== undefined;
    case "days": return dayRangeOf(value) !== undefined;
  }
}

/** A new rule with the first operator of the column and no value. */
export const blankRule = (field: BuilderField, id: string): FilterRule => ({
  id,
  column: field.id,
  operator: builderOperators(field.meta.kind)[0]!,
  value: undefined,
});

/** Another column: operator and value go back to valid defaults. */
export const withColumn = (rule: FilterRule, field: BuilderField): FilterRule => blankRule(field, rule.id);

/** Another operator: the value stays when the new operator takes the same kind of value (is / is not), otherwise it is cleared. */
export function withOperator(rule: FilterRule, kind: ColumnKind, operator: FilterOperator): FilterRule {
  const from = valueKind(kind, rule.operator);
  const to = valueKind(kind, operator);
  const value = to === "day" ? dayValue(operator, dayOf(rule.value)) : from === to ? rule.value : undefined;
  return { ...rule, operator, value };
}

/** "Status is in Todo, Done": the name of a rule, for the Remove button. */
export function ruleSummary(field: BuilderField, rule: FilterRule): string {
  const { kind, label, options } = field.meta;
  const { value } = rule;
  const choice = (v: unknown) => options?.find((o) => o.value === v)?.label ?? String(v);
  const text = {
    none: undefined,
    text: value,
    number: value,
    range: Array.isArray(value) && value.length === 2 ? `${value[0] ?? "…"} and ${value[1] ?? "…"}` : undefined,
    one: value === undefined ? undefined : choice(value),
    many: Array.isArray(value) ? value.map(choice).join(", ") : undefined,
    boolean: typeof value === "boolean" ? (value ? "True" : "False") : undefined,
    day: dayOf(value) && formatDay(dayOf(value)!),
    days: Array.isArray(value) && value.length === 2 ? value.map((v) => (dayOf(v) ? formatDay(dayOf(v)!) : "…")).join(" and ") : undefined,
  }[valueKind(kind, rule.operator)];
  return [label, operatorLabel(kind, rule.operator), text].filter((part) => part !== undefined && part !== "").join(" ");
}

/** A range whose first end is after the second: incomplete, and the builder says why. */
export function outOfOrder(kind: ColumnKind, rule: FilterRule): boolean {
  const { value } = rule;
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [a, b] = value;
  switch (valueKind(kind, rule.operator)) {
    case "range": return Number.isFinite(a) && Number.isFinite(b) && a > b;
    case "days": return dayOf(a) !== undefined && dayOf(b) !== undefined && Date.parse(a) > Date.parse(b);
    default: return false;
  }
}
