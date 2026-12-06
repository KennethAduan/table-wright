import { ArrowRight, ExternalLink } from "lucide-react";
import { Suspense } from "react";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { ctaPrimary, ctaSecondary } from "./cta";
import { GuideLink } from "./guide-link";
import { BlurWords, Press, Reveal } from "./motion";
import { InstallCommand, InstallCommandView } from "./install-command";

/** The close: the same command as the hero, in a plain bordered band. GitHub is here too, as the quiet option. */
export function InstallCta() {
  return (
    <section aria-labelledby="install-title" className="mx-auto max-w-6xl px-2 pb-16 sm:px-6 sm:pb-24">
      <div className="overflow-hidden rounded-3xl border px-5 py-14 text-center sm:px-10 sm:py-20">
        <h2 id="install-title" className="mx-auto max-w-3xl text-3xl font-bold tracking-[-0.02em] text-balance sm:text-5xl">
          <BlurWords on="view" lines={[{ text: "One command. Then it is" }, { text: "your code.", className: "text-brand" }]} />
        </h2>
        <Reveal delay={0.25} className="mx-auto mt-8 max-w-4xl text-left">
          <Suspense fallback={<InstallCommandView base="base" />}>
            <InstallCommand />
          </Suspense>
        </Reveal>
        <Reveal delay={0.35} className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Press>
            <GuideLink className={ctaPrimary}>
              Installation guide
              <ArrowRight className="size-4" aria-hidden />
            </GuideLink>
          </Press>
          <Press>
            <a href={githubUrl} className={ctaSecondary}>
              View on GitHub
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </Press>
        </Reveal>
        <Reveal delay={0.45} className="mx-auto mt-10 flex max-w-2xl flex-col gap-2 border-t pt-6 text-left">
          <p className="text-sm text-muted-foreground">
            Contribute, or use the <code className="font-mono text-foreground">tablewright</code> CLI from source (not on npm yet):
          </p>
          <CopyCommand command="git clone https://github.com/KennethAduan/table-wright.git" />
        </Reveal>
      </div>
    </section>
  );
}
