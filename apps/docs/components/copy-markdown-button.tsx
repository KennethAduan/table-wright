"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Copies a page's Markdown. Fumadocs' own button leaves a refused clipboard write or a failed fetch
 * unhandled; here both are announced in the status region, and the failure keeps a link to the page until
 * the next attempt. The button stays enabled while it works (`aria-busy`), so focus is never lost.
 */
export function CopyMarkdownButton({ markdownUrl }: { markdownUrl: string }) {
  const [state, setState] = useState<"idle" | "loading" | "copied" | "blocked">("idle");
  const busy = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (busy.current) return;
    window.clearTimeout(timer.current);
    // Without the async clipboard API there is nothing to wait for, so do not fetch.
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") return setState("blocked");
    busy.current = true;
    setState("loading");
    let next: typeof state = "copied";
    try {
      // The text is a promise so Safari keeps the click's permission while it loads.
      const text = fetch(markdownUrl).then(async (res) => {
        if (!res.ok) throw new Error(`Failed to fetch ${markdownUrl}: ${res.status}`);
        return res.text();
      });
      // A refused write never awaits `text`; this keeps its failure from being unhandled.
      text.catch(() => undefined);
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    } catch {
      next = "blocked";
    }
    busy.current = false;
    setState(next);
    if (next === "copied") timer.current = window.setTimeout(() => setState("idle"), 1500);
  };

  return (
    <>
      <Button type="button" variant="secondary" size="sm" aria-busy={state === "loading"} onClick={() => void copy()}>
        {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        Copy Markdown
      </Button>
      {/* In the DOM from the first render so a change is announced. */}
      <p role="status" className={state === "blocked" ? "text-sm text-fd-foreground" : "sr-only"}>
        {state === "copied" ? "Copied Markdown" : null}
        {state === "blocked" ? (
          <>
            Copying failed.{" "}
            <a href={markdownUrl} className="underline underline-offset-4">
              Open the Markdown page
            </a>{" "}
            and copy it there.
          </>
        ) : null}
      </p>
    </>
  );
}
