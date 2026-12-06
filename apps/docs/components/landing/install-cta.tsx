import { buttonVariants } from "@repo/ui-base/components/button";
import { cn } from "@repo/ui-base/lib/utils";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Suspense } from "react";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { GuideLink } from "./guide-link";
import { InstallCommand, InstallCommandView } from "./install-command";

/** The close: the same command as the hero, on a second orange plate. GitHub is here, once, as the quiet option. */
export function InstallCta() {
  return (
    <section aria-labelledby="install-title" className="px-2 pb-2 sm:px-4 sm:pb-4">
      <div className="tw-plate mx-auto max-w-[96rem] overflow-hidden rounded-2xl bg-field p-5 text-field-ink sm:rounded-3xl sm:p-10 lg:p-14">
        <h2 id="install-title" className="max-w-3xl text-3xl font-bold tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl">
          One command. Then it is your code.
        </h2>
        <div className="mt-6 max-w-3xl">
          <Suspense fallback={<InstallCommandView base="base" />}>
            <InstallCommand />
          </Suspense>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <GuideLink className={cn(buttonVariants({ size: "lg", className: "h-11 px-4 text-base" }))}>
            Installation guide
            <ArrowRight aria-hidden data-icon="inline-end" />
          </GuideLink>
          <a
            href={githubUrl}
            className={cn(buttonVariants({ size: "lg", variant: "outline", className: "h-11 border-field-ink bg-transparent px-4 text-base text-field-ink hover:bg-field-ink/10 hover:text-field-ink focus-visible:border-field-ink focus-visible:ring-field-ink dark:border-field-ink dark:bg-transparent dark:hover:bg-field-ink/10" }))}
          >
            View on GitHub
            <ExternalLink aria-hidden data-icon="inline-end" />
          </a>
        </div>
        <div className="mt-8 flex max-w-3xl flex-col gap-2 border-t border-field-ink/25 pt-5">
          <p className="text-sm text-field-ink/90">
            Contribute, or use the <code className="font-mono">tablewright</code> CLI from source (not on npm yet):
          </p>
          <CopyCommand command="git clone https://github.com/KennethAduan/table-wright.git" />
        </div>
      </div>
    </section>
  );
}
