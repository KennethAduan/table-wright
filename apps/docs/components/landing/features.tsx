import { FeatureCell, Reveal } from "./motion";
import { FolderCode, Keyboard, Layers, Link2, ShieldCheck, Table2, type LucideIcon } from "lucide-react";

const FEATURES: { icon: LucideIcon; title: string; body: React.ReactNode }[] = [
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
    <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <Reveal as="header" className="mx-auto mb-10 max-w-2xl text-center md:mb-14">
        <h2 id="features-title" className="text-3xl font-bold tracking-[-0.02em] text-balance sm:text-5xl">
          A table you can read end to end
        </h2>
        <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
          Six decisions that keep the table honest, and the code yours.
        </p>
      </Reveal>
      <ul className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="bg-background p-6 transition-colors hover:bg-card sm:p-8">
            {/* The cell keeps its fill (the 1px lines are the grid's own background); its content fades in. */}
            <FeatureCell delay={(i % 3) * 0.07} icon={<Icon className="size-5 shrink-0 text-brand" aria-hidden />} title={title}>
              {body}
            </FeatureCell>
          </li>
        ))}
      </ul>
    </section>
  );
}
