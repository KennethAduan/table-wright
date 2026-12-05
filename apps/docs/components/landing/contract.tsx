import { Badge } from "@repo/ui-base/components/badge";
import { ArrowUpDown, CheckSquare, ExternalLink, Megaphone, SlidersHorizontal, TableProperties } from "lucide-react";
import { githubUrl } from "@/lib/shared";
import { LiveChecks } from "./live-checks";
import { SectionHead } from "./section-head";

/** Who checks a rule today. CI fails the pull request; Review is a person reading it; Planned does not exist yet. */
type Gate = "CI" | "CI, partly" | "Review" | "Planned";

// Spec section 2. The gate is what exists in the repo today, not what the spec intends.
const RULES: { rule: string; check: string; gate: Gate }[] = [
  { rule: "Semantic markup: a real <table>, never div soup", check: "Vitest and Playwright assert a native table with aria-sort; axe-core in Playwright finds zero violations on every playground route and base", gate: "CI" },
  { rule: "Keyboard first: every mouse action has a key", check: "Native buttons and menus, tested with user-event; keyboard-only Playwright tests cover sort, the faceted filter and row selection, the rest is planned", gate: "CI, partly" },
  { rule: "No framework code in core", check: "ESLint fails CI on framework imports or DOM globals in core; a build-time check is planned", gate: "CI" },
  { rule: "Derived state is derived: no effect to sync computed state", check: "Review checklist", gate: "Review" },
  { rule: "Typed end to end: strict, no any", check: "Strict mode, tsc --noEmit and a no-explicit-any lint rule run in CI", gate: "CI" },
  { rule: "Performance has numbers", check: "A benchmark job with budgets", gate: "Planned" },
  { rule: "Ships with demo, docs, tests and an llms.txt entry", check: "Registry build fails if one is missing", gate: "Planned" },
  { rule: "Readable source a human would be proud of", check: "Review", gate: "Review" },
  { rule: "Parity: a feature is done when every framework passes", check: "Shared e2e suite in a CI matrix", gate: "Planned" },
  { rule: "Agent-ready: tools install Tablewright, not hand-roll a table", check: "llms.txt and usage rules", gate: "Planned" },
];

const blob = (path: string) => `${githubUrl}/blob/main/${path}`;

const TABLE_ITEMS = [
  { icon: TableProperties, text: "Native <table>, <thead> and <th scope=\"col\">" },
  { icon: ArrowUpDown, text: "aria-sort on the primary sorted header; sort buttons named like “Sort by Title, ascending”" },
  { icon: CheckSquare, text: "Row checkboxes named “Select row 3”; the header checkbox says “Select all rows on this page”" },
  { icon: SlidersHorizontal, text: "Filters operable by keyboard; popovers return focus" },
  { icon: Megaphone, text: "A live region announces result counts after filtering" },
];

// The three rules a visitor feels first. Each test link says the one claim that test backs.
const GUARANTEES: {
  title: string;
  body: string;
  gate: Gate;
  items?: typeof TABLE_ITEMS;
  links: { label: string; claim: string; href: string }[];
}[] = [
  {
    title: "A real, accessible table",
    body: "Accessibility lives in the markup, not in an overlay. What the Data Table does:",
    gate: "CI",
    items: TABLE_ITEMS,
    links: [
      { label: "axe test", claim: "axe-core finds no violations on any playground route, in all three bases.", href: blob("tests/e2e/axe.spec.ts") },
      { label: "native table test", claim: "The table is a native <table> with scope and aria-sort, never role=\"grid\".", href: blob("tests/e2e/native-table.spec.ts") },
    ],
  },
  {
    title: "It works from the keyboard",
    body: "Other features are still to cover.",
    gate: "CI, partly",
    links: [
      { label: "keyboard test", claim: "Sort, the faceted filter, focus return and row selection work with the keyboard alone.", href: blob("tests/e2e/keyboard.spec.ts") },
    ],
  },
  {
    title: "Source you can read and trust",
    body: "Strict TypeScript with no any, and no framework code in the core.",
    gate: "CI",
    links: [
      { label: "CI workflow", claim: "Lint, types, unit tests, build and the browser tests run on every pull request and push to main. Browser tests run in Chromium only for now.", href: blob(".github/workflows/ci.yml") },
    ],
  },
];

const BADGE: Record<Gate, "default" | "secondary" | "outline"> = {
  CI: "default",
  "CI, partly": "secondary",
  Review: "secondary",
  Planned: "outline",
};

export function Contract() {
  return (
    <section aria-labelledby="contract-title" className="border-b bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <SectionHead
          id="contract-title"
          index="02"
          label="The contract"
          title="Three guarantees. Ten rules. Each with a check."
        >
          A rule marked <strong className="font-medium text-foreground">CI</strong> has a check that fails the
          pull request. <strong className="font-medium text-foreground">Review</strong> means a person reads the
          change. <strong className="font-medium text-foreground">Planned</strong> means no check exists yet.
        </SectionHead>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ul>
              {GUARANTEES.map(({ title, body, gate, items, links }) => (
                <li
                  key={title}
                  className="grid grid-cols-1 gap-x-3 gap-y-2 border-t py-5 first:border-t-0 first:pt-0 sm:grid-cols-[1fr_auto]"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold text-balance">{title}</h3>
                    <p className="mt-1 text-pretty text-muted-foreground">{body}</p>
                    {items && (
                      <ul className="mt-3 flex flex-col gap-2">
                        {items.map(({ icon: Icon, text }) => (
                          <li key={text} className="flex items-start gap-3 text-sm">
                            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="min-w-0 flex-1">{text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <ul className="mt-3 flex flex-col gap-2 text-sm">
                      {links.map(({ label, claim, href }) => (
                        <li key={href} className="text-pretty">
                          <a
                            href={href}
                            className="inline-flex items-center gap-1 py-1 font-medium underline underline-offset-4"
                          >
                            {label}
                            <ExternalLink className="size-3.5" aria-hidden />
                          </a>
                          <span className="text-muted-foreground"> {claim}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="sm:row-start-1 sm:col-start-2">
                    <Badge variant={BADGE[gate]}>{gate}</Badge>
                  </div>
                </li>
              ))}
            </ul>
            <details className="group mt-6 border-t pt-4">
              <summary className="cursor-pointer py-2 font-medium marker:text-muted-foreground">
                All ten rules and how each is checked
              </summary>
              <ol className="mt-4">
                {RULES.map(({ rule, check, gate }, i) => (
                  <li
                    key={rule}
                    className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-1 border-t py-4 first:border-t-0 first:pt-0 sm:grid-cols-[2rem_1fr_auto]"
                  >
                    <span className="font-mono text-sm text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-balance">{rule}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{check}</p>
                    </div>
                    <div className="col-start-2 sm:col-start-3 sm:row-start-1">
                      <Badge variant={BADGE[gate]}>{gate}</Badge>
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          </div>
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-20">
              <LiveChecks />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
