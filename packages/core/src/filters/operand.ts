import type { FilterOperator } from "./types";

const isScalar = (v: unknown): boolean =>
  typeof v === "string" ||
  typeof v === "boolean" ||
  (typeof v === "number" && !Number.isNaN(v)) ||
  (v instanceof Date && !Number.isNaN(v.getTime()));

/** Does `value` have the shape `operator` needs? Used by `url/parse` and `evaluate`. */
export function isValidOperand(operator: FilterOperator, value: unknown): boolean {
  switch (operator) {
    case "contains":
    case "notContains": return typeof value === "string";
    case "in":
    case "notIn": return Array.isArray(value) && value.every(isScalar);
    case "between": return Array.isArray(value) && value.length === 2 && value.every(isScalar);
    case "isEmpty":
    case "isNotEmpty": return true;
    default: return isScalar(value);
  }
}
