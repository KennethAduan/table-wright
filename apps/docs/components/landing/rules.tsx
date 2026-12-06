import { Badge } from "@repo/ui-base/components/badge";

/** Who checks a rule today. CI fails the pull request; Local is a script you run yourself; Review is a person reading it; Planned does not exist yet. */
export type Gate = "CI" | "CI, partly" | "Local" | "Review" | "Planned";

// Spec section 2. The gate is what exists in the repo today, not what the spec intends.
const RULES: { rule: string; check: string; gate: Gate }[] = [
  { rule: "Semantic markup: a real <table>, never div soup", check: "Vitest and Playwright assert a native table with aria-sort; axe-core in Playwright finds zero violations on every playground route and base", gate: "CI" },
  { rule: "Keyboard first: every mouse action has a key", check: "Native buttons and menus, tested with user-event; keyboard-only Playwright tests cover sort, the faceted filter and row selection in the Data Table, and the key map, editing, copy and paste and the context menu in the Data Grid; the rest is planned", gate: "CI, partly" },
  { rule: "No framework code in core", check: "ESLint fails CI on framework imports or DOM globals in core; a build-time check is planned", gate: "CI" },
  { rule: "Derived state is derived: no effect to sync computed state", check: "Review checklist", gate: "Review" },
  { rule: "Typed end to end: strict, no any", check: "Strict mode, tsc --noEmit and a no-explicit-any lint rule run in CI", gate: "CI" },
  { rule: "Performance has numbers", check: "`bun run bench` measures Data Grid scroll, edit and paste on a production build with its own stated criteria, on your machine; the CI-hardware budgets, the Data Table budgets and a CI job are planned", gate: "Local" },
  { rule: "Ships with demo, docs, tests and an llms.txt entry", check: "Registry build fails if one is missing", gate: "Planned" },
  { rule: "Readable source a human would be proud of", check: "Review", gate: "Review" },
  { rule: "Parity: a feature is done when every framework passes", check: "Shared e2e suite in a CI matrix", gate: "Planned" },
  { rule: "Agent-ready: tools install Tablewright, not hand-roll a table", check: "llms.txt and usage rules", gate: "Planned" },
];

export const BADGE: Record<Gate, "default" | "secondary" | "outline"> = {
  CI: "default",
  "CI, partly": "secondary",
  Local: "secondary",
  Review: "secondary",
  Planned: "outline",
};

/** The ten rules of the spec and what checks each today. Collapsed: the tiles above carry the three that matter first. */
export function Rules() {
  return (
    <details className="group mt-3 rounded-2xl border bg-card p-5 sm:mt-4 sm:p-6">
      <summary className="flex min-h-11 cursor-pointer items-center text-lg font-bold tracking-tight marker:text-muted-foreground">
        The ten rules, and who checks each
      </summary>
      <p className="mt-2 max-w-prose text-base text-muted-foreground">
        <strong className="font-medium text-foreground">CI</strong> has a check that fails the pull request.{" "}
        <strong className="font-medium text-foreground">Local</strong> is a script you run yourself; CI does not run it.{" "}
        <strong className="font-medium text-foreground">Review</strong> means a person reads the change.{" "}
        <strong className="font-medium text-foreground">Planned</strong> means no check exists yet.
      </p>
      <ol className="mt-5">
        {RULES.map(({ rule, check, gate }, i) => (
          <li
            key={rule}
            className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-1 border-t py-4 first:border-t-0 first:pt-0 sm:grid-cols-[2rem_1fr_auto]"
          >
            <span className="font-mono text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              <p className="font-medium text-balance">{rule}</p>
              <p className="mt-1 text-sm text-muted-foreground">{check}</p>
            </div>
            <div className="col-start-2 sm:col-start-3 sm:row-start-1">
              <Badge variant={BADGE[gate]} className="h-6 px-2 text-sm">{gate}</Badge>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
