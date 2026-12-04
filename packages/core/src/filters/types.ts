export const FILTER_OPERATORS = [
  "eq", "neq", "contains", "notContains",
  "lt", "lte", "gt", "gte", "between",
  "in", "notIn", "isEmpty", "isNotEmpty",
] as const;

/** Operators a rule can use. */
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

/** One condition on one column. */
export interface FilterRule {
  /** Stable id for UI lists. */
  id: string;
  column: string;
  operator: FilterOperator;
  /**
   * `contains`/`notContains` take a string, `between` takes `[low, high]`, `in`/`notIn` take an array,
   * `isEmpty`/`isNotEmpty` ignore it, the rest take a string, number or boolean.
   * A value of the wrong shape never matches (see `isValidOperand`).
   */
  value: unknown;
}

/** All rules of a table, joined with `and` or `or`. */
export interface FilterModel {
  join: "and" | "or";
  rules: FilterRule[];
}
