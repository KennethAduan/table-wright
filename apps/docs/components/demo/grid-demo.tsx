"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { useQueryState } from "nuqs";
import { Suspense, lazy } from "react";
import { BaseSwitch } from "./base-switch";
import { GRID_FRAME, baseParser } from "./demo-base";

// One chunk per base: a visitor downloads only the primitives they look at.
const GRIDS = {
  base: lazy(() => import("./grid-base")),
  radix: lazy(() => import("./grid-radix")),
  aria: lazy(() => import("./grid-aria")),
};

/** The real Data Grid, 10,000 rows in local state. Its base comes from `?base=`. */
export function GridDemo({ className }: { className?: string }) {
  const [base] = useQueryState("base", baseParser);
  const Grid = GRIDS[base];
  return (
    <div data-tw-grid-demo data-tw-base={base} className={cn("flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground", GRID_FRAME, className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-muted/40 px-3 py-2">
        <p className="truncate font-mono text-sm text-muted-foreground">
          data-grid/<span className="text-foreground">{base}</span>/data-grid.tsx
        </p>
        <BaseSwitch />
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
        <Suspense fallback={<Skeleton role="status" aria-label="Loading grid" className="w-full flex-1" />}>
          <div data-tw-panel={base} className="flex min-h-0 flex-1 flex-col">
            <Grid />
          </div>
        </Suspense>
      </div>
    </div>
  );
}
