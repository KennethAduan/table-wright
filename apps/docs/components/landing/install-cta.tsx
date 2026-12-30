import { ArrowRight, ExternalLink, Plug, Settings, SearchCheck } from "lucide-react";
import { Suspense } from "react";
import { githubUrl } from "@/lib/shared";
import { CopyCommand } from "./copy-command";
import { ctaPrimary, ctaSecondary } from "./cta";
import { GuideLink } from "./guide-link";
import { BlurWords, Press, Reveal } from "./motion";
import { Em, Points, SectionHead, sectionClass, type Point } from "./section";
import { InstallCommand, InstallCommandView } from "./install-command";

const STEPS: Point[] = [
  {
    icon: SearchCheck,
    title: "Check your base",
    body: "Base UI, Radix or React Aria: the command differs for each.",
    link: { href: "/docs/installation#check-your-base", label: "Find your base" },
  },
  {
    icon: Settings,
    title: "Set aliases.lib",
    body: "Without it the copied imports do not resolve.",
    link: { href: "/docs/installation#check-aliaseslib", label: "Check your alias" },
  },
  {
    icon: Plug,
    title: "Add the nuqs adapter",
    body: "Sort, filters and page live in the URL through nuqs, so wrap your app in its adapter.",
    link: { href: "/docs/installation#add-the-nuqs-adapter", label: "The adapter step" },
  },
];

/** The close: the same command as the hero, then the three steps before it works. GitHub is here too, as the quiet option. */
export function InstallCta() {
  return (
    <section aria-labelledby="install-title" className={sectionClass}>
      <div className="text-center">
        <SectionHead
          id="install-title"
          eyebrow="Install"
          title={<BlurWords on="view" lines={[{ text: "One command. Then it is" }, { text: "your code.", className: "text-brand" }]} />}
          lede={
            <>
              Pick your base, set <Em>aliases.lib</Em>, and run <Em>one shadcn command</Em>.
            </>
          }
        />
        <Reveal delay={0.25} className="mx-auto max-w-4xl text-left">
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
        <div className="mt-14 text-left">
          <Points items={STEPS} />
        </div>
        <Reveal delay={0.55} className="mx-auto mt-10 flex max-w-2xl flex-col gap-2 border-t pt-6 text-left">
          <p className="text-sm text-muted-foreground">
            Or use the <code className="font-mono text-foreground">tablewright</code> CLI: run this, then{" "}
            <code className="font-mono text-foreground">npx tablewright add data-table</code>.
          </p>
          <CopyCommand command="npx tablewright init" />
        </Reveal>
      </div>
    </section>
  );
}
