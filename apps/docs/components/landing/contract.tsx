import { Badge } from "@repo/ui-base/components/badge";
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
          title="Ten rules, each with a check."
        >
          If a change breaks one, it does not merge. We also say which checks exist today and which
          are still planned.
        </SectionHead>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <ol className="lg:col-span-8">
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
