import { ArrowRight, ClipboardPaste, Keyboard, PencilLine, Rows3, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { ctaSecondary } from "./cta";
import { LazyGrid } from "./lazy-grid";
import { FeatureCell, Press, Reveal } from "./motion";

function Key({ children }: { children: string }) {
  return <kbd className="rounded-md border bg-muted px-1.5 font-mono text-sm text-foreground">{children}</kbd>;
}

// Each claim is one the Data Grid docs make; the link goes to where they make it.
const CAPABILITIES: { icon: LucideIcon; title: string; body: React.ReactNode; href: string; link: string }[] = [
  {
    icon: Rows3,
    title: "Virtualized",
    body: "Rows and columns: only a window of them is in the DOM.",
    href: "/docs/data-grid#what-is-built",
    link: "What is built",
  },
  {
    icon: Keyboard,
    title: "Keyboard first",
    body: (
      <>
        Arrow keys move. <Key>Enter</Key> or <Key>F2</Key> edits, and <Key>Tab</Key> commits and moves on.
      </>
    ),
    href: "/docs/data-grid/accessibility#keys",
    link: "Key map",
  },
  {
    icon: ClipboardPaste,
    title: "Copy and paste",
    body: (
      <>
        Ranges go to and from spreadsheets as TSV. Right-click a cell, or press <Key>Shift</Key> <Key>F10</Key> on a cell, to open the menu.
      </>
    ),
    href: "/docs/data-grid/clipboard",
    link: "Clipboard and menu",
  },
  {
    icon: PencilLine,
    title: "An editor per column",
    body: "Text, number, select, date or checkbox, set on the column.",
    href: "/docs/data-grid/editing#editors",
    link: "Editors",
  },
];

/** The Data Grid, running: what it does in four lines, then the docs' own live demo. */
export function GridSection() {
  return (
    <section aria-labelledby="grid-title" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal as="header" className="mx-auto mb-10 max-w-2xl text-center md:mb-14">
        <h2 id="grid-title" className="text-3xl font-bold tracking-[-0.02em] text-balance sm:text-5xl">
          Need to edit? Use the Data Grid
        </h2>
        <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
          A second component for spreadsheet-style work, on <code className="font-mono text-sm text-foreground">role=&quot;grid&quot;</code>.
          Try it below.
        </p>
        <Press className="mx-auto mt-6 w-full sm:w-fit">
          <Link href="/docs/data-grid#install" className={ctaSecondary}>
            Install the Data Grid
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Press>
      </Reveal>
      <ul className="mb-4 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {CAPABILITIES.map(({ icon: Icon, title, body, href, link }, i) => (
          <li key={title} className="bg-background p-6 transition-colors hover:bg-card">
            <FeatureCell delay={i * 0.07} icon={<Icon className="size-5 shrink-0 text-brand" aria-hidden />} title={title}>
              {body}
              <Link
                href={href}
                className="mt-1 flex min-h-11 w-fit items-center text-sm text-foreground underline underline-offset-4 hover:no-underline sm:min-h-8"
              >
                {link}
              </Link>
            </FeatureCell>
          </li>
        ))}
      </ul>
      <Reveal className="min-w-0">
        <LazyGrid />
      </Reveal>
    </section>
  );
}
