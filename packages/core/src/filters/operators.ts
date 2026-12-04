import type { ColumnKind } from "../columns/column-meta";
import type { FilterOperator } from "./types";

const EMPTY: FilterOperator[] = ["isEmpty", "isNotEmpty"];
const ORDERED: FilterOperator[] = ["eq", "neq", "lt", "lte", "gt", "gte", "between", ...EMPTY];

const BY_KIND: Record<ColumnKind, FilterOperator[]> = {
  text: ["eq", "neq", "contains", "notContains", ...EMPTY],
  number: ORDERED,
  date: ORDERED,
  enum: ["eq", "neq", "in", "notIn", ...EMPTY],
  boolean: ["eq", ...EMPTY],
};

export function operatorsFor(kind: ColumnKind): FilterOperator[] {
  return [...BY_KIND[kind]];
}
