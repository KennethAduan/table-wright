"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** The keys the table writes (spec §9) and the site's own `base`, with the format of each. */
const KEYS = [
  { key: "sort", format: "column.asc or column.desc, comma-separated for several columns" },
  { key: "filters", format: "a JSON list of rules" },
  { key: "page", format: "1-based, left out on page 1" },
  { key: "base", format: "the shadcn base this site shows" },
] as const;

/** The URL, key by key, live: the second place the demo's state shows up. */
export function UrlTile() {
  const params = useSearchParams();
  return <UrlTileView values={Object.fromEntries(KEYS.map(({ key }) => [key, params.get(key)]))} />;
}

/** The tile for given values (all `null`: the Suspense fallback, so the tile keeps its height). */
export function UrlTileView({ values }: { values: Record<string, string | null> }) {
  return (
    <>
      <h3 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Your sort is a link.</h3>
      <p className="mt-2 max-w-prose text-base text-pretty text-foreground/80 sm:text-lg">
        Sort, filters and page are query parameters, not component state. Copy the address and the next person opens
        the same view. Press a preset above and watch these.
      </p>
      <dl className="mt-5 divide-y border-y text-sm">
        {KEYS.map(({ key, format }) => {
          const value = values[key] ?? null;
          return (
            <div key={key} className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-0.5 px-1 py-2.5 sm:grid-cols-[6rem_1fr_1.4fr]">
              <dt className="font-mono font-medium">{key}</dt>
              <dd className="min-w-0 font-mono break-all">
                {value === null ? (
                  <span className="text-muted-foreground">not set</span>
                ) : (
                  <span className="rounded-sm bg-brand/15 px-1.5 py-0.5 text-brand">{value}</span>
                )}
              </dd>
              <dd className="col-span-2 text-muted-foreground sm:col-span-1">{format}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-5 max-w-prose text-base text-pretty text-muted-foreground">
        <strong className="font-semibold text-foreground">A shared link carries</strong> sort, filters, page, page size and base.{" "}
        <strong className="font-semibold text-foreground">It does not carry</strong> row selection or column visibility: those live in the component.
      </p>
      <p className="mt-auto pt-3">
        <Link href="/docs/core/url" className="inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4 hover:no-underline">
          How the URL format works
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </p>
    </>
  );
}
