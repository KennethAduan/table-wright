import { ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { githubUrl } from "@/lib/shared";
import { ctaPrimary, ctaSecondary } from "./cta";
import { DemoFrame } from "./demo-frame";
import { DemoFrameSkeleton } from "./demo-skeleton";
import { GuideLink } from "./guide-link";
import { InstallCommand, InstallCommandView } from "./install-command";
import { BlurWords, Press, Reveal } from "./motion";

const linkClass = "inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground hover:no-underline md:min-h-8";

/**
 * The hero: a centered headline over the live table. The one soft glow sits behind the framed window, and the window
 * is the picture. Order on every width: pill, headline, sentence, actions, install command, window. On load the
 * headline words resolve from blur, then each part follows in that order.
 */
export function Hero() {
  const footer = (
    <>
      <p className="text-sm text-muted-foreground">
        Set <code className="font-mono text-sm text-foreground">aliases.lib</code> in{" "}
        <code className="font-mono text-sm text-foreground">components.json</code> first, or the copied imports will not resolve.
      </p>
      <p className="flex flex-wrap justify-center gap-x-5 text-sm text-muted-foreground">
        <Link href="/docs/installation#check-your-base" className={linkClass}>
          Find your base
        </Link>
        <Link href="/docs/installation#check-aliaseslib" className={linkClass}>
          Check your alias
        </Link>
      </p>
    </>
  );
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-4 pt-12 text-center sm:px-6 sm:pt-16">
        <Reveal on="load" y={8}>
          <Link
            href="/docs/installation#check-your-base"
            className="group inline-flex items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1 text-sm text-muted-foreground transition-colors hover:text-foreground max-sm:min-h-11"
          >
            <span className="rounded-full bg-brand/15 px-2.5 py-0.5 font-medium text-brand">Pre-release</span>{" "}
            <span className="text-foreground/80">Base UI, Radix and React Aria</span>
            <ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </Reveal>
        <h1
          id="hero-title"
          className="mt-6 max-w-4xl text-[2.5rem] leading-[1.04] font-bold tracking-[-0.02em] text-balance sm:text-6xl lg:text-7xl"
        >
          <BlurWords
            stacked
            delay={0.1}
            lines={[{ text: "Copy a data table in." }, { text: "Own every line.", className: "text-brand" }]}
          />
        </h1>
        <Reveal as="p" on="load" delay={0.5} className="mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          A real <code className="font-mono text-sm text-foreground">&lt;table&gt;</code> for React (Next.js, Vite, TanStack, React Router) whose sort, filters and
          page live in the URL. One shadcn command copies the source into your project.
        </Reveal>
        <Reveal on="load" delay={0.62} className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Press>
            <GuideLink className={ctaPrimary}>
              Get started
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
        <Reveal on="load" delay={0.74} className="mt-6 flex w-full max-w-4xl flex-col gap-2 text-left">
          {/* Reads ?base= like the demo does, so it needs a Suspense boundary; the fallback is the same block for the default base. */}
          <Suspense fallback={<InstallCommandView base="base" footer={footer} />}>
            <InstallCommand footer={footer} />
          </Suspense>
        </Reveal>
      </div>

      <div className="relative mx-auto mt-10 max-w-6xl px-2 pb-16 sm:px-6 sm:pb-24">
        <div aria-hidden className="tw-glow-window tw-fade pointer-events-none absolute -inset-x-[4%] -top-16 -z-10 h-[30rem]" />
        {/* Opacity only, no rise: `#live-checks` sits inside the window, and a cold load must land where it ends up. */}
        <Reveal on="load" delay={0.86} y={0} className="min-w-0">
          {/* nuqs reads the URL on the client, so the demo needs a Suspense boundary. */}
          <Suspense fallback={<DemoFrameSkeleton />}>
            <DemoFrame />
          </Suspense>
        </Reveal>
      </div>
    </section>
  );
}
