import { Skeleton } from "@repo/ui-base/components/skeleton";
import { Suspense } from "react";
import { GridDemo } from "./grid-demo";

/** For MDX: the live Data Grid, inside the Suspense boundary that nuqs needs. */
export function DocsGridDemo() {
  return (
    <div className="not-prose my-6">
      <Suspense fallback={<Skeleton className="h-[34rem] w-full rounded-xl" />}>
        <GridDemo />
      </Suspense>
    </div>
  );
}
