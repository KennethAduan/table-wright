import type { SortItem } from "./types";

/**
 * Header click: none -> asc -> desc -> none.
 * Without `multi` (no shift key) other columns are dropped; with it they keep their order.
 */
export function cycleSort(sort: SortItem[], id: string, multi = false): SortItem[] {
  const current = sort.find((s) => s.id === id);
  const kept = multi ? sort : sort.filter((s) => s.id === id);
  if (!current) return [...kept, { id, desc: false }];
  if (current.desc) return kept.filter((s) => s.id !== id);
  return kept.map((s) => (s.id === id ? { id, desc: true } : s));
}
