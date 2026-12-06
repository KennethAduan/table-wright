"use client";

import { parse, type SortItem } from "@tablewright/core";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** One sorted column, as the header says it: primary from `aria-sort`, the rest from the hidden "(sort priority 2, ...)" text. */
export interface SortEntry {
  /** Position in the sort order, from the header's own text, so it stays right when the primary column is hidden. */
  rank: number;
  label: string;
  direction: "ascending" | "descending";
  /** The URL says it is sorted but its column is hidden (View): the label is the column id, and the cells can't verify it. */
  hidden?: boolean;
}

export interface Reading {
  tag: string;
  scoped: number;
  headers: number;
  /** Data rows on the page, counted from `<tbody>` rows themselves (the empty-state row does not count). 0 means no match. */
  rows: number;
  /** Data rows that have exactly one checkbox named like "Select row 3". */
  named: number;
  grid: boolean;
  /** Headers that carry `aria-sort`: the primary sort only. */
  sorted: string[];
  /** The sort order, primary first: the visible headers, plus any URL sort whose column is hidden. */
  order: SortEntry[];
  /** The table is sorted (the URL says so, or a secondary sort shows) but no header has `aria-sort`: the primary sorted column is hidden (View), so its cells can't be read. */
  primaryHidden: boolean;
  /** Whether the rows really are in the primary header's `aria-sort` order. `null`: no sort, or too few rows to compare. */
  rowsMatch: boolean | null;
}

/** The selected base's visible panel and its table-like element, or null while that base is still loading. */
function activeTable(): { panel: Element; table: Element } | null {
  for (const demo of document.querySelectorAll("[data-tw-demo]")) {
    const base = demo.getAttribute("data-tw-base");
    // React keeps the previous base's tree in the DOM, hidden, while the next one loads: skip anything not rendered.
    const panel = demo.querySelector(`[data-tw-panel="${base}"]`);
    if (!panel || panel.getClientRects().length === 0) continue;
    // A grid counts as loaded too, so a base that renders the wrong markup is reported as a failure, not as pending.
    const table = panel.querySelector("table, [role=grid]");
    if (table) return { panel, table };
  }
  return null;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** The sort button's own text: its label, without the visible rank number or any icon. */
const headerLabel = (th: Element) =>
  [...(th.querySelector("button")?.childNodes ?? [])]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join("")
    .trim() || (th.textContent ?? "").trim();

/** Reads the hero table's DOM, so the claims on this page can be checked against the real thing. `urlSort` is the URL's own sort: the DOM only says what is visible. */
function read(urlSort: SortItem[]): Reading | null {
  const active = activeTable();
  if (!active) return null;
  const { panel, table } = active;
  const headers = [...table.querySelectorAll("thead th")];
  // The empty state is one cell spanning the table: it is not a data row.
  const rows = [...table.querySelectorAll("tbody tr")].filter(
    (tr) => !(tr.children.length === 1 && tr.children[0]?.hasAttribute("colspan")),
  );
  const named = rows.filter((tr) => {
    const boxes = tr.querySelectorAll("[role=checkbox]:not([aria-hidden]), input[type=checkbox]:not([aria-hidden])");
    return boxes.length === 1 && /^Select row \d+$/.test(boxes[0]!.getAttribute("aria-label") ?? "");
  }).length;

  const primary = headers.find((th) => th.hasAttribute("aria-sort"));
  const order: SortEntry[] = [];
  if (primary) order.push({ rank: 1, label: headerLabel(primary), direction: primary.getAttribute("aria-sort") as SortEntry["direction"] });
  const others = headers.flatMap((th) => {
    const match = /\(sort priority (\d+), (ascending|descending)\)/.exec(th.textContent ?? "");
    return match ? [{ rank: Number(match[1]), label: headerLabel(th), direction: match[2] as SortEntry["direction"] }] : [];
  });
  order.push(...others.sort((a, b) => a.rank - b.rank));
  // A sorted column that is hidden has no header to read: the URL still knows it.
  urlSort.forEach(({ id, desc }, i) => {
    if (!order.some((entry) => entry.rank === i + 1)) {
      order.push({ rank: i + 1, label: id, direction: desc ? "descending" : "ascending", hidden: true });
    }
  });
  order.sort((a, b) => a.rank - b.rank);

  let rowsMatch: boolean | null = null;
  if (primary && rows.length > 1) {
    // The rows are the ground truth: read the primary column's cells top to bottom and compare neighbours.
    const column = headers.indexOf(primary);
    const sign = primary.getAttribute("aria-sort") === "descending" ? -1 : 1;
    const cells = rows.map((tr) => tr.children[column]?.textContent?.trim() ?? "");
    rowsMatch = cells.every((cell, i) => i === 0 || sign * collator.compare(cells[i - 1]!, cell) <= 0);
  }

  return {
    tag: table.tagName.toLowerCase(),
    headers: headers.length,
    scoped: headers.filter((th) => th.getAttribute("scope") === "col").length,
    rows: rows.length,
    named,
    grid: !!panel.querySelector("[role=grid]"),
    sorted: headers
      .filter((th) => th.hasAttribute("aria-sort"))
      .map((th) => `${headerLabel(th)}: ${th.getAttribute("aria-sort")}`),
    order,
    primaryHidden: !primary && (urlSort.length > 0 || others.length > 0),
    rowsMatch,
  };
}

/** The live reading of the hero table, or null until it has loaded. It changes as the visitor sorts, filters or switches base. */
export function useLiveReading() {
  const [reading, setReading] = useState<Reading | null>(null);
  // The sort as the URL has it, so a hidden sorted column is still reported. The caller needs a Suspense boundary.
  const sort = useSearchParams().get("sort") ?? "";
  useEffect(() => {
    const update = () => {
      let next: Reading | null = null;
      try {
        next = read(parse({ sort }).sort);
      } catch {
        // The DOM can change mid-read when bases switch quickly: show pending and read again on the next mutation.
      }
      setReading((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    update();
    // The demo mounts lazily and changes on every sort, so keep watching.
    const observer = new MutationObserver(update);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-sort", "aria-label", "scope", "style", "hidden", "data-tw-base"] });
    return () => observer.disconnect();
  }, [sort]);
  return reading;
}
