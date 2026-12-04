import type { FilterModel } from "../filters/types";
import type { TableUrlState } from "./table-url-state";

/** What a server needs to fetch one page. */
export interface TableQuery {
  offset: number;
  limit: number;
  orderBy: { column: string; direction: "asc" | "desc" }[];
  where: FilterModel;
}

/** Shape a server can query with. ORM adapters live in docs recipes, not here. */
export function toQuery(state: TableUrlState): TableQuery {
  return {
    offset: (state.page - 1) * state.perPage,
    limit: state.perPage,
    orderBy: state.sort.map((s) => ({ column: s.id, direction: s.desc ? "desc" : "asc" })),
    where: state.filters,
  };
}
