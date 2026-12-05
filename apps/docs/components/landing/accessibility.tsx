import { Badge } from "@repo/ui-base/components/badge";
import {
  ArrowUpDown,
  CheckSquare,
  Keyboard,
  Megaphone,
  SlidersHorizontal,
  TableProperties,
} from "lucide-react";
import { SectionHead } from "./section-head";

const TABLE_ITEMS = [
  { icon: TableProperties, text: "Native <table>, <thead> and <th scope=\"col\">", today: true },
  { icon: ArrowUpDown, text: "aria-sort on sorted headers; sort buttons named like “Sort by Title, ascending”", today: true },
  { icon: CheckSquare, text: "Row checkboxes named “Select row 3”; “Select all” shows the indeterminate state", today: true },
  { icon: SlidersHorizontal, text: "Filters operable by keyboard; popovers return focus", today: false },
  { icon: Megaphone, text: "A live region announces result counts after filtering", today: false },
];

const GRID_KEYS = [
  ["Arrows", "Move between cells"],
  ["Home / End", "Row start and end"],
  ["Shift + Arrows", "Extend the selection"],
  ["Enter / F2", "Edit a cell"],
  ["Esc", "Cancel the edit"],
  ["Tab", "Commit and move on"],
];

export function Accessibility() {
  return (
    <section aria-labelledby="a11y-title" className="border-b bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <SectionHead
          id="a11y-title"
          index="04"
          label="Accessibility"
          title="Accessibility lives in the markup."
        >
          It is built in from the first line, not added by an overlay. CI runs axe in Playwright on
          every playground route, in all three bases, and fails on any violation.
        </SectionHead>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 font-semibold">Data Table</h3>
            <ul className="flex flex-col gap-3">
              {TABLE_ITEMS.map(({ icon: Icon, text, today }) => (
                <li key={text} className="flex items-start gap-3 text-sm">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">{text}</span>
                  <Badge variant={today ? "secondary" : "outline"}>{today ? "Today" : "Planned"}</Badge>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              Data Grid <Badge variant="outline">Coming</Badge>
            </h3>
            <p className="mb-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Keyboard className="mt-0.5 size-4 shrink-0" aria-hidden />
              WAI-ARIA grid pattern with one focusable cell at a time (roving tabindex).
            </p>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm">
              {GRID_KEYS.map(([key, action]) => (
                <div key={key} className="contents">
                  <dt>
                    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{key}</kbd>
                  </dt>
                  <dd className="text-muted-foreground">{action}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
