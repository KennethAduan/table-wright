"use client";

import { Check, Minus, X } from "lucide-react";
import { Suspense } from "react";
import { useLiveReading } from "./use-live-reading";

/** `ok: null` means nothing to judge yet, or nothing to judge at all: `pending` names which. */
function Row({
  ok,
  pending = "Not yet",
  children,
}: {
  ok: boolean | null;
  pending?: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5">
      {ok === null ? (
        <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label={pending} />
      ) : ok ? (
        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Pass" />
      ) : (
        <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Fail" />
      )}
      <span>{children}</span>
    </li>
  );
}

function Waiting() {
  return (
    <p className="text-sm text-muted-foreground" role="status">
      Waiting for the selected table to load…
    </p>
  );
}

/** Its own component: the hook reads the URL, so it needs a Suspense boundary. */
function Readings() {
  const reading = useLiveReading();
  if (!reading) return <Waiting />;
  const hiddenFirst = reading.order[0]?.hidden ? reading.order[0] : null;
  return (
    <ul className="grid gap-x-6 gap-y-2.5 text-sm md:grid-cols-2" aria-live="polite">
      <Row ok={reading.tag === "table" && !reading.grid}>
        Markup is a native <code className="font-mono">&lt;{reading.tag}&gt;</code>, not{" "}
        <code className="font-mono">role=&quot;grid&quot;</code>
      </Row>
      <Row ok={reading.headers > 0 && reading.scoped === reading.headers}>
        <code className="font-mono">scope=&quot;col&quot;</code> on {reading.scoped} of{" "}
        {reading.headers} column headers
      </Row>
      {/* An empty table (a search with no match) has no checkboxes to judge: that is not a failure. */}
      <Row ok={reading.rows === 0 ? null : reading.named === reading.rows} pending="Nothing to check">
        {reading.rows === 0
          ? "No rows to check. Clear the filters to bring the rows back."
          : `${reading.named} of ${reading.rows} rows have one checkbox named like “Select row 1”`}
      </Row>
      <Row
        ok={reading.order.length === 0 ? null : reading.rowsMatch}
        pending={reading.order.length === 0 ? "Not yet" : reading.primaryHidden ? "Not checked" : "Too few rows to compare"}
      >
        {reading.primaryHidden ? (
          hiddenFirst
            ? `Sorted by ${hiddenFirst.label} ${hiddenFirst.direction} (from the URL), but that column is hidden, so its order can't be verified from visible cells`
            : "Primary sort column is hidden; its order can't be verified from visible cells"
        ) : reading.order.length === 0 ? (
          <>
            <code className="font-mono">aria-sort</code>: no column sorted yet, so none set
          </>
        ) : (
          <>
            <code className="font-mono">aria-sort</code> on {reading.sorted.join(", ")}
            {reading.rowsMatch === null
              ? ": too few rows to compare their order"
              : reading.rowsMatch
                ? ", and the rows are in that order"
                : ", but the rows are not in that order"}
          </>
        )}
      </Row>
    </ul>
  );
}

/** The demo's footer: what the table above says about itself, read from its own DOM right now. */
export function LiveChecks() {
  return (
    <div id="live-checks" className="scroll-mt-20 border-t bg-muted/40 p-3 sm:p-4">
      <h2 className="font-semibold">Check it yourself</h2>
      <p className="mt-1 mb-3 text-sm text-muted-foreground">
        These read the table above, live. Sort, filter or switch base and watch them change.
      </p>
      <Suspense fallback={<Waiting />}>
        <Readings />
      </Suspense>
    </div>
  );
}
