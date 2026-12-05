"use client";

import { useQueryState } from "nuqs";
import Link from "next/link";
import { BASES, baseParser, installCommand } from "@/components/demo/demo-base";
import { CopyCommand } from "./copy-command";

/** The shadcn install command for the base picked in the demo (`?base=`), with a note on how to pick another. */
export function InstallCommand() {
  const [base] = useQueryState("base", baseParser);
  const label = BASES.find((b) => b.id === base)!.label;
  return (
    <div className="flex flex-col gap-2">
      <CopyCommand command={installCommand(base)} />
      <p className="text-xs text-muted-foreground">
        {label} version. Switch it in the demo, or{" "}
        <Link href="/docs/installation" className="underline underline-offset-4 hover:text-foreground">
          see all bases
        </Link>
        .
      </p>
    </div>
  );
}
