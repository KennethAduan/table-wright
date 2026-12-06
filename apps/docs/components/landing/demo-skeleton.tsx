import { Skeleton } from "@repo/ui-base/components/skeleton";
import { PanelSkeleton } from "@/components/demo/tasks-demo";

/**
 * The demo window before it hydrates (nuqs reads the URL on the client, so the server sends this). Same frame, same
 * sections and the heights the loaded window has at each width: 390px phones are exact, wider screens are within a
 * line of text. So the install block and everything under the hero stay where they are.
 */
export function DemoFrameSkeleton() {
  return (
    <div className="@container">
      <div className="tw-window overflow-hidden rounded-xl border bg-card text-card-foreground">
        <div className="flex h-[279px] flex-col gap-3 border-b bg-muted/40 p-3 sm:h-[167px]">
          <Skeleton className="h-[46px] shrink-0" />
          <Skeleton className="h-11 shrink-0 sm:h-9" />
          <Skeleton className="min-h-0 flex-1" />
        </div>
        <div className="p-3 sm:p-4">
          <PanelSkeleton />
        </div>
        {/* Same id as the live checks it stands in for, so a cold visit to /#live-checks scrolls before hydration. */}
        <div id="live-checks" className="scroll-mt-20">
          <Skeleton className="h-[360px] rounded-none sm:h-[248px] sm:@min-[860px]:h-[208px]" />
        </div>
      </div>
    </div>
  );
}
