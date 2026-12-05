import {
  ArrowUpDown,
  CheckSquare,
  ExternalLink,
  Megaphone,
  SlidersHorizontal,
  TableProperties,
} from "lucide-react";
import { githubUrl } from "@/lib/shared";
import { SectionHead } from "./section-head";

// All of these ship today. What is still planned lives in the roadmap, not here.
const TABLE_ITEMS = [
  { icon: TableProperties, text: "Native <table>, <thead> and <th scope=\"col\">" },
  { icon: ArrowUpDown, text: "aria-sort on sorted headers; sort buttons named like “Sort by Title, ascending”" },
  { icon: CheckSquare, text: "Row checkboxes named “Select row 3”; the header checkbox is named “Select all rows on this page” and shows the indeterminate state" },
  { icon: SlidersHorizontal, text: "Filters operable by keyboard; popovers return focus" },
  { icon: Megaphone, text: "A live region announces result counts after filtering" },
];

const blob = (path: string) => `${githubUrl}/blob/main/${path}`;

const EVIDENCE = [
  { label: "axe test", detail: "axe-core runs in Playwright on every playground route, in all three bases, and fails on any violation.", href: blob("tests/e2e/axe.spec.ts") },
  { label: "keyboard test", detail: "Keyboard-only tests cover sort, the faceted filter, focus return and row selection.", href: blob("tests/e2e/keyboard.spec.ts") },
  { label: "CI workflow", detail: "Lint, types, unit tests, build and the browser tests run on every pull request.", href: blob(".github/workflows/ci.yml") },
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
          It is built in from the first line, not added by an overlay. Each claim below is a test
          you can read.
        </SectionHead>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-4 font-semibold">What the Data Table does</h3>
            <ul className="flex flex-col gap-3">
              {TABLE_ITEMS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-sm">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-4 font-semibold">How we check it</h3>
            <ul className="flex flex-col gap-3">
              {EVIDENCE.map(({ label, detail, href }) => (
                <li key={href} className="text-sm">
                  <p className="text-pretty">{detail}</p>
                  <a
                    href={href}
                    className="mt-1 inline-flex items-center gap-1 py-1 underline underline-offset-4"
                  >
                    {label}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t pt-4 text-sm text-pretty text-muted-foreground">
              The browser tests run in Chromium only for now. Firefox and WebKit are not in the CI
              matrix yet.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
