import { parse, toQuery, type FilterModel, type TableUrlState } from "@tablewright/core";
import { parseAsString, useQueryStates } from "nuqs";
import { useMemo } from "react";

// Raw strings: the format lives in `@tablewright/core`, nuqs only moves them in and out of the URL.
export const URL_KEYS = ["page", "perPage", "sort", "filters", "join"] as const;
const parsers = Object.fromEntries(
  URL_KEYS.map((key) => [key, parseAsString]),
) as Record<(typeof URL_KEYS)[number], typeof parseAsString>;

export type RawUrl = Record<(typeof URL_KEYS)[number], string | null>;

/** Client mode clamps the page to the real page count; server mode trusts the URL (the server must clamp). */
export function toUrlState(raw: RawUrl, rowCount: number | null): TableUrlState {
  const url = parse({
    page: raw.page ?? undefined,
    perPage: raw.perPage ?? undefined,
    sort: raw.sort ?? undefined,
    filters: raw.filters ?? undefined,
    join: raw.join ?? undefined,
  });
  if (rowCount === null) return url;
  const pageCount = Math.ceil(rowCount / url.perPage);
  return { ...url, page: Math.max(1, Math.min(url.page, pageCount)) };
}

/** The raw URL keys, and the filter model parsed from them (same identity while those two keys are unchanged). */
export function useRawUrl(shallow: boolean) {
  const [raw, setRaw] = useQueryStates(parsers, { shallow });
  const filters: FilterModel = useMemo(
    () => toUrlState(raw, null).filters,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `raw` is a new object each render; only its two keys matter
    [raw.filters, raw.join],
  );
  return { raw, setRaw, filters };
}

/** The effective state (page clamped when `rowCount` is known) and its `toQuery`. */
export function useUrlState(raw: RawUrl, rowCount: number | null) {
  const url = useMemo(
    () => toUrlState(raw, rowCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `raw` is a new object each render; its keys are the dependencies
    [raw.page, raw.perPage, raw.sort, raw.filters, raw.join, rowCount],
  );
  // Stable while the request is unchanged, so it can be a query key. Keyed on the effective page, not rowCount.
  const query = useMemo(
    () => toQuery(url),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the request, not on `url`, so a rowCount change keeps the same query
    [url.page, raw.perPage, raw.sort, raw.filters, raw.join],
  );
  return { url, query };
}
