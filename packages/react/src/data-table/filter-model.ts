import type { ColumnOption, FilterModel, FilterOperator, FilterRule } from "@tablewright/core";
import type { ComponentType } from "react";

/** Icons for `meta.options[].icon`: the key is the option's `icon` string, the value a component such as a lucide icon. Meta stays plain data. */
export type OptionIcons = Record<string, ComponentType<{ className?: string; "aria-hidden"?: boolean }>>;

export const NO_FILTERS: FilterModel = { join: "and", rules: [] };

/** The icon component for an option, if its `icon` has an entry in `icons`. */
export const optionIcon = (icons: OptionIcons | undefined, option: ColumnOption) =>
  // Own keys only: an icon name such as "constructor" must not resolve to an inherited Object member.
  option.icon && icons && Object.hasOwn(icons, option.icon) ? icons[option.icon] : undefined;

/** A fresh rule id for the rule builder. Random, so it cannot collide with an id that is already in the URL. */
export const newId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

/**
 * The rule of one column and operator. The toolbar owns one rule per column and operator (`in` for a faceted filter,
 * `contains` for search, `between` for dates); the rule builder can add more rules next to them.
 */
export const ruleFor = (model: FilterModel, column: string, operator?: FilterOperator): FilterRule | undefined =>
  model.rules.find((rule) => rule.column === column && (!operator || rule.operator === operator));

/**
 * Sets the rule of one column and operator in place (keeping its id), or appends it; `undefined` removes it.
 * Rules with another operator on the same column are not touched.
 */
export function withRule(
  model: FilterModel,
  column: string,
  operator: FilterOperator,
  value?: unknown,
): FilterModel {
  const at = model.rules.findIndex((rule) => rule.column === column && rule.operator === operator);
  if (value === undefined) {
    return at < 0 ? model : { ...model, rules: model.rules.filter((_, i) => i !== at) };
  }
  if (at >= 0) {
    return { ...model, rules: model.rules.map((rule, i) => (i === at ? { ...rule, value } : rule)) };
  }
  // The column id is the rule id, unless a builder rule already took it.
  const id = model.rules.some((rule) => rule.id === column) ? newId() : column;
  return { ...model, rules: [...model.rules, { id, column, operator, value }] };
}

/** The values an enum column's `in` rule selects. */
export function selectedValues(model: FilterModel, column: string): string[] {
  const rule = ruleFor(model, column, "in");
  return Array.isArray(rule?.value) ? rule.value.map(String) : [];
}

/** "1 result", "25 results": the text of every result-count live region. */
export const resultText = (count: number) => `${count} ${count === 1 ? "result" : "results"}`;
