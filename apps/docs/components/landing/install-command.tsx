"use client";

import { useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { BaseSwitch } from "@/components/demo/base-switch";
import { baseParser, installCommand } from "@/components/demo/demo-base";
import { CopyCommand } from "./copy-command";

/**
 * The shadcn install command for the base picked with the switch beside it (`?base=`). The switch is the
 * page's one base control: the demo and the guide link follow it. `footer` sits under the command.
 */
export function InstallCommand({ footer }: { footer?: ReactNode }) {
  const [base] = useQueryState("base", baseParser);
  return (
    <div className="flex flex-col gap-2">
      <BaseSwitch label="Match your project's shadcn base" />
      <CopyCommand command={installCommand(base)} />
      {footer}
    </div>
  );
}
