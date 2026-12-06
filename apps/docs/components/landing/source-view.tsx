"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// One request for the whole page's life: toggling Preview and Source does not fetch again.
let loaded: Promise<string> | undefined;
const load = () =>
  (loaded ??= fetch("/landing-source").then((res) => {
    if (!res.ok) throw new Error(String(res.status));
    return res.text();
  })).catch((error: unknown) => {
    loaded = undefined;
    throw error;
  });

/**
 * A minimal table that works with the install command shown on the page, not the demo's own file: the demo adds a
 * toolbar, the advanced filter and local sample-data helpers that the command does not copy. The highlighted code is
 * built at build time and fetched only when Source is opened.
 */
export function SourceView() {
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    load().then(
      (text) => live && setHtml(text),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <div>
      <p className="mb-2 text-sm text-muted-foreground">
        A minimal table that works with the install command on this page. It is not this demo&apos;s own file: the demo
        adds a toolbar, the advanced filter and local sample-data helpers, which the command does not copy.{" "}
        <Link href="/docs/data-table#the-full-demo" className="text-foreground underline underline-offset-4 hover:no-underline">
          Read the full demo source
        </Link>
        .
      </p>
      <p className="mb-3 text-sm text-muted-foreground">
        It needs the{" "}
        <Link href="/docs/installation#add-the-nuqs-adapter" className="text-foreground underline underline-offset-4 hover:no-underline">
          nuqs adapter
        </Link>{" "}
        around your app, and works with all three bases.
      </p>
      {failed ? (
        <p role="status" className="text-sm">
          The code did not load.{" "}
          <Link href="/docs/data-table#your-first-table" className="underline underline-offset-4 hover:no-underline">
            Read it in the Data Table guide
          </Link>
          .
        </p>
      ) : html === null ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading the code…
        </p>
      ) : (
        // A tab stop: a long file scrolls, and a keyboard user must be able to reach it. First-party HTML from our own static route.
        <div
          tabIndex={0}
          role="region"
          aria-label="Source of the minimal table"
          className="tw-source max-h-[34rem] overflow-auto rounded-lg bg-muted/60 p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground [&_pre]:!bg-transparent [&_code]:text-sm"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </div>
  );
}
