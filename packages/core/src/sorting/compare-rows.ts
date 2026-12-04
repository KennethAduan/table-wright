import type { SortItem } from "./types";

/** [type rank, key]: numbers < strings < booleans < Dates. Null (sorts last) for anything else, incl. NaN, invalid Dates and objects. */
function toSortable(v: unknown): [number, number | string] | null {
  if (v == null) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : [3, v.getTime()];
  if (typeof v === "number") return Number.isNaN(v) ? null : [0, v];
  if (typeof v === "boolean") return [2, Number(v)];
  return typeof v === "string" ? [1, v] : null;
}

const cmp = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0);

/** A total order: compare by type rank first, then within the type. */
function compareSortable([ra, a]: [number, number | string], [rb, b]: [number, number | string]) {
  if (ra !== rb) return cmp(ra, rb);
  return typeof a === "string" ? a.localeCompare(b as string) : cmp(a, b as number);
}

/** Comparator for a multi-sort. Mixed types sort by type rank; nulls go last in both directions; ties return 0. */
export function compareRows<T>(
  sort: SortItem[],
  getValue: (row: T, column: string) => unknown,
): (a: T, b: T) => number {
  return (a, b) => {
    for (const { id, desc } of sort) {
      const x = toSortable(getValue(a, id));
      const y = toSortable(getValue(b, id));
      if (x === null || y === null) {
        if (x === y) continue;
        return x === null ? 1 : -1;
      }
      const c = compareSortable(x, y);
      if (c !== 0) return desc ? -c : c;
    }
    return 0;
  };
}

/** Returns a sorted copy. Array.prototype.sort is stable, so ties keep their input order. */
export function sortRows<T>(
  rows: T[],
  sort: SortItem[],
  getValue: (row: T, column: string) => unknown,
): T[] {
  return [...rows].sort(compareRows(sort, getValue));
}
