import {
  createPaginatedRowModel,
  createSortedRowModel,
  functionalUpdate,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  columnVisibilityFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type ReactTable,
  type RowData,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import {
  MAX_PER_PAGE,
  parse,
  serialize,
  toQuery,
  type ColumnMeta,
  type TableUrlState,
} from "@tablewright/core";
import { parseAsString, useQueryStates } from "nuqs";
import { useMemo } from "react";

// One feature set for both modes: server mode bypasses the row models with `manual*` flags.
const features = tableFeatures({
  columnMeta: {} as ColumnMeta,
  columnVisibilityFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type DataTableFeatures = typeof features;
export type DataTableInstance<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData
>;
export type DataTableColumnDef<
  TData extends RowData,
  TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue>;

// Raw strings: the format lives in `@tablewright/core`, nuqs only moves them in and out of the URL.
const URL_KEYS = ["page", "perPage", "sort", "filters", "join"] as const;
const parsers = Object.fromEntries(
  URL_KEYS.map((key) => [key, parseAsString]),
) as Record<(typeof URL_KEYS)[number], typeof parseAsString>;

type RawUrl = Record<(typeof URL_KEYS)[number], string | null>;

/** Client mode clamps the page to the real page count; server mode trusts the URL (the server must clamp). */
function toUrlState(raw: RawUrl, rowCount: number | null): TableUrlState {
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

function useUrlState(rowCount: number | null, shallow: boolean) {
  const [raw, setRaw] = useQueryStates(parsers, { shallow });
  const url = useMemo(
    () => toUrlState(raw, rowCount),
    [raw.page, raw.perPage, raw.sort, raw.filters, raw.join, rowCount],
  );
  // Stable while the request is unchanged, so it can be a query key. Keyed on the effective page, not rowCount.
  const query = useMemo(
    () => toQuery(url),
    [url.page, raw.perPage, raw.sort, raw.filters, raw.join],
  );
  return { setRaw, url, query };
}

/** URL state and `toQuery` of it, readable before the table data exists (for example as a `useQuery` key). Unclamped, like server mode. */
export function useDataTableQuery() {
  const { url, query } = useUrlState(null, true);
  return { state: url, query };
}

interface BaseOptions<TData extends RowData> {
  data: TData[];
  columns: DataTableColumnDef<TData>[];
}

export type UseDataTableOptions<TData extends RowData> = BaseOptions<TData> &
  (
    | {
        /** `data` is every row; TanStack sorts and pages it. */
        mode: "client";
        /** Ignored in client mode. */
        pageCount?: number;
        /** Client mode is always shallow. */
        shallow?: never;
        getRowId?: (row: TData, index: number) => string;
      }
    | {
        /** `data` is one page already sorted by the server. */
        mode: "server";
        /** Total number of pages. */
        pageCount: number;
        /** Default `false`: the URL update reaches the server, so a Server Component refetches. Use `true` when fetching on the client. */
        shallow?: boolean;
        /** Required: without it, selection follows row position across pages. */
        getRowId: (row: TData, index: number) => string;
      }
  );

/** TanStack Table with page, page size and sort kept in the URL (defaults omitted). */
export function useDataTable<TData extends RowData>({
  data,
  columns,
  mode,
  pageCount,
  shallow,
  getRowId,
}: UseDataTableOptions<TData>) {
  const server = mode === "server";
  const rowCount = server ? null : data.length;
  const { setRaw, url, query } = useUrlState(
    rowCount,
    server ? (shallow ?? false) : true,
  );

  const pagination: PaginationState = {
    pageIndex: url.page - 1,
    pageSize: url.perPage,
  };
  const sorting: SortingState = url.sort;

  // Updaters resolve inside nuqs's functional setter so several calls in one batch build on each other.
  // Only keys that changed are written; `serialize` leaves defaults out, so those keys clear from the URL.
  const write = (change: (prev: TableUrlState) => Partial<TableUrlState>) =>
    setRaw((prevRaw) => {
      const prev = toUrlState(prevRaw, rowCount);
      const patch = change(prev);
      // A rejected update must not write anything, not even the clamped page.
      if (Object.keys(patch).length === 0) return {};
      // Compare against the unclamped URL, so a stale `?page=9` is cleared when the change resets the page.
      const before = serialize(toUrlState(prevRaw, null));
      const after = serialize({ ...prev, ...patch });
      return Object.fromEntries(
        URL_KEYS.filter((key) => after[key] !== before[key]).map((key) => [
          key,
          after[key] ?? null,
        ]),
      );
    });

  const table = useTable({
    features,
    columns,
    data,
    getRowId,
    state: { pagination, sorting },
    onPaginationChange: (updater: Updater<PaginationState>) =>
      void write((prev) => {
        const next = functionalUpdate(updater, {
          pageIndex: prev.page - 1,
          pageSize: prev.perPage,
        });
        // Only whole sizes round-trip through the URL; reject the whole update, since TanStack already moved the page for it.
        if (!Number.isInteger(next.pageSize) || next.pageSize < 1) return {};
        const perPage = Math.min(next.pageSize, MAX_PER_PAGE);
        // A new page size makes the old page number meaningless.
        return {
          perPage,
          page: perPage === prev.perPage ? next.pageIndex + 1 : 1,
        };
      }),
    onSortingChange: (updater: Updater<SortingState>) =>
      void write((prev) => ({
        sort: functionalUpdate(updater, prev.sort),
        page: 1,
      })),
    manualSorting: server,
    manualPagination: server,
    pageCount: server ? pageCount : undefined,
    autoResetPageIndex: false,
  });

  return { table, query };
}
