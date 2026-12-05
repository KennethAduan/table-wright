import { Badge } from "@repo/ui-base/components/badge";
import { buttonVariants } from "@repo/ui-base/components/button";
import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { TasksDemo } from "@/components/demo/tasks-demo";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { DemoReadout } from "./demo-readout";

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b"
    >
      {/* Ruled columns, like the lines of a table. Decorative. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px)] bg-[size:calc(100%/6)_100%] opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)] md:bg-[size:calc(100%/12)_100%]"
      />
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-6 md:pt-20 md:pb-14">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-end">
          <div className="min-w-0 md:col-span-7">
            <p
              className="tw-enter mb-5 flex items-center gap-2 font-mono text-xs text-muted-foreground"
              style={{ "--i": 0 } as React.CSSProperties}
            >
              <span aria-hidden className="size-2 bg-brand" />
              Pre-release · MIT · React today
            </p>
            <h1
              id="hero-title"
              className="tw-enter text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              Tables built by hand, not by{" "}
              <span className="text-muted-foreground line-through decoration-brand decoration-[3px]">
                slop
              </span>
              .
              <span className="block text-muted-foreground">React and Next.js today.</span>
            </h1>
          </div>
          <div
            className="tw-enter flex min-w-0 flex-col gap-5 md:col-span-5"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            <p className="max-w-prose text-base text-muted-foreground sm:text-lg">
              Data tables you copy into your project: a plain TypeScript core, hand-written UI for
              React today, and no black box to fight. Vue, Svelte, Solid and Angular are on the
              roadmap.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/docs/installation"
                className={buttonVariants({ size: "lg", className: "h-11 px-4 text-base" })}
              >
                Install in your project
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
              <a
                href={githubUrl}
                // cn merges away the variant's own border colour; buttonVariants alone leaves "border-transparent" winning.
                className={cn(
                  buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-4 text-base" }),
                  "border-foreground/50",
                )}
              >
                View on GitHub
                <ExternalLink aria-hidden data-icon="inline-end" />
              </a>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <Badge variant="secondary">Today</Badge> clone the repo, then copy the files
              </div>
              <CopyCommand command="git clone https://github.com/KennethAduan/table-wright.git" />
              <p className="text-xs text-muted-foreground">
                The shadcn registry is live. The <code className="font-mono">tablewright</code> CLI
                is not on npm yet, so it runs from a clone.
              </p>
            </div>
          </div>
        </div>

        <div
          className="tw-enter mt-10 md:mt-14"
          style={{ "--i": 4 } as React.CSSProperties}
        >
          {/* nuqs reads the URL on the client, so it needs a Suspense boundary. */}
          <Suspense fallback={<Skeleton className="h-[34rem] w-full rounded-xl" />}>
            <TasksDemo />
            <DemoReadout />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
