/** One sort key. */
export interface SortItem {
  /** Column id. Must not contain a comma if the sort goes in the URL. */
  id: string;
  desc: boolean;
}
