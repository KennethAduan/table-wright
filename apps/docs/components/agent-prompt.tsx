"use client";

import { Button } from "@repo/ui-base/components/button";
import { Check, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COPY_BLOCKED } from "@/components/code-block-copy";
import { siteUrl } from "@/lib/shared";

/** What a developer hands to their AI coding agent. The steps it points at are in `/llms.txt`. */
export function agentPrompt(kind: "table" | "grid") {
  const install = "find the project's shadcn base with `npx shadcn@latest info --json`, run the one install command for that base";
  return kind === "grid"
    ? `Add Tablewright's data grid to this project. Read ${siteUrl}/llms.txt and follow its Data Grid steps: ${install} (the one with data-grid.json). The grid needs no nuqs adapter.`
    : `Add Tablewright's data table to this project. Read ${siteUrl}/llms.txt and follow its install steps: ${install}, then add the nuqs adapter.`;
}

/** A lead-in, a button that copies the prompt, with the prompt shown under it so the reader sees what they paste. */
export function AgentPrompt({ kind = "table" }: { kind?: "table" | "grid" }) {
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    window.clearTimeout(timer.current);
    let next: typeof state = "copied";
    try {
      await navigator.clipboard.writeText(agentPrompt(kind));
    } catch {
      next = "blocked";
    }
    setState(next);
    timer.current = window.setTimeout(() => setState("idle"), next === "copied" ? 1500 : 8000);
  };

  return (
    <div className="not-prose my-4 flex flex-col items-start gap-2">
      <p className="text-fd-foreground">Using an AI coding agent? Copy a prompt that has it do this for you.</p>
      <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
        {state === "copied" ? <Check aria-hidden /> : <Sparkles aria-hidden />}
        {state === "copied" ? "Copied prompt" : "Copy prompt for your agent"}
      </Button>
      <p className="text-sm text-fd-muted-foreground">{agentPrompt(kind)}</p>
      {/* In the DOM from the first render so a failure is announced. */}
      <p role="status" className={state === "blocked" ? "text-sm text-fd-foreground" : "sr-only"}>
        {state === "blocked" ? COPY_BLOCKED : state === "copied" ? "Copied" : null}
      </p>
    </div>
  );
}
