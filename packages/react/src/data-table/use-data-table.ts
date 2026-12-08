import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  functionalUpdate,
  globalFilteringFeature,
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
  serialize,
  type ColumnMeta,
  type FilterModel,
  type FilterRule,
  type TableUrlState,
} from "@tablewright/core";
import { useMemo, useState } from "react";
import { facetCounts, filterByModel } from "./filter-rows";
import { NO_FILTERS, withRule } from "./filter-model";
import { URL_KEYS, toUrlState, useRawUrl, useUrlState } from "./use-url-state";

// One feature set for both modes: server mode bypasses the row models with `manual*` flags.
const features = tableFeatures({
  columnMeta: {} as ColumnMeta,
  columnVisibilityFeature,
  // Filtering runs inside TanStack, on the core rows, so rows keep their id and index (selection stays on the same row).
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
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

// The filter model runs as TanStack's global filter, which skips columns with `enableGlobalFilter: false`; Tablewright filters every column it is asked to.
const filterable = <T extends RowData>(columns: DataTableColumnDef<T>[]): DataTableColumnDef<T>[] =>
  columns.map((c) => ({
    ...c,
    enableGlobalFilter: true,
    ...("columns" in c && c.columns ? { columns: filterable(c.columns as DataTableColumnDef<T>[]) } : {}),
  }) as DataTableColumnDef<T>);

/** URL state and `toQuery` of it, readable before the table data exists (for example as a `useQuery` key). Unclamped, like server mode. */
export function useDataTableQuery() {
  const { raw, filters } = useRawUrl(true);
  const { url, query } = useUrlState(raw, null, filters);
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
        rowCount?: never;
        getRowId?: (row: TData, index: number) => string;
      }
    | {
        /** `data` is one page already sorted by the server. */
        mode: "server";
        /** Total number of pages. */
        pageCount: number;
        /** Default `false`: the URL update reaches the server, so a Server Component refetches. Use `true` when fetching on the client. */
        shallow?: boolean;
        /** Total rows over all pages, for "N results". Without it the toolbar counts the rows on this page. */
        rowCount?: number;
        /** Required: without it, selection follows row position across pages. */
        getRowId: (row: TData, index: number) => string;
      }
  );

/** Filter state and setters, from `useDataTable`. The toolbar reads and writes the filters through it. */
export interface DataTableFilters {
  model: FilterModel;
  /** Rows the filters keep (`table.getRowCount()`): the text of the result-count live regions. */
  count: number;
  /** Replaces the model (or builds the next one from the previous). Resets the page to 1. An updater that returns `prev` itself writes nothing. */
  setModel: (next: FilterModel | ((prev: FilterModel) => FilterModel)) => void;
  /** Sets the one rule of a column; `undefined` removes it. */
  setRule: (column: string, operator: FilterRule["operator"], value?: unknown) => void;
  /** Removes every rule. */
  reset: () => void;
  /** Counts `reset()` calls, so a search box can drop the text it was about to write. */
  resets: number;
  /** Rows per value of a column, over the rows the other filters keep. Client mode only; `undefined` in server mode. */
  facetCounts: (column: string) => Record<string, number> | undefined;
}

/** TanStack Table with page, page size, sort and filters kept in the URL (defaults omitted). */
export function useDataTable<TData extends RowData>({
  data,
  columns,
  mode,
  pageCount,
  rowCount: totalRows,
  shallow,
  getRowId,
}: UseDataTableOptions<TData>) {
  const server = mode === "server";
  const { raw, setRaw, filters: model } = useRawUrl(server ? (shallow ?? false) : true);
  // Client mode: the filtered row count clamps the page, but only the table knows it. It is read after `useTable` below
  // and stored here (set during render, so there is no extra commit).
  const [filtered, setFiltered] = useState<number | null>(null);
  const rowCount = server ? null : filtered;
  const { url, query } = useUrlState(raw, rowCount, model);

  const pagination: PaginationState = {
    pageIndex: url.page - 1,
    pageSize: url.perPage,
  };
  const sorting: SortingState = url.sort;

  // Updaters resolve inside nuqs's functional setter so several calls in one batch build on each other.
  // Only keys that changed are written; `serialize` leaves defaults out, so those keys clear from the URL.
  const write = (change: (prev: TableUrlState) => Partial<TableUrlState>) =>
    setRaw((prevRaw) => {
      // The stored count belongs to the rendered filters: once an earlier call in this batch changed them, it is stale.
      const stale = prevRaw.filters !== raw.filters || prevRaw.join !== raw.join;
      const prev = toUrlState(prevRaw, stale ? null : rowCount);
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

  const allColumns = useMemo(() => filterable(columns), [columns]);
  const table = useTable({
    features,
    columns: allColumns,
    data,
    getRowId,
    // The whole model is the global filter: `filterByModel` runs core `evaluate` on each row.
    state: {
      pagination,
      sorting,
      globalFilter: server || model.rules.length === 0 ? undefined : model,
    },
    globalFilterFn: filterByModel,
    getColumnCanGlobalFilter: () => true,
    manualFiltering: server,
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
    rowCount: server ? totalRows : undefined,
    autoResetPageIndex: false,
  });

  const count = server ? null : table.getPrePaginatedRowModel().rows.length;
  if (count !== filtered) setFiltered(count);

  const [resets, setResets] = useState(0);
  const setModel: DataTableFilters["setModel"] = (next) =>
    void write((prev) => {
      const filters = functionalUpdate(next, prev.filters);
      // Returning the same model is "nothing to do": no write, and the page stays.
      return filters === prev.filters ? {} : { filters, page: 1 };
    });
  const filters: DataTableFilters = {
    model,
    count: table.getRowCount(),
    setModel,
    setRule: (column, operator, value) =>
      setModel((prev) => withRule(prev, column, operator, value)),
    reset: () => {
      setModel(NO_FILTERS);
      setResets((n) => n + 1);
    },
    resets,
    facetCounts: (column) => (server ? undefined : facetCounts(table, model, column)),
  };

  return { table, query, filters };
}
