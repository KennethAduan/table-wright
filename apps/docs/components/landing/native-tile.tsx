"use client";

import { Badge } from "@repo/ui-base/components/badge";
import { Check, ExternalLink, X } from "lucide-react";
import { githubUrl } from "@/lib/shared";
import { useLiveReading } from "./use-live-reading";

const blob = (path: string) => `${githubUrl}/blob/main/${path}`;

const TESTS = [
  { label: "native table test", claim: "The table is a native <table> with scope and aria-sort, never role=\"grid\".", href: blob("tests/e2e/native-table.spec.ts") },
  { label: "axe test", claim: "axe-core finds no violations on any playground route, in all three bases.", href: blob("tests/e2e/axe.spec.ts") },
];

function Line({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      {ok === null ? (
        <span className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden>
          …
        </span>
      ) : ok ? (
        <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Pass" />
      ) : (
        <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Fail" />
      )}
      <span>{children}</span>
    </li>
  );
}

/** What the demo's own markup says right now, and the tests that back it in CI. */
export function NativeTile() {
  return <NativeTileView reading={useLiveReading()} />;
}

/** The tile for a reading; `null` is "waiting", also the Suspense fallback, so the tile keeps its height. */
export function NativeTileView({ reading }: { reading: ReturnType<typeof useLiveReading> }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-bold tracking-tight text-balance">It is a real table.</h3>
        <Badge className="h-6 px-2 text-sm">CI</Badge>
      </div>
      <p className="mt-2 text-base text-pretty text-muted-foreground">
        No div grid and no overlay: the markup carries the accessibility.
      </p>
      <ul className="mt-4 flex flex-col gap-2 text-sm" aria-live="polite">
        {reading ? (
          <>
            <Line ok={reading.tag === "table" && !reading.grid}>
              The demo is a <code className="font-mono">&lt;{reading.tag}&gt;</code>
            </Line>
            <Line ok={reading.headers > 0 && reading.scoped === reading.headers}>
              <code className="font-mono">scope=&quot;col&quot;</code> on {reading.scoped} of {reading.headers} headers
            </Line>
          </>
        ) : (
          <Line ok={null}>Waiting for the table to load</Line>
        )}
      </ul>
      <pre className="mt-4 rounded-lg bg-muted/60 p-3 font-mono text-sm break-words whitespace-pre-wrap">
        <code>{`<th scope="col" aria-sort="ascending">`}</code>
      </pre>
      <ul className="mt-4 flex flex-col gap-2 text-sm">
        {TESTS.map(({ label, claim, href }) => (
          <li key={href} className="text-pretty">
            <a href={href} className="inline-flex min-h-11 items-center gap-1 font-medium underline underline-offset-4 hover:no-underline sm:min-h-8">
              {label}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
            <span className="text-muted-foreground"> {claim}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
