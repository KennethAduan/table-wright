"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Copy } from "lucide-react";
import { useScrollEdges } from "@/components/tablewright/data-table/use-scroll-edges";
import { useCopy } from "./use-copy";

/**
 * A command line with a copy button. Only use it for commands that work today.
 * A long command scrolls sideways inside its box and never breaks mid-word or mid-URL; the button stays pinned.
 * `primary` fills the button: the page's one dominant action.
 */
export function CopyCommand({ command, primary = false }: { command: string; primary?: boolean }) {
  const { status, copy } = useCopy(() => command);
  const { ref, end } = useScrollEdges<HTMLElement>();
  return (
    <div className="min-w-0 rounded-lg bg-card text-card-foreground">
      <div className="flex items-center gap-1 py-1 pr-1 pl-3">
        <span aria-hidden className="font-mono text-sm text-muted-foreground select-none">
          $
        </span>
        <div className="relative min-w-0 flex-1">
          {/* A tab stop, so a keyboard user can scroll to the end of the command. */}
          <code
            ref={ref}
            tabIndex={0}
            className="block overflow-x-auto rounded-sm py-2.5 font-mono text-sm whitespace-nowrap outline-none select-all [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-foreground [&::-webkit-scrollbar]:hidden"
          >
            {command}
          </code>
          <span
            aria-hidden
            className={`pointer-events-none absolute inset-y-0 end-0 w-8 bg-linear-to-l from-card to-transparent transition-opacity ${end ? "opacity-100" : "opacity-0"}`}
          />
        </div>
        {/* The name stays "Copy command" (visible text "Copied" is brief); the live region below announces the result. */}
        <Button
          type="button"
          variant={primary ? "default" : "ghost"}
          size="sm"
          className="tw-press min-w-[5.5rem] shrink-0 max-sm:min-h-11"
          onClick={copy}
          aria-label="Copy command"
        >
          {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          {status === "copied" ? "Copied" : "Copy"}
        </Button>
      </div>
      <p
        role="status"
        className={status === "failed" ? "px-3 pb-2 text-xs text-muted-foreground" : "sr-only"}
      >
        {status === "copied" && "Command copied"}
        {status === "failed" && "Copying was blocked. Select the command above and copy it yourself."}
      </p>
    </div>
  );
}
