"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { Suspense, lazy, useId, useState } from "react";

// One chunk per base: a visitor downloads only the primitives they look at.
const TABLES = {
  base: lazy(() => import("./base-table")),
  radix: lazy(() => import("./radix-table")),
  aria: lazy(() => import("./aria-table")),
};

const BASES = [
  { id: "base", label: "Base UI" },
  { id: "radix", label: "Radix" },
  { id: "aria", label: "React Aria" },
] as const;

type BaseId = keyof typeof TABLES;

function TableFallback() {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="Loading table">
      <Skeleton className="h-8 w-28 self-end" />
      <Skeleton className="h-[26rem] w-full" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

/** The real Data Table in client mode, with a switch that swaps the per-base components. */
export function TasksDemo({ className }: { className?: string }) {
  const [base, setBase] = useState<BaseId>("base");
  const name = useId();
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
          <p className="mt-0.5 text-xs text-muted-foreground">
            Switching base resets row selection and column visibility. Sort, filters and page stay in the URL.
          </p>
        </div>
        <fieldset className="inline-flex rounded-lg bg-muted p-0.5">
          <legend className="sr-only">Primitive base</legend>
          {BASES.map(({ id, label }) => (
            <label
              key={id}
              className="relative flex cursor-pointer items-center rounded-md px-3 py-1.5 text-sm font-medium text-foreground/75 transition-colors hover:text-foreground has-[:checked]:bg-background has-[:checked]:text-foreground has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-foreground max-sm:min-h-11"
            >
              <input
                type="radio"
                name={name}
                value={id}
                checked={base === id}
                onChange={() => setBase(id)}
                className="peer sr-only"
              />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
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
