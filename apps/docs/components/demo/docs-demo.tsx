import { Skeleton } from "@repo/ui-base/components/skeleton";
import { Suspense } from "react";
import { TasksDemo } from "./tasks-demo";

/** For MDX: the live Data Table, inside the Suspense boundary that nuqs needs. */
export function DocsDemo() {
  return (
    <div className="not-prose my-6">
      <Suspense fallback={<Skeleton className="h-[34rem] w-full rounded-xl" />}>
        <TasksDemo />
      </Suspense>
    </div>
  );
}
