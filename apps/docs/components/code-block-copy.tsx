"use client";

import { cn } from "@repo/ui-base/lib/utils";
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { Check, Clipboard } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps } from "react";

export const COPY_BLOCKED = "Copying was blocked. Select the text to copy it.";

type CopyState = "idle" | "copied" | "blocked";

/** The text of the block, without the parts marked `nd-copy-ignore` (as Fumadocs' own button does). */
function blockText(button: HTMLElement) {
  const pre = button.closest("figure")?.querySelector("pre");
  if (!pre) return null;
  const clone = pre.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".nd-copy-ignore").forEach((node) => node.replaceWith("\n"));
  return clone.textContent ?? "";
}

/**
 * Fumadocs' code block with a copy button that says when copying fails. Its own button swallows a refused
 * clipboard write; here the failure shows as text under the block and is announced (`role="status"`).
 */
export function CodeBlockWithCopy({
  allowCopy = true,
  children,
  ...props
}: ComponentProps<typeof CodeBlock>) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (button: HTMLElement) => {
    window.clearTimeout(timer.current);
    let next: CopyState = "copied";
    try {
      const text = blockText(button);
      if (text === null) return;
      await navigator.clipboard.writeText(text);
    } catch {
      next = "blocked";
    }
    setState(next);
    timer.current = window.setTimeout(() => setState("idle"), next === "copied" ? 1500 : 8000);
  };

  const enabled = allowCopy === true || allowCopy === "true";
  return (
    <>
      <CodeBlock
        {...props}
        allowCopy={false}
        Actions={({ className }) => (
          <div className={cn("empty:hidden", className)}>
            {enabled && (
              <button
                type="button"
                data-checked={state === "copied" || undefined}
                className={cn(
                  buttonVariants({
                    className: "hover:text-fd-accent-foreground data-checked:text-fd-accent-foreground",
                    size: "icon-xs",
                  }),
                )}
                onClick={(event) => void copy(event.currentTarget)}
              >
                {state === "copied" ? <Check aria-hidden /> : <Clipboard aria-hidden />}
                <span className="sr-only">{state === "copied" ? "Copied text" : "Copy text"}</span>
              </button>
            )}
          </div>
        )}
      >
        <Pre>{children}</Pre>
      </CodeBlock>
      {/* In the DOM from the first render (a region added with its text is not announced). Visible only on failure. */}
      <p role="status" className={state === "blocked" ? "not-prose px-4 py-2 text-sm text-fd-foreground" : "sr-only"}>
        {state === "blocked" ? COPY_BLOCKED : state === "copied" ? "Copied" : null}
      </p>
    </>
  );
}
