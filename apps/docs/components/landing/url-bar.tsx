"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Copy, Link2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCopy } from "./use-copy";

/** One `key=value` of the query, shown decoded. The sort token is the end of the beam. */
export function urlTokens(params: URLSearchParams) {
  return [...params.entries()].map(([key, value]) => ({ key, text: `${key}=${value}` }));
}

/**
 * The address of this view, live. A fixed-height single line (a long filter scrolls inside it instead of
 * pushing the page around). When the URL really changes, a one-shot ring travels round its edge.
 */
export function UrlBar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const tokens = urlTokens(params);
  const { status, copy } = useCopy(() => window.location.href);

  // `pulse` counts real changes after the first render; it re-keys the ring so the animation runs again.
  const search = params.toString();
  const last = useRef(search);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (last.current === search) return;
    last.current = search;
    setPulse((n) => n + 1);
  }, [search]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative flex items-center gap-2 rounded-lg border bg-background py-1 pr-1 pl-3 text-foreground">
        {pulse > 0 && (
          <span key={pulse} aria-hidden className="tw-ring pointer-events-none absolute -inset-px overflow-hidden rounded-lg">
            <span />
          </span>
        )}
        <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Address of this view:</span>
        {/* A tab stop, so a keyboard user can scroll a long address. */}
        <div
          tabIndex={0}
          className="min-w-0 flex-1 overflow-x-auto rounded-sm py-2 font-mono text-sm whitespace-nowrap outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-foreground [&::-webkit-scrollbar]:hidden"
        >
          <span>{pathname}</span>
          {tokens.length === 0 ? (
            <span className="text-muted-foreground"> (no state yet: sort a column or press a preset)</span>
          ) : (
            <>
              <span className="text-muted-foreground">?</span>
              {tokens.map(({ key, text }, i) => (
                <span key={key}>
                  {i > 0 && <span className="text-muted-foreground">&amp;</span>}
                  <span
                    data-url-token={key}
                    className={key === "sort" ? "rounded-sm bg-brand/20 px-1 font-medium text-foreground" : undefined}
                  >
                    {text}
                  </span>
                </span>
              ))}
            </>
          )}
        </div>
        {/* The name stays put; "Copied" is a brief visible change, announced by the status region below. */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={copy}
          aria-label="Copy this view's URL"
          className="shrink-0 text-sm max-sm:min-h-11 max-sm:min-w-11"
        >
          {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span className="max-sm:sr-only">{status === "copied" ? "Copied" : "Copy URL"}</span>
        </Button>
      </div>
      <p role="status" className={status === "failed" ? "text-sm text-muted-foreground" : "sr-only"}>
        {status === "copied" && "View URL copied"}
        {status === "failed" && "Copying was blocked. Select the address above and copy it yourself."}
      </p>
      {status === "failed" && (
        // The exact address, not the display above: a decoded query would cut a filter such as R&D at "&".
        <input
          readOnly
          aria-label="View URL"
          value={window.location.href}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-md border bg-background px-2 py-1.5 font-mono text-sm"
        />
      )}
    </div>
  );
}
