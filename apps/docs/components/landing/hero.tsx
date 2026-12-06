import { buttonVariants } from "@repo/ui-base/components/button";
import { Skeleton } from "@repo/ui-base/components/skeleton";
import { cn } from "@repo/ui-base/lib/utils";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { TasksDemo } from "@/components/demo/tasks-demo";
import { installCommand } from "@/components/demo/demo-base";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { DemoReadout } from "./demo-readout";
import { GuideLink } from "./guide-link";
import { InstallCommand } from "./install-command";

const linkClass = "underline underline-offset-4 hover:text-foreground";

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
      <div className="mx-auto max-w-6xl px-4 pt-6 pb-8 sm:px-6 md:pt-20 md:pb-14">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end md:gap-8">
          <div className="min-w-0 md:col-span-7">
            <p
              className="tw-enter mb-3 flex items-center gap-2 font-mono text-xs text-muted-foreground md:mb-5"
              style={{ "--i": 0 } as React.CSSProperties}
            >
              <span aria-hidden className="size-2 bg-brand" />
              Pre-release · MIT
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
            </h1>
          </div>
          <p
            className="tw-enter max-w-prose text-base text-muted-foreground sm:text-lg md:col-span-5"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            <strong className="font-medium text-foreground">React and Next.js today.</strong>{" "}
            <span className="max-sm:hidden">
              Data tables you copy into your project: a plain TypeScript core, hand-written UI for Base
              UI, Radix and React Aria, and no black box to fight. Vue, Svelte, Solid and Angular are on
              the roadmap.
            </span>
          </p>
        </div>

        <div
          className="tw-enter mt-5 flex flex-col gap-2 md:mt-8 md:flex-row md:items-start md:gap-3"
          style={{ "--i": 3 } as React.CSSProperties}
        >
          <div className="min-w-0 md:max-w-4xl md:flex-1">
            {/* Reads ?base= like the demo does, so it needs a Suspense boundary; the fallback is the default base. */}
            <Suspense fallback={<CopyCommand command={installCommand("base")} />}>
              <InstallCommand
                footer={
                  <p className="text-xs text-muted-foreground">
                    Set <code className="font-mono">aliases.lib</code> in{" "}
                    <code className="font-mono">components.json</code> first, or the copied imports will not
                    resolve.{" "}
                    <Link href="/docs/installation#check-aliaseslib" className={linkClass}>
                      Check your alias
                    </Link>
                    {" · "}
                    <GuideLink className={linkClass}>Installation guide</GuideLink>
                  </p>
                }
              />
            </Suspense>
          </div>
          <a
            href={githubUrl}
            className={cn(
              buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-4 text-base" }),
              // cn merges away the variant's own border colour; buttonVariants alone leaves "border-transparent" winning.
              "border-foreground/50 max-md:hidden",
            )}
          >
            View on GitHub
            <ExternalLink aria-hidden data-icon="inline-end" />
          </a>
        </div>

        <div
          className="tw-enter mt-6 md:mt-10"
          style={{ "--i": 4 } as React.CSSProperties}
        >
          {/* nuqs reads the URL on the client, so it needs a Suspense boundary. */}
          <Suspense fallback={<Skeleton className="h-[34rem] w-full rounded-xl" />}>
            <TasksDemo intro={<DemoReadout />} switcher={false} />
          </Suspense>
        </div>

        <div className="mt-6 flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <p className="text-sm text-muted-foreground md:shrink-0">
            Contribute, or use the <code className="font-mono">tablewright</code> CLI from source (not on npm yet):
          </p>
          <div className="min-w-0 md:max-w-xl md:flex-1">
            <CopyCommand command="git clone https://github.com/KennethAduan/table-wright.git" />
          </div>
        </div>
      </div>
    </section>
  );
}
