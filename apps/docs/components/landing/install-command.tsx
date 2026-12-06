"use client";

import { useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { BASES, baseParser, installCommand, type BaseId } from "@/components/demo/demo-base";
import { CopyCommand } from "./copy-command";

/**
 * The shadcn install command for the base picked on the demo (`?base=`). The demo's switch is the page's one base
 * control: this follows it and says which base it is showing. `footer` sits under the command.
 */
export function InstallCommand({ footer }: { footer?: ReactNode }) {
  const [base] = useQueryState("base", baseParser);
  return <InstallCommandView base={base} footer={footer} />;
}

/** The same block for a given base. Also the Suspense fallback (default base), so the page does not move when the URL is read. */
export function InstallCommandView({ base, footer }: { base: BaseId; footer?: ReactNode }) {
  const label = BASES.find((b) => b.id === base)?.label;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center text-sm text-muted-foreground">
        Command for <strong className="font-semibold text-foreground">{label}</strong>. Pick yours with the Base switch on the demo.
      </p>
      <CopyCommand command={installCommand(base)} />
      {footer && <div className="flex flex-col items-center gap-1 text-center">{footer}</div>}
    </div>
  );
}
