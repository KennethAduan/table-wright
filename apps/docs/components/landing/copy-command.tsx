"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** A command line with a copy button. Only use it for commands that work today. */
export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the command stays selectable in the text.
    }
  }
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-card py-1 pr-1 pl-3">
      <span aria-hidden className="font-mono text-sm text-muted-foreground select-none">
        $
      </span>
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{command}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 shrink-0"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy command"}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Command copied" : ""}
      </span>
    </div>
  );
}
