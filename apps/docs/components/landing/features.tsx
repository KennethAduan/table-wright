import { FolderCode, Keyboard, Layers, Link2, ShieldCheck, Table2 } from "lucide-react";
import { Em, Points, SectionHead, sectionClass, type Point } from "./section";

const FEATURES: Point[] = [
  {
    icon: Table2,
    title: "A real native table",
    body: (
      <>
        <code className="font-mono text-sm text-foreground">&lt;table&gt;</code>, <code className="font-mono text-sm text-foreground">scope=&quot;col&quot;</code>{" "}
        and <code className="font-mono text-sm text-foreground">aria-sort</code>. No div grid, no <code className="font-mono text-sm text-foreground">role=&quot;grid&quot;</code>.
      </>
    ),
  },
  {
    icon: Link2,
    title: "State lives in the URL",
    body: "Sort, filters and page are query parameters, so a view is a link.",
  },
  {
    icon: FolderCode,
    title: "You own every file",
    body: "One shadcn command copies the UI and the core into your repo. Change any of it.",
  },
  {
    icon: Layers,
    title: "Three bases, written by hand",
    body: "Base UI, Radix and React Aria each have their own UI files. None is compiled from another.",
  },
  {
    icon: Keyboard,
    title: "Keyboard operable",
    body: "Native buttons and menus. Keyboard-only tests cover sort, filters and row selection.",
  },
  {
    icon: ShieldCheck,
    title: "Checked in CI",
    body: "axe-core on every playground route and base, ESLint on core, strict TypeScript. Browser tests run in Chromium.",
  },
];

/** What the table does, six plain claims in one ruled grid. The next section shows the proof. */
export function Features() {
  return (
    <section aria-labelledby="features-title" className={sectionClass}>
      <SectionHead
        id="features-title"
        eyebrow="The Data Table"
        title="A table you can read end to end"
        lede={
          <>
            Six decisions that keep the table <Em>honest</Em> and the code <Em>yours</Em>.
          </>
        }
      />
      <Points items={FEATURES} />
    </section>
  );
}
