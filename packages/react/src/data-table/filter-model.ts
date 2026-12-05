import type { FilterModel, FilterOperator } from "@tablewright/core";

export const NO_FILTERS: FilterModel = { join: "and", rules: [] };

/** The rule of one column. The toolbar writes at most one rule per column, with the column id as the rule id. */
export const ruleFor = (model: FilterModel, column: string) =>
  model.rules.find((rule) => rule.column === column);

/** Sets the rule of one column in place (or appends it); `undefined` removes it. */
export function withRule(
  model: FilterModel,
  column: string,
  operator: FilterOperator,
  value?: unknown,
): FilterModel {
  if (value === undefined) {
    return { ...model, rules: model.rules.filter((rule) => rule.column !== column) };
  }
  const rule = { id: column, column, operator, value };
  const exists = model.rules.some((r) => r.column === column);
  return {
    ...model,
    rules: exists
      ? model.rules.map((r) => (r.column === column ? rule : r))
      : [...model.rules, rule],
  };
}

/** The values an enum column's `in` rule selects. */
export function selectedValues(model: FilterModel, column: string): string[] {
  const rule = ruleFor(model, column);
  return rule?.operator === "in" && Array.isArray(rule.value) ? rule.value.map(String) : [];
}

/** "1 result", "25 results": the text of every result-count live region. */
export const resultText = (count: number) => `${count} ${count === 1 ? "result" : "results"}`;
