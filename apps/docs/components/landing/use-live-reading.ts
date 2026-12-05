"use client";

import { useEffect, useState } from "react";

export interface Reading {
  tag: string;
  scoped: number;
  headers: number;
  /** Data rows with a row checkbox. 0 means an empty table (for example a search with no match). */
  rows: number;
  grid: boolean;
  sorted: string[];
  labelled: boolean;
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

/** Reads the hero table's DOM, so the claims on this page can be checked against the real thing. */
function read(): Reading | null {
  const active = activeTable();
  if (!active) return null;
  const { panel, table } = active;
  const headers = [...table.querySelectorAll("thead th")];
  const boxes = [...table.querySelectorAll("tbody [role=checkbox]:not([aria-hidden]), tbody input[type=checkbox]:not([aria-hidden])")];
  return {
    tag: table.tagName.toLowerCase(),
    headers: headers.length,
    scoped: headers.filter((th) => th.getAttribute("scope") === "col").length,
    rows: boxes.length,
    grid: !!panel.querySelector("[role=grid]"),
    sorted: headers
      .filter((th) => th.hasAttribute("aria-sort"))
      .map((th) => `${th.textContent?.trim()}: ${th.getAttribute("aria-sort")}`),
    labelled:
      boxes.length > 0 &&
      boxes.every(
        (box) => /^Select row \d+$/.test(box.getAttribute("aria-label") ?? ""),
      ),
  };
}

/** The live reading of the hero table, or null until it has loaded. It changes as the visitor sorts, filters or switches base. */
export function useLiveReading() {
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    const update = () => {
      let next: Reading | null = null;
      try {
        next = read();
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
  }, []);
  return reading;
}
