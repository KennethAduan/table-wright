"use client";

import { Check, Minus, X } from "lucide-react";
import { useEffect, useState } from "react";

interface Reading {
  tag: string;
  scoped: number;
  headers: number;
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

/** `ok: null` means nothing to judge yet. */
function Row({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      {ok === null ? (
        <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not yet" />
      ) : ok ? (
        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Pass" />
      ) : (
        <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Fail" />
      )}
      <span>{children}</span>
    </li>
  );
}

export function LiveChecks() {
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

  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="font-semibold">Check it yourself</h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        This reads the live table at the top of the page. Sort a column there and watch it change.
      </p>
      {reading ? (
        <ul className="flex flex-col gap-2.5 text-sm" aria-live="polite">
          <Row ok={reading.tag === "table" && !reading.grid}>
            Markup is a native <code className="font-mono">&lt;{reading.tag}&gt;</code>, not{" "}
            <code className="font-mono">role=&quot;grid&quot;</code>
          </Row>
          <Row ok={reading.headers > 0 && reading.scoped === reading.headers}>
            <code className="font-mono">scope=&quot;col&quot;</code> on {reading.scoped} of{" "}
            {reading.headers} column headers
          </Row>
          <Row ok={reading.labelled}>Every row checkbox has a name such as “Select row 1”</Row>
          <Row ok={reading.sorted.length ? true : null}>
            <code className="font-mono">aria-sort</code>:{" "}
            {reading.sorted.length ? reading.sorted.join(", ") : "no column sorted yet, so none set"}
          </Row>
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground" role="status">
          Waiting for the selected table to load…
        </p>
      )}
    </div>
  );
}
