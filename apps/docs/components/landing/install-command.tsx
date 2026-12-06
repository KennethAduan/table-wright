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
      <p className="text-sm">
        Command for <strong className="font-semibold">{label}</strong>. Pick yours with the Base switch on the demo.
      </p>
      <CopyCommand command={installCommand(base)} primary />
      {footer}
    </div>
  );
}
