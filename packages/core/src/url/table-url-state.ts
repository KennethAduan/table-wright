import type { FilterModel } from "../filters/types";
import type { SortItem } from "../sorting/types";

/** Table state that lives in the URL. */
export interface TableUrlState {
  /** 1-based page number. */
  page: number;
  /** Rows per page, at most `MAX_PER_PAGE` after `parse`. */
  perPage: number;
  sort: SortItem[];
  filters: FilterModel;
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_PER_PAGE = 10;
export const DEFAULT_JOIN = "and";
export const MAX_PER_PAGE = 100;
