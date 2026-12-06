export type ItemType = "registry:lib" | "registry:hook" | "registry:component";

export interface ItemDef {
  name: string;
  type: ItemType;
  title: string;
  description: string;
  /** The folder of `packages/react/src/` the files come from. Core uses `coreItem` instead. */
  feature: "data-table" | "data-grid";
  /** Files in that folder that every base shares. */
  shared: string[];
  /** File names that exist once per base (`base/`, `radix/`, `aria/`). */
  perBase: string[];
}

/** All of `packages/core/src`, found by walking the folder. */
export const coreItem = {
  name: "core",
  type: "registry:lib",
  title: "Tablewright core",
  description: "Framework-free filters, sorting, column types and URL state.",
} as const;

/**
 * React Data Table and Data Grid items. Every source file belongs to exactly one item; the build checks that
 * each item's imports resolve inside itself or the items it depends on.
 */
export const reactItems: ItemDef[] = [
  {
    name: "use-data-table",
    feature: "data-table",
    type: "registry:hook",
    title: "useDataTable",
    description: "TanStack Table v9 with page, sort and filters in the URL through nuqs.",
    shared: ["use-data-table.ts", "use-url-state.ts", "filter-rows.ts", "filter-model.ts", "date-range.ts"],
    perBase: [],
  },
  {
    name: "data-table",
    feature: "data-table",
    type: "registry:component",
    title: "Data Table",
    description:
      "A native <table> with sorting, pagination, row selection, toolbar filters, action bar and loading skeleton.",
    shared: ["sort-state.ts", "selection.ts", "page-sizes.ts", "use-is-mobile.ts", "use-scroll-edges.ts", "use-search-filter.ts"],
    perBase: [
      "data-table.tsx",
      "data-table-column-header.tsx",
      "data-table-pagination.tsx",
      "data-table-select-column.tsx",
      "data-table-view-options.tsx",
      "data-table-toolbar.tsx",
      "data-table-faceted-filter.tsx",
      "data-table-date-filter.tsx",
      "data-table-action-bar.tsx",
      "data-table-skeleton.tsx",
    ],
  },
  {
    name: "data-table-advanced-filter",
    feature: "data-table",
    type: "registry:component",
    title: "Advanced filter",
    description: "A rule builder over the whole filter model: columns, operators, values and and/or.",
    shared: ["use-advanced-filter.ts", "filter-rule-values.ts", "use-debounced-text.ts"],
    perBase: ["data-table-advanced-filter.tsx", "data-table-filter-rule.tsx"],
  },
  {
    name: "use-data-grid",
    feature: "data-grid",
    type: "registry:hook",
    title: "useDataGrid",
    description: "TanStack Table v9 with row and column virtualization, keyboard navigation, selection, editing and clipboard.",
    shared: ["use-data-grid.ts", "edit-value.ts"],
    perBase: [],
  },
  {
    name: "data-grid",
    feature: "data-grid",
    type: "registry:component",
    title: "Data Grid",
    description:
      "A virtualized WAI-ARIA grid with inline cell editors (text, number, select, date, checkbox), copy, paste, clear and a context menu.",
    shared: ["data-grid-view.tsx"],
    perBase: ["data-grid.tsx", "data-grid-cell-editors.tsx", "data-grid-context-menu.tsx"],
  },
];
