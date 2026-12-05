import { operatorsFor, type FilterModel, type FilterRule } from "@tablewright/core";
import type { RowData } from "@tanstack/react-table";
import { useEffect, useRef, useState } from "react";
import { newId } from "./filter-model";
import { blankRule, isComplete, withColumn, withOperator, type BuilderField } from "./filter-rule-values";
import type { DataTableFilters, DataTableInstance } from "./use-data-table";

/** Rules that are not written yet, with the row they sit in. */
interface Draft {
  rule: FilterRule;
  index: number;
}

/** The URL's rule of an id when a typed edit began (`rule` is `undefined` for a draft). The edit is written only if that rule is unchanged. */
interface Seen {
  rule?: FilterRule;
}

/**
 * State of the rule builder. The URL holds the complete rules (`filters.model`); rules that cannot filter yet
 * (a new row, an empty value) live here as drafts, so a half-built rule never reaches the URL or the server.
 * Every edit is live: a complete rule is written at once (one page reset, only the changed URL keys); typed values are debounced by their inputs.
 * Every write patches the one rule that was edited in the latest model and keeps all other rules, so an edit never undoes a change made elsewhere.
 * Rules the builder cannot show (an unknown column, an operator the column kind does not have, a value of the wrong shape) are left alone.
 * A draft whose id a rule of the URL has taken (the toolbar reuses the column id) is shown under another id, so a Remove never hits the live rule.
 */
export function useAdvancedFilter<TData extends RowData>(
  table: DataTableInstance<TData>,
  filters: DataTableFilters,
) {
  const fields: BuilderField[] = table
    .getAllLeafColumns()
    .flatMap((column) => (column.columnDef.meta ? [{ id: column.id, meta: column.columnDef.meta }] : []));
  const fieldOf = (column: string) => fields.find((field) => field.id === column);
  const complete = (rule: FilterRule) => {
    const field = fieldOf(rule.column);
    return field !== undefined && isComplete(field.meta.kind, rule);
  };
  // Shown in the builder: the rules of the URL it understands, with the drafts put back in their rows.
  const managed = (rule: FilterRule) => {
    const field = fieldOf(rule.column);
    return field !== undefined && operatorsFor(field.meta.kind).includes(rule.operator) && complete(rule);
  };

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const rows = filters.model.rules.filter(managed);
  const taken = new Set(filters.model.rules.map((rule) => rule.id));
  for (const { rule, index } of drafts) {
    let id = rule.id;
    while (taken.has(id)) id += "-draft";
    taken.add(id);
    rows.splice(Math.min(index, rows.length), 0, id === rule.id ? rule : { ...rule, id });
  }
  // Edits in one event (a blur commit, then a click) build on each other; the next render starts again from the state.
  const current = useRef(rows);
  useEffect(() => {
    current.current = rows;
  });

  /** What to focus after the next render: a rule id (its column select) or "add". */
  const focus = useRef<string | null>(null);
  /** Attach to the element that holds the rows and the Add button. */
  const root = useRef<HTMLDivElement>(null);
  // Add and Remove replace the focused element: move focus to a control that is still there (DOM only, no state).
  useEffect(() => {
    const target = focus.current;
    if (!target || !root.current) return;
    focus.current = null;
    const controls = [...root.current.querySelectorAll<HTMLElement>("[data-rule-column], [data-add-filter]")];
    controls.find((el) => (target === "add" ? "addFilter" in el.dataset : el.dataset.ruleColumn === target))?.focus();
  });

  /**
   * `next` is the list of rows after the edit of rule `id`. With `seen`, the edit is dropped if the URL's rule of that id is no longer
   * the one the edit started from (changed or removed elsewhere). `resetJoin` puts `join` back to "and".
   */
  const apply = (next: FilterRule[], id: string, { seen, resetJoin }: { seen?: Seen; resetJoin?: boolean } = {}) => {
    // A pending write can wait in a suspended transition, so the check runs again inside the URL update.
    const moved = (model: FilterModel) =>
      seen !== undefined && JSON.stringify(model.rules.find((rule) => rule.id === id)) !== JSON.stringify(seen.rule);
    if (moved(filters.model)) return;
    current.current = next;
    setDrafts(next.flatMap((rule, index) => (complete(rule) ? [] : [{ rule, index }])));
    filters.setModel((prev) => {
      if (moved(prev)) return prev;
      const rule = next.find((r) => r.id === id);
      const at = prev.rules.findIndex((r) => r.id === id);
      let rules = prev.rules;
      if (rule && complete(rule)) {
        if (at >= 0) rules = prev.rules.map((r, i) => (i === at ? rule : r));
        else {
          // A draft that became complete goes after the rule that comes before it in the builder.
          const before = new Set(next.slice(0, next.indexOf(rule)).map((r) => r.id));
          const after = prev.rules.reduce((end, r, i) => (before.has(r.id) ? i + 1 : end), 0);
          rules = [...prev.rules.slice(0, after), rule, ...prev.rules.slice(after)];
        }
      } else if (at >= 0) rules = prev.rules.filter((_, i) => i !== at);
      const join = resetJoin ? "and" : prev.join;
      return rules === prev.rules && join === prev.join ? prev : { ...prev, rules, join };
    });
  };

  return {
    fields,
    rows,
    /** Complete rules in the URL: the badge on the trigger. */
    count: filters.model.rules.length,
    join: filters.model.join,
    root,
    add: () => {
      const field = fields[0];
      if (!field) return;
      const rule = blankRule(field, newId());
      focus.current = rule.id;
      apply([...current.current, rule], rule.id);
    },
    remove: (id: string) => {
      const at = current.current.findIndex((rule) => rule.id === id);
      const next = current.current.filter((rule) => rule.id !== id);
      // The next row, else the one before it, else the Add button.
      focus.current = (next[at] ?? next[at - 1])?.id ?? "add";
      // With one row left the join selector is gone: do not keep an "or" that the next filter would inherit.
      apply(next, id, { resetJoin: next.length <= 1 });
    },
    setColumn: (id: string, column: string) => {
      const field = fieldOf(column);
      if (field) apply(current.current.map((rule) => (rule.id === id ? withColumn(rule, field) : rule)), id);
    },
    setOperator: (id: string, operator: FilterRule["operator"]) =>
      apply(
        current.current.map((rule) => {
          const field = fieldOf(rule.column);
          return rule.id === id && field ? withOperator(rule, field.meta.kind, operator) : rule;
        }),
        id,
      ),
    /** The URL's rule of this id, to hand to `setValue` as `seen` when a typed edit begins. */
    seen: (id: string): Seen => ({ rule: filters.model.rules.find((rule) => rule.id === id) }),
    /** `change` gets the value of the latest edit, so two inputs of one rule (a range) do not overwrite each other. */
    setValue: (id: string, change: (value: unknown) => unknown, seen?: Seen) =>
      apply(current.current.map((rule) => (rule.id === id ? { ...rule, value: change(rule.value) } : rule)), id, { seen }),
    setJoin: (join: "and" | "or") =>
      filters.setModel((prev) => (prev.join === join ? prev : { ...prev, join })),
    clear: () => {
      focus.current = "add";
      current.current = [];
      setDrafts([]);
      filters.reset();
    },
  };
}

/** What the rows of the builder need: everything but the `root` ref, which only the container uses. */
export type AdvancedFilter = Omit<ReturnType<typeof useAdvancedFilter>, "root">;
