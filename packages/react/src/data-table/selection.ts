import type { RowData } from "@tanstack/react-table";
import { useLayoutEffect, type RefObject } from "react";
import type { DataTableInstance } from "./use-data-table";

/**
 * The selected rows on the current page. The header checkbox, the pagination summary and the action bar all count this,
 * so bulk actions must act on it too (`table.getSelectedRowModel()` also holds rows on other pages and rows a filter hides).
 */
export function selectedPageRows<TData extends RowData>(table: DataTableInstance<TData>) {
  return table.getRowModel().rows.filter((row) => row.getIsSelected());
}

/** "3 rows selected", or "3 rows selected on this page" when there is more than one page. */
export function selectionText<TData extends RowData>(table: DataTableInstance<TData>, count: number) {
  return `${count} ${count === 1 ? "row" : "rows"} selected${table.getPageCount() > 1 ? " on this page" : ""}`;
}

/** Accessible name of the header checkbox. It selects the rows on the current page only, and the name says so. */
export const SELECT_ALL_LABEL = "Select all rows on this page";

function focusSelectAll(from: Element | null) {
  from?.closest("[data-slot=data-table]")?.querySelector<HTMLElement>(`[aria-label="${SELECT_ALL_LABEL}"]`)?.focus();
}

/** Deselects the current page, and moves focus to the header checkbox because the button that was focused is about to unmount. */
export function clearPageSelection<TData extends RowData>(table: DataTableInstance<TData>, from: Element | null) {
  table.toggleAllPageRowsSelected(false);
  focusSelectAll(from);
}

/**
 * When the bar unmounts while focus is inside it (an action removed the selected rows, for example "Mark done" under a
 * filter that hides done tasks), move focus to the header checkbox instead of letting it fall to `<body>`.
 * The layout-effect cleanup of a removed component runs before React detaches its DOM, so the focus check still works.
 */
export function useFocusSelectAllOnUnmount(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const bar = ref.current;
    return () => {
      if (bar?.contains(document.activeElement)) focusSelectAll(bar);
    };
  }, [ref]);
}
