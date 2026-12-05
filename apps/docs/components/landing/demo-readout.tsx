"use client";

import { Button } from "@repo/ui-base/components/button";
import { ArrowDown, Check, Copy } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCopy } from "./use-copy";
import { useLiveReading } from "./use-live-reading";

/** Beside the demo: what the table says to assistive tech and to the URL right now, one prompt to try, and a link to the full checks. */
export function DemoReadout() {
  const reading = useLiveReading();
  const pathname = usePathname();
  const search = decodeURIComponent(useSearchParams().toString());
  const { status, copy } = useCopy(() => window.location.href);
  return (
    <div className="mt-3 flex flex-col gap-4 rounded-xl border bg-card p-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 md:max-w-sm">
        <p className="text-sm font-medium">Try it: sort Title, then copy this view&apos;s URL.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Open it in a new tab and the table comes back sorted. The state lives in the URL.
        </p>
      </div>
      <dl className="grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-xs">
        <dt className="text-muted-foreground">aria-sort</dt>
        <dd className="min-w-0 break-words">
          {reading ? (reading.sorted.length ? reading.sorted.join(", ") : "none yet") : "loading…"}
        </dd>
        <dt className="text-muted-foreground">URL</dt>
        <dd className="min-w-0 break-all select-all">
          {pathname}
          {search ? `?${search}` : ""}
        </dd>
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={copy} className="max-sm:min-h-11">
          {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          Copy this view's URL
        </Button>
        <a
          href="#contract"
          className="inline-flex min-h-9 items-center gap-1 px-1 text-sm underline underline-offset-4 max-sm:min-h-11"
        >
          All live checks
          <ArrowDown className="size-3.5" aria-hidden />
        </a>
      </div>
      <p
        role="status"
        className={status === "failed" ? "text-xs text-muted-foreground md:basis-full" : "sr-only"}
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
          className="w-full rounded-md border bg-background px-2 py-1.5 font-mono text-xs md:basis-full"
        />
      )}
    </div>
  );
}
