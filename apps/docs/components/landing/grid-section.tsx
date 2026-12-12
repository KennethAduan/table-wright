import { ArrowRight, ClipboardPaste, Keyboard, PencilLine, Rows3 } from "lucide-react";
import Link from "next/link";
import { ctaSecondary } from "./cta";
import { LazyGrid } from "./lazy-grid";
import { Press, Reveal } from "./motion";
import { Em, Points, SectionHead, sectionClass, type Point } from "./section";

function Key({ children }: { children: string }) {
  return <kbd className="rounded-md border bg-muted px-1.5 font-mono text-sm text-foreground">{children}</kbd>;
}

// Each claim is one the Data Grid docs make; the link goes to where they make it.
const CAPABILITIES: Point[] = [
  {
    icon: Rows3,
    title: "Virtualized",
    body: "Rows and columns: only a window of them is in the DOM.",
    link: { href: "/docs/data-grid#what-is-built", label: "What is built" },
  },
  {
    icon: Keyboard,
    title: "Keyboard first",
    body: (
      <>
        Arrow keys move. <Key>Enter</Key> or <Key>F2</Key> edits, and <Key>Tab</Key> commits and moves on.
      </>
    ),
    link: { href: "/docs/data-grid/accessibility#keys", label: "Key map" },
  },
  {
    icon: ClipboardPaste,
    title: "Copy and paste",
    body: (
      <>
        Ranges go to and from spreadsheets as TSV. Right-click a cell, or press <Key>Shift</Key> <Key>F10</Key> on a cell, to open the menu.
      </>
    ),
    link: { href: "/docs/data-grid/clipboard", label: "Clipboard and menu" },
  },
  {
    icon: PencilLine,
    title: "An editor per column",
    body: "Text, number, select, date or checkbox, set on the column.",
    link: { href: "/docs/data-grid/editing#editors", label: "Editors" },
  },
];

/** The Data Grid, running: the docs' own live demo, then what it does in four lines. */
export function GridSection() {
  return (
    <section aria-labelledby="grid-title" className={sectionClass}>
      <SectionHead
        id="grid-title"
        eyebrow="The Data Grid"
        title="Need to edit? Use the Data Grid"
        lede={
          <>
            A second component for <Em>spreadsheet-style work</Em>, on <code className="font-mono text-base text-foreground">role=&quot;grid&quot;</code>.{" "}
            <Em>Try it below.</Em>
          </>
        }
      >
        <Press className="mx-auto mt-6 w-full sm:w-fit">
          <Link href="/docs/data-grid#install" className={ctaSecondary}>
            Install the Data Grid
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Press>
      </SectionHead>
      <Reveal className="min-w-0">
        <LazyGrid />
      </Reveal>
      <Points items={CAPABILITIES} cols={4} className="mt-4" />
    </section>
  );
}
