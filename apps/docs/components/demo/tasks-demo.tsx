"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { useQueryState } from "nuqs";
import { Suspense, lazy, type ReactNode } from "react";
import { DataTableSkeleton } from "@/components/tablewright/data-table/base/data-table-skeleton";
import { BaseSwitch } from "./base-switch";
import { baseParser } from "./demo-base";

// One chunk per base: a visitor downloads only the primitives they look at.
const TABLES = {
  base: lazy(() => import("./base-table")),
  radix: lazy(() => import("./radix-table")),
  aria: lazy(() => import("./aria-table")),
};

/**
 * What the table looks like before its chunk loads: a toolbar, the table's own skeleton (same row height) and a
 * pager, at the heights the loaded table has, so nothing below moves when it arrives. Phones stack the toolbar and
 * pager into more rows; the toolbar is one row once the panel is wide.
 */
export function PanelSkeleton() {
  return (
    <div className="@container" role="status" aria-label="Loading table">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-24 sm:h-[68px] @min-[800px]:h-8" />
          <Skeleton className="h-4 sm:hidden" />
          <DataTableSkeleton columnCount={5} />
        </div>
        <Skeleton className="h-[140px] sm:h-8" />
      </div>
    </div>
  );
}

/** The table for the base in `?base=`, without any frame. Only committed once that base's table has loaded, so a reader can tell which base is on screen. */
export function TasksPanel() {
  const [base] = useQueryState("base", baseParser);
  const Table = TABLES[base];
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <div data-tw-panel={base}>
        <Table />
      </div>
    </Suspense>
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
        <TasksPanel />
      </div>
    </div>
  );
}
