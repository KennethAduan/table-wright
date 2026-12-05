import { Badge } from "@repo/ui-base/components/badge";
import { ExternalLink } from "lucide-react";
import { githubUrl } from "@/lib/shared";
import { LiveChecks } from "./live-checks";
import { SectionHead } from "./section-head";

type Status = "In place" | "Partly" | "Planned";

// Spec section 2. Status is what exists in the repo today, not what the spec intends.
const RULES: { rule: string; check: string; status: Status }[] = [
  { rule: "Semantic markup: a real <table>, never div soup", check: "Vitest and Playwright assert a native table with aria-sort; axe-core in Playwright finds zero violations on every playground route and base", status: "In place" },
  { rule: "Keyboard first: every mouse action has a key", check: "Native buttons and menus, tested with user-event; keyboard-only Playwright tests cover sort, the faceted filter and row selection, the rest is planned", status: "Partly" },
  { rule: "No framework code in core", check: "ESLint fails CI on framework imports or DOM globals in core; a build-time check is planned", status: "In place" },
  { rule: "Derived state is derived: no effect to sync computed state", check: "Review checklist", status: "In place" },
  { rule: "Typed end to end: strict, no any", check: "Strict mode, tsc --noEmit and a no-explicit-any lint rule run in CI", status: "In place" },
  { rule: "Performance has numbers", check: "A benchmark job with budgets", status: "Planned" },
  { rule: "Ships with demo, docs, tests and an llms.txt entry", check: "Registry build fails if one is missing", status: "Planned" },
  { rule: "Readable source a human would be proud of", check: "Review", status: "In place" },
  { rule: "Parity: a feature is done when every framework passes", check: "Shared e2e suite in a CI matrix", status: "Planned" },
  { rule: "Agent-ready: tools install Tablewright, not hand-roll a table", check: "llms.txt and usage rules", status: "Planned" },
];

const blob = (path: string) => `${githubUrl}/blob/main/${path}`;

// The three rules a visitor feels first, in plain words. Each one links to the test or workflow that checks it.
const GUARANTEES: { title: string; body: string; status: Status; links: { label: string; href: string }[] }[] = [
  {
    title: "A real table",
    body: "A native table with scope on column headers and aria-sort on the sorted column. axe finds no violations on any playground route, in all three bases.",
    status: "In place",
    links: [
      { label: "axe test", href: blob("tests/e2e/axe.spec.ts") },
      { label: "native table test", href: blob("tests/e2e/native-table.spec.ts") },
    ],
  },
  {
    title: "It works from the keyboard",
    body: "Sort, the faceted filter and row selection are tested with the keyboard alone, and focus returns to where you were. Other features are still to cover.",
    status: "Partly",
    links: [{ label: "keyboard test", href: blob("tests/e2e/keyboard.spec.ts") }],
  },
  {
    title: "Source you can read and trust",
    body: "Strict TypeScript with no any, and no framework code in the core. Lint, types, unit tests and a build run on every change.",
    status: "In place",
    links: [{ label: "CI workflow", href: blob(".github/workflows/ci.yml") }],
  },
];

const BADGE: Record<Status, "default" | "secondary" | "outline"> = {
  "In place": "default",
  Partly: "secondary",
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
          If a change breaks one, it does not merge. We also say which checks exist today and which
          are still planned. Browser tests run in Chromium only for now.
        </SectionHead>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ul>
              {GUARANTEES.map(({ title, body, status, links }) => (
                <li
                  key={title}
                  className="grid grid-cols-1 gap-x-3 gap-y-2 border-t py-5 first:border-t-0 first:pt-0 sm:grid-cols-[1fr_auto]"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold text-balance">{title}</h3>
                    <p className="mt-1 text-pretty text-muted-foreground">{body}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {links.map(({ label, href }) => (
                        <a
                          key={href}
                          href={href}
                          className="inline-flex items-center gap-1 py-1 underline underline-offset-4 hover:text-foreground"
                        >
                          {label}
                          <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      ))}
                    </p>
                  </div>
                  <div className="sm:row-start-1 sm:col-start-2">
                    <Badge variant={BADGE[status]}>{status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
            <details className="group mt-6 border-t pt-4">
              <summary className="cursor-pointer py-2 font-medium marker:text-muted-foreground">
                All ten rules and how each is checked
              </summary>
              <ol className="mt-4">
                {RULES.map(({ rule, check, status }, i) => (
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
                      <Badge variant={BADGE[status]}>{status}</Badge>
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
