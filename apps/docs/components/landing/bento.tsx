import { Badge } from "@repo/ui-base/components/badge";
import { Suspense } from "react";
import type { LandingSource } from "./landing-source";
import { Reveal, Tile } from "./motion";
import { NativeTile, NativeTileView } from "./native-tile";
import { OwnTile, OwnTileView } from "./own-tile";
import { Rules } from "./rules";
import { UrlTile, UrlTileView } from "./url-tile";

const FRAMEWORKS = ["Vue", "Svelte", "Solid", "Angular", "Vanilla"];

const tile = "min-w-0 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6";

/** Data Table and Data Grid today, other frameworks planned: the one place the page says what does not exist yet. */
function ScopeTile() {
  return (
    <>
      <h3 className="text-xl font-bold tracking-tight text-balance">Data Table and Data Grid.</h3>
      <dl className="mt-4 flex flex-col gap-4 text-base">
        <div>
          <dt className="flex items-center gap-2 font-semibold">
            Data Table <Badge className="h-6 px-2 text-sm">Today</Badge>
          </dt>
          <dd className="mt-1 text-muted-foreground">
            Sort, filter, page and select rows. A native <code className="font-mono text-sm">&lt;table&gt;</code>. State in the URL. React and Next.js.
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 font-semibold">
            Data Grid <Badge className="h-6 px-2 text-sm">Today</Badge>
          </dt>
          <dd className="mt-1 text-muted-foreground">
            Spreadsheet-style editing on <code className="font-mono text-sm">role=&quot;grid&quot;</code>: virtualized rows, keyboard navigation, inline editors, copy and paste. Keyboard-only end-to-end tests and axe run in CI; a local script measures scroll, edit and paste. Its numbers come from one machine and are not a claim that the spec's performance budgets are met.
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-muted-foreground">Other frameworks, all planned:</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {FRAMEWORKS.map((name) => (
          <li key={name} className="rounded-md border border-dashed px-2.5 py-1 text-sm text-muted-foreground">
            {name}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Unequal tiles, each holding one real artifact: the live URL, the live markup check, the installed files, what is and is not built. */
export function Bento({ source }: { source: LandingSource }) {
  return (
    <section aria-labelledby="bento-title" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal as="header" className="mx-auto mb-10 max-w-2xl text-center md:mb-14">
        <h2 id="bento-title" className="text-3xl font-bold tracking-[-0.02em] text-balance sm:text-5xl">
          Check it. Do not take our word.
        </h2>
        <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
          Each card below shows something real: the address bar, this page&apos;s own markup, the files the command
          copies, and what is not built yet.
        </p>
      </Reveal>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-6">
        <Tile className={`${tile} flex flex-col lg:col-span-4`}>
          <Suspense fallback={<UrlTileView values={{}} />}>
            <UrlTile />
          </Suspense>
        </Tile>
        <Tile delay={0.08} className={`${tile} lg:col-span-2 lg:row-span-2`}>
          <Suspense fallback={<OwnTileView base="base" trees={source.trees} stamped={source.stamped} />}>
            <OwnTile trees={source.trees} stamped={source.stamped} />
          </Suspense>
        </Tile>
        <Tile delay={0.04} className={`${tile} lg:col-span-2`}>
          <Suspense fallback={<NativeTileView reading={null} />}>
            <NativeTile />
          </Suspense>
        </Tile>
        <Tile delay={0.12} className={`${tile} lg:col-span-2`}>
          <ScopeTile />
        </Tile>
      </div>
      <Rules />
    </section>
  );
}
