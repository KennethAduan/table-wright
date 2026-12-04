/** `date` columns must return a `Date` from `getValue`. */
export type ColumnKind = "text" | "number" | "date" | "enum" | "boolean";

/** One choice of an `enum` column. */
export interface ColumnOption {
  label: string;
  value: string;
  icon?: string;
}

/** Static description of a column. */
export interface ColumnMeta {
  kind: ColumnKind;
  label: string;
  /** Choices for `enum` columns. */
  options?: ColumnOption[];
  /** Display unit for `number` columns. */
  unit?: string;
}
