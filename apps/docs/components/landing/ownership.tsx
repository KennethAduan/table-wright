import { ArrowRight, FilePenLine, GitMerge, MessageSquareOff, Stamp } from "lucide-react";
import Link from "next/link";
import { githubUrl } from "@/lib/shared";
import { ctaSecondary } from "./cta";
import { Press } from "./motion";
import { Em, Points, SectionHead, type Point } from "./section";

const code = "font-mono text-sm text-foreground";

// Every claim is one the CLI and Updating docs (or the registry test) make; the link goes to where they make it.
const POINTS: Point[] = [
  {
    icon: Stamp,
    title: "Files the CLI copies carry a stamp",
    body: (
      <>
        A <code className={code}>// tablewright: path@version (sha:hash)</code> line on top tells the CLI what you changed.
      </>
    ),
    link: { href: "/docs/installation/cli#what-the-commands-do", label: "What the CLI does" },
  },
  {
    icon: FilePenLine,
    title: "Your source edits are kept",
    body: "When a file no longer matches its hash, add skips it and says so.",
    link: { href: "/docs/installation/cli#what-the-commands-do", label: "How edits are detected" },
  },
  {
    icon: GitMerge,
    title: "diff, then update",
    body: (
      <>
        On a conflict, <code className={code}>update</code> leaves your file and writes a merge proposal next to it.
      </>
    ),
    link: { href: "/docs/installation/updating", label: "Updating" },
  },
  {
    icon: MessageSquareOff,
    title: "No lint comments shipped",
    body: "Copied files carry no ESLint directive comments, so your config never meets a rule it does not know.",
    link: { href: `${githubUrl}/blob/main/packages/registry/src/registry.test.ts`, label: "The registry test" },
  },
];

/**
 * The one light section: the strongest trust topic, on the inverted theme (`.tw-paper`, global.css). Its tape label is
 * the page's only tactile touch. Facts only; the caveat about the CLI sits in the section, not in a footnote.
 */
export function Ownership() {
  return (
    <section aria-labelledby="own-title" className="tw-paper relative mb-16 bg-background py-16 text-foreground md:mb-24 md:py-24">
      {/* A div, not a p: global.css sets text-wrap on `main p`, which would override nowrap. */}
      <div aria-hidden className="tw-tape absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-3 bg-brand-solid px-7 py-2 text-sm font-bold tracking-widest whitespace-nowrap text-brand-solid-foreground uppercase">
        You own every line
      </div>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHead
          id="own-title"
          title="Edit any file. The CLI will not undo it."
          lede={
            <>
              Tablewright copies the <Em>source into your repo</Em>, core included. A <Em>version stamp</Em> on each file the CLI copies lets{" "}
              <code className={code}>diff</code> and <code className={code}>update</code> tell your edits from ours.
            </>
          }
        />
        <Points items={POINTS} cols={4} />
        <p className="mx-auto mt-8 max-w-2xl text-center text-base text-pretty text-muted-foreground">
          Run the CLI with <code className={code}>npx tablewright</code>. Files added with <code className={code}>shadcn add</code> have no stamp, so{" "}
          <code className={code}>diff</code> and <code className={code}>update</code> do not apply to them. The two stamp lines belong to the CLI, which may rewrite them.
        </p>
        <Press className="mx-auto mt-6 w-full sm:w-fit">
          <Link href="/docs/installation/updating" className={ctaSecondary}>
            How updating works
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Press>
      </div>
    </section>
  );
}
