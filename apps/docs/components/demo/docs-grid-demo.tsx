import { Skeleton } from "@repo/ui-base/components/skeleton";
import { Suspense } from "react";
import { GRID_FRAME } from "./demo-base";
import { GridDemo } from "./grid-demo";

/** For MDX: the live Data Grid, inside the Suspense boundary that nuqs needs. */
export function DocsGridDemo() {
  return (
    <div className="not-prose my-6">
      <Suspense
        fallback={
          <div className={GRID_FRAME}>
            <Skeleton className="h-full w-full rounded-xl" />
          </div>
        }
      >
        <GridDemo />
      </Suspense>
    </div>
  );
}
