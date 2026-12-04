import { isValidOperand } from "../filters/operand";
import { FILTER_OPERATORS, type FilterRule } from "../filters/types";
import type { SortItem } from "../sorting/types";
import {
  DEFAULT_PAGE, DEFAULT_PER_PAGE, MAX_PER_PAGE,
  type TableUrlState,
} from "./table-url-state";

/** Digits only, clamped to at least 1; anything else is the fallback. */
const positiveInt = (raw: string | undefined, fallback: number): number =>
  raw !== undefined && /^\d+$/.test(raw) ? Math.max(1, Number(raw)) : fallback;

/** Query adapters may give `string[]` for a repeated param: take the first item, ignore non-strings. */
const first = (v: unknown): string | undefined => {
  const x = Array.isArray(v) ? v[0] : v;
  return typeof x === "string" ? x : undefined;
};

function parseSort(raw: string | undefined): SortItem[] {
  const seen = new Set<string>();
  const out: SortItem[] = [];
  for (const part of (raw ?? "").split(",")) {
    // Last dot, so nested column ids like "user.name" survive.
    const dot = part.lastIndexOf(".");
    const id = part.slice(0, dot);
    const dir = part.slice(dot + 1);
    if (dot < 1 || (dir !== "asc" && dir !== "desc") || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, desc: dir === "desc" });
  }
  return out;
}

function toRule(raw: unknown): FilterRule | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const { id, column, operator } = r;
  if (typeof id !== "string" || typeof column !== "string") return null;
  if (!FILTER_OPERATORS.some((op) => op === operator)) return null;
  const op = operator as FilterRule["operator"];
  return isValidOperand(op, r.value) ? { id, column, operator: op, value: r.value } : null;
}

function parseRules(raw: string | undefined): FilterRule[] {
  if (!raw) return [];
  try {
    const json: unknown = JSON.parse(raw);
    return Array.isArray(json) ? json.flatMap((r) => toRule(r) ?? []) : [];
  } catch {
    return [];
  }
}

/** Never throws: anything invalid falls back to its default. `perPage` is clamped to `MAX_PER_PAGE`. */
export function parse(params: Record<string, string | string[] | undefined>): TableUrlState {
  const perPage = Math.min(positiveInt(first(params.perPage), DEFAULT_PER_PAGE), MAX_PER_PAGE);
  let page = positiveInt(first(params.page), DEFAULT_PAGE);
  // Page and the end offset must stay exact, so an unsafe page falls back to page 1.
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(page * perPage)) page = DEFAULT_PAGE;
  return {
    page,
    perPage,
    sort: parseSort(first(params.sort)),
    filters: { join: first(params.join) === "or" ? "or" : "and", rules: parseRules(first(params.filters)) },
  };
}
