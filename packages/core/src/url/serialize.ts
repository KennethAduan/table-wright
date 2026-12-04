import {
  DEFAULT_JOIN, DEFAULT_PAGE, DEFAULT_PER_PAGE,
  type TableUrlState,
} from "./table-url-state";

/**
 * Defaults are left out, so a default table has an empty query.
 * Throws if a sort id is empty, repeated or contains a comma: column ids are developer-defined, so that is a bug.
 */
export function serialize(state: Partial<TableUrlState>): Record<string, string> {
  const out: Record<string, string> = {};
  if (state.page !== undefined && state.page !== DEFAULT_PAGE) out.page = String(state.page);
  if (state.perPage !== undefined && state.perPage !== DEFAULT_PER_PAGE) {
    out.perPage = String(state.perPage);
  }
  if (state.sort?.length) {
    const seen = new Set<string>();
    for (const { id } of state.sort) {
      if (id === "") throw new Error("Sort id cannot be empty");
      if (seen.has(id)) throw new Error(`Duplicate sort id: ${id}`);
      seen.add(id);
      if (id.includes(",")) throw new Error(`Sort id cannot contain a comma: ${id}`);
    }
    out.sort = state.sort.map((s) => `${s.id}.${s.desc ? "desc" : "asc"}`).join(",");
  }
  if (state.filters?.rules.length) {
    // shortcut: plain JSON only, no base64url fallback for long filters (§22); add one if URLs get too long.
    out.filters = JSON.stringify(state.filters.rules);
  }
  if (state.filters && state.filters.join !== DEFAULT_JOIN) out.join = state.filters.join;
  return out;
}
