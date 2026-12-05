"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Copy } from "lucide-react";
import { useCopy } from "./use-copy";

/** A command line with a copy button. Only use it for commands that work today. */
export function CopyCommand({ command }: { command: string }) {
  const { status, copy } = useCopy(() => command);
  return (
    <div className="min-w-0 rounded-lg border bg-card">
      <div className="flex items-start gap-2 py-1 pr-1 pl-3">
        <span aria-hidden className="mt-2 font-mono text-sm text-muted-foreground select-none">
          $
        </span>
        {/* Wraps instead of clipping: a long command stays readable, and the button stays in place. */}
        <code className="min-w-0 flex-1 py-2 font-mono text-sm break-all select-all">{command}</code>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 shrink-0 max-sm:size-11"
          onClick={copy}
          aria-label="Copy command"
        >
          {status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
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
