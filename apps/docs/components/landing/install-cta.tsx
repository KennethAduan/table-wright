import { buttonVariants } from "@repo/ui-base/components/button";
import { cn } from "@repo/ui-base/lib/utils";
import { ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { installCommand } from "@/components/demo/demo-base";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { InstallCommand } from "./install-command";

/** The one install action after the evidence: the same registry command as the top of the page. */
export function InstallCta() {
  return (
    <section aria-labelledby="install-title" className="border-b bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 id="install-title" className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Install with shadcn
        </h2>
        <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          One command copies the Data Table, the core and the hook into your project. You own every file.
        </p>
        <div className="mt-6 max-w-3xl">
          <Suspense fallback={<CopyCommand command={installCommand("base")} />}>
            <InstallCommand />
          </Suspense>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/docs/installation" className={buttonVariants({ size: "lg", className: "h-11 px-4 text-base" })}>
            Installation guide
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
          <a
            href={githubUrl}
            className={cn(
              buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-4 text-base" }),
              "border-foreground/50",
            )}
          >
            View on GitHub
            <ExternalLink aria-hidden data-icon="inline-end" />
          </a>
        </div>
      </div>
    </section>
  );
}
