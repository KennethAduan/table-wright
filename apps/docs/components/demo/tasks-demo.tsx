"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { useQueryState } from "nuqs";
import { Suspense, lazy, type ReactNode } from "react";
import { BaseSwitch } from "./base-switch";
import { baseParser } from "./demo-base";

// One chunk per base: a visitor downloads only the primitives they look at.
const TABLES = {
  base: lazy(() => import("./base-table")),
  radix: lazy(() => import("./radix-table")),
  aria: lazy(() => import("./aria-table")),
};

function TableFallback() {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="Loading table">
      <Skeleton className="h-8 w-28 self-end" />
      <Skeleton className="h-[26rem] w-full" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

/**
 * The real Data Table in client mode. Its base comes from `?base=`; `switcher` adds the control that sets it.
 * A page with its own switch next to the install command passes `switcher={false}`: one control, not two.
 */
export function TasksDemo({
  className,
  intro,
  switcher = true,
}: {
  className?: string;
  intro?: ReactNode;
  switcher?: boolean;
}) {
  const [base] = useQueryState("base", baseParser);
  const Table = TABLES[base];
  return (
    <div
      data-tw-demo
      data-tw-base={base}
      className={cn("overflow-hidden rounded-xl border bg-card text-card-foreground", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-muted/40 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs text-muted-foreground">
            data-table/<span className="text-foreground">{base}</span>/data-table.tsx
          </p>
          {/* Row selection and hidden columns live in the table component, which is replaced; the URL keeps the rest. */}
          <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
            {switcher ? "Switching base" : "Changing the base above"} resets row selection and column visibility. Sort,
            filters and page stay in the URL.
          </p>
        </div>
        {switcher && <BaseSwitch />}
      </div>
      {intro}
      <div className="p-3 sm:p-4">
        <Suspense fallback={<TableFallback />}>
          {/* Only committed once this base's table has loaded, so a reader can tell which base is on screen. */}
          <div data-tw-panel={base}>
            <Table />
          </div>
        </Suspense>
      </div>
    </div>
  );
}
