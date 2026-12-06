"use client";

import { Button } from "@repo/ui-base/components/button";
import { ArrowDown, Check, Copy } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCopy } from "./use-copy";
import { useLiveReading } from "./use-live-reading";

/** Inside the demo frame, under its header: one prompt to try, what the table says to assistive tech and to the URL right now, and a link to the full checks. */
export function DemoReadout() {
  const reading = useLiveReading();
  const pathname = usePathname();
  const search = decodeURIComponent(useSearchParams().toString());
  const { status, copy } = useCopy(() => window.location.href);
  const order = reading?.order ?? [];
  return (
    <div className="border-b px-3 py-2.5 text-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="min-w-0">
          <span className="font-medium">Try it:</span> sort Title, add Status with{" "}
          <span className="sm:hidden">“+”.</span>
          <span className="max-sm:hidden">the “+” button, then copy the URL.</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {/* The name stays put; "Copied" is a brief visible change, announced by the status region below. */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copy}
            aria-label="Copy this view's URL"
            className="max-sm:min-h-11"
          >
            {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
            {status === "copied" ? "Copied" : "Copy this view's URL"}
          </Button>
          <a
            href="#live-checks"
            className="inline-flex min-h-9 items-center gap-1 px-1 underline underline-offset-4 max-sm:min-h-11"
          >
            All live checks
            <ArrowDown className="size-3.5" aria-hidden />
          </a>
        </div>
      </div>
      <dl className="mt-2 grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-xs">
        <dt className="text-muted-foreground">sort order</dt>
        <dd className="min-w-0 break-words">
          {!reading
            ? "loading…"
            : order.length
              ? order.map(({ rank, label, direction, hidden }) => `${rank} ${label} ${direction}${hidden ? " (hidden column)" : ""}`).join(" · ")
              : "none yet"}
        </dd>
        <dt className="text-muted-foreground max-sm:hidden">aria-sort</dt>
        <dd className="min-w-0 break-words max-sm:hidden">
          {!reading
            ? "loading…"
            : reading.sorted.length
              ? `${reading.sorted.join(", ")} (primary only)`
              : reading.primaryHidden
                ? "none visible: the sorted column is hidden, so it can't be verified from visible cells"
                : "none yet"}
        </dd>
        <dt className="text-muted-foreground">URL</dt>
        <dd className="min-w-0 break-all select-all">
          {pathname}
          {search ? `?${search}` : ""}
        </dd>
      </dl>
      <p
        role="status"
        className={status === "failed" ? "mt-2 text-xs text-muted-foreground" : "sr-only"}
      >
        {status === "copied" && "View URL copied"}
        {status === "failed" && "Copying was blocked. Select the address below and copy it yourself."}
      </p>
      {status === "failed" && (
        // The exact address, not the display above: a decoded query would cut a filter such as R&D at "&".
        <input
          readOnly
          aria-label="View URL"
          value={window.location.href}
          onFocus={(event) => event.currentTarget.select()}
          className="mt-2 w-full rounded-md border bg-background px-2 py-1.5 font-mono text-xs"
        />
      )}
    </div>
  );
}
