import { isValidOperand } from "./operand";
import type { FilterModel, FilterRule } from "./types";

/** Only strings, numbers and Dates convert to a timestamp; anything else is NaN (not comparable). */
const toTime = (v: unknown): number =>
  typeof v === "string" || typeof v === "number" || v instanceof Date ? new Date(v).getTime() : NaN;

/** Three-way compare, or null when the values are not comparable (null, NaN, mixed types). */
function compare(a: unknown, b: unknown): number | null {
  // A Date row value makes the operand a timestamp too, so ISO strings and Dates both work.
  const [x, y] = a instanceof Date ? [a.getTime(), toTime(b)] : [a, b];
  if (typeof x !== typeof y) return null;
  if (typeof x === "number" && (Number.isNaN(x) || Number.isNaN(y))) return null;
  if (typeof x !== "number" && typeof x !== "string" && typeof x !== "boolean") return null;
  return x < (y as typeof x) ? -1 : x > (y as typeof x) ? 1 : 0;
}

const isEmpty = (v: unknown): boolean =>
  v == null || v === "" || (Array.isArray(v) && v.length === 0);

// Only text and numbers can contain text; other cells (objects etc.) never match.
const contains = (v: unknown, needle: unknown): boolean =>
  (typeof v === "string" || typeof v === "number") &&
  String(v).toLowerCase().includes(String(needle ?? "").toLowerCase());

const isIn = (v: unknown, list: unknown): boolean =>
  Array.isArray(list) && list.some((item) => compare(v, item) === 0);

function between(v: unknown, range: unknown): boolean {
  if (!Array.isArray(range) || range.length !== 2) return false;
  const lo = compare(v, range[0]);
  const hi = compare(v, range[1]);
  return lo !== null && hi !== null && lo >= 0 && hi <= 0;
}

const NOT_DATE_OPERATORS = ["contains", "notContains", "isEmpty", "isNotEmpty"];

function matches(value: unknown, { operator, value: target }: FilterRule): boolean {
  if (!isValidOperand(operator, target)) return false;
  if (value instanceof Date && !NOT_DATE_OPERATORS.includes(operator)) {
    const operands: unknown[] = Array.isArray(target) ? target : [target];
    if (operands.some((x) => Number.isNaN(toTime(x)))) return false;
  }
  const c = () => compare(value, target);
  switch (operator) {
    case "eq": return c() === 0;
    case "neq": return c() !== 0;
    case "contains": return contains(value, target);
    case "notContains": return !contains(value, target);
    case "lt": return (c() ?? 1) < 0;
    case "lte": return (c() ?? 1) <= 0;
    case "gt": return (c() ?? -1) > 0;
    case "gte": return (c() ?? -1) >= 0;
    case "between": return between(value, target);
    case "in": return isIn(value, target);
    case "notIn": return !isIn(value, target);
    case "isEmpty": return isEmpty(value);
    case "isNotEmpty": return !isEmpty(value);
  }
}

/** Client-mode filtering. No rules means every row matches. */
export function evaluate<T>(
  row: T,
  model: FilterModel,
  getValue: (row: T, column: string) => unknown,
): boolean {
  if (model.rules.length === 0) return true;
  const test = (rule: FilterRule) => matches(getValue(row, rule.column), rule);
  return model.join === "and" ? model.rules.every(test) : model.rules.some(test);
}
