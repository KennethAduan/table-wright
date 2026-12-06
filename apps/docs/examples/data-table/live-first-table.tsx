"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { useQueryState } from "nuqs";
import { Suspense } from "react";
import { TasksTable } from "@/components/tasks-table";

/** The address bar the first table writes, as it would read in your app at `/tasks`. */
function UrlReadout() {
  const [sort] = useQueryState("sort");
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 border-t px-3 py-2 text-xs text-muted-foreground">
      <span>Address bar in your app:</span>
      <code className="font-mono text-foreground" data-testid="first-table-url">
        /tasks{sort ? `?sort=${sort}` : ""}
      </code>
    </div>
  );
}

/** For MDX: the first table, live, with the URL it writes. The same component as `minimal-table.tsx`. */
export function FirstTable() {
  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="p-3">
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <TasksTable />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <UrlReadout />
      </Suspense>
    </div>
  );
}
