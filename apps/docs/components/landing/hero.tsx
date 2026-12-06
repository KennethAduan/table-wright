import Link from "next/link";
import { Suspense } from "react";
import { DemoFrame } from "./demo-frame";
import { DemoFrameSkeleton } from "./demo-skeleton";
import { GuideLink } from "./guide-link";
import { InstallCommand, InstallCommandView } from "./install-command";

const linkClass = "inline-flex min-h-11 items-center underline underline-offset-4 hover:no-underline sm:min-h-8";

/**
 * The orange plate. The live table is the picture: it comes first at every width. On a phone the order is
 * words, table, install; from `lg` the install block sits beside the table, under the words.
 */
export function Hero() {
  const footer = (
    <>
      <p className="text-sm text-field-ink/90">
        Set <code className="font-mono text-sm">aliases.lib</code> in{" "}
        <code className="font-mono text-sm">components.json</code> first, or the copied imports will not resolve.
      </p>
      <p className="flex flex-wrap gap-x-4 text-sm">
        <Link href="/docs/installation#check-your-base" className={linkClass}>
          Find your base
        </Link>
        <Link href="/docs/installation#check-aliaseslib" className={linkClass}>
          Check your alias
        </Link>
        <GuideLink className={linkClass}>Installation guide</GuideLink>
      </p>
    </>
  );
  return (
    <section aria-labelledby="hero-title" className="px-2 pt-2 sm:px-4 sm:pt-4">
      <div className="tw-plate mx-auto max-w-[96rem] overflow-hidden rounded-2xl bg-field text-field-ink sm:rounded-3xl">
        <div className="grid gap-5 p-3 sm:p-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-8 lg:p-10">
          <div className="min-w-0 lg:col-span-4 lg:col-start-1 lg:row-start-1 lg:pt-2">
            <h1
              id="hero-title"
              className="tw-enter text-[2.125rem] leading-[1.02] font-bold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.5rem]"
              style={{ "--i": 0 } as React.CSSProperties}
            >
              Copy a data table in. Own every line.
            </h1>
            <p
              className="tw-enter mt-3 max-w-prose text-base text-pretty text-field-ink/90 sm:text-lg lg:mt-5"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              A real <code className="font-mono text-sm">&lt;table&gt;</code> for React and Next.js whose sort, filters and
              page live in the URL. One shadcn command copies the source into your project.
            </p>
          </div>

          <div className="tw-enter min-w-0 lg:col-span-8 lg:col-start-5 lg:row-span-2 lg:row-start-1" style={{ "--i": 2 } as React.CSSProperties}>
            {/* nuqs reads the URL on the client, so the demo needs a Suspense boundary. */}
            <Suspense fallback={<DemoFrameSkeleton />}>
              <DemoFrame />
            </Suspense>
          </div>

          <div className="min-w-0 lg:col-span-4 lg:col-start-1 lg:row-start-2 lg:self-start">
            <h2 className="mb-2 text-xl font-bold tracking-tight">Install</h2>
            {/* Reads ?base= like the demo does, so it needs a Suspense boundary; the fallback is the same block for the default base. */}
            <Suspense fallback={<InstallCommandView base="base" footer={footer} />}>
              <InstallCommand footer={footer} />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
