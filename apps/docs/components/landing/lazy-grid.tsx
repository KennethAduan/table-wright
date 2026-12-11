"use client";

import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import Link from "next/link";
import { Suspense, lazy, useCallback, useState } from "react";
import { GRID_FRAME } from "@/components/demo/demo-base";

const GridDemo = lazy(() => import("@/components/demo/grid-demo").then((m) => ({ default: m.GridDemo })));

/**
 * The docs' live Data Grid, mounted only when it is near the viewport, so the grid is not in the home page's
 * first-load JS. The box has the loaded grid's height from the start, so nothing under it moves. Its width cap is the
 * demo's columns plus padding and borders, so there is no empty area after the last column.
 */
export function LazyGrid() {
  const [near, setNear] = useState(false);
  const watch = useCallback((box: HTMLDivElement | null) => {
    // No IntersectionObserver (old or locked-down browsers): load now rather than throw.
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(box!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={watch} className={cn("relative mx-auto max-w-[57.25rem]", GRID_FRAME)}>
      {near ? (
        // nuqs reads `?base=` on the client, and the grid's code arrives here.
        <Suspense fallback={<Skeleton role="status" aria-label="Loading grid" className="h-full w-full rounded-xl" />}>
          <GridDemo className="tw-window" />
        </Suspense>
      ) : (
        // Nothing is loading yet, so this box is decoration only.
        <Skeleton aria-hidden className="h-full w-full rounded-xl" />
      )}
      <noscript>
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <p>
            The live grid needs JavaScript.{" "}
            <Link href="/docs/data-grid" className="underline underline-offset-4">
              Read the Data Grid docs
            </Link>
          </p>
        </div>
      </noscript>
    </div>
  );
}
