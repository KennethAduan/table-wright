import { Badge } from "@repo/ui-base/components/badge";
import { SectionHead } from "./section-head";

const GRID_KEYS = [
  ["Arrows", "Move between cells"],
  ["Home / End", "Row start and end"],
  ["Shift + Arrows", "Extend the selection"],
  ["Enter / F2", "Edit a cell"],
  ["Esc", "Cancel the edit"],
  ["Tab", "Commit and move on"],
];

const ROWS = [
  ["Used for", "Lists, admin pages, dashboards", "Spreadsheet-style bulk editing"],
  ["Data", "Server-side paging, sort and filter", "Client-side, 100k+ rows, virtualized"],
  ["Interaction", "Sort, filter, row select, row actions", "Cell selection, keyboard navigation, inline edit, copy and paste"],
  ["Markup", "Native <table> with aria-sort", "role=\"grid\" (WAI-ARIA grid pattern)"],
  ["URL state", "Yes, through nuqs in React", "Optional"],
] as const;

export function Scope() {
  return (
    <section aria-labelledby="scope-title" className="border-b">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <SectionHead
          id="scope-title"
          index="03"
          label="Scope"
          title="Data Table first, Data Grid after."
        >
          Two components share one core. The Data Table is simpler and covers most admin work, so it
          ships first and tests the core before the grid&apos;s harder features arrive.
        </SectionHead>
        {/* Phones: one block per criterion, so both components read side by side without sideways scrolling. */}
        <dl className="flex flex-col gap-4 sm:hidden">
          {ROWS.map(([label, table, grid]) => (
            <div key={label} className="rounded-xl border p-4">
              <dt className="mb-3 text-sm font-medium text-muted-foreground">{label}</dt>
              <dd className="flex flex-col gap-2 text-sm">
                <p>
                  <span className="mb-0.5 block text-xs font-semibold">Data Table</span>
                  {table}
                </p>
                <p className="text-muted-foreground">
                  <span className="mb-0.5 block text-xs font-semibold">Data Grid, coming</span>
                  {grid}
                </p>
              </dd>
            </div>
          ))}
        </dl>
        <div className="hidden overflow-x-auto rounded-xl border sm:block">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <caption className="sr-only">Data Table compared with Data Grid</caption>
            <thead>
              <tr className="border-b bg-muted/40">
                <td className="w-32 p-4" />
                <th scope="col" className="p-4 font-semibold">
                  <span className="flex items-center gap-2 text-base">
                    Data Table <Badge>In progress</Badge>
                  </span>
                </th>
                <th scope="col" className="p-4 font-semibold text-muted-foreground">
                  <span className="flex items-center gap-2 text-base">
                    Data Grid <Badge variant="outline">Coming</Badge>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, table, grid]) => (
                <tr key={label} className="border-b last:border-b-0 align-top">
                  <th scope="row" className="p-4 font-medium text-muted-foreground">
                    {label}
                  </th>
                  <td className="p-4">{table}</td>
                  <td className="p-4 text-muted-foreground">{grid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-6 max-w-2xl">
          <summary className="cursor-pointer py-2 font-medium marker:text-muted-foreground">
            Planned: the Data Grid keyboard model
          </summary>
          <p className="mt-2 text-sm text-muted-foreground">
            The WAI-ARIA grid pattern, with one focusable cell at a time (roving tabindex). None of
            this exists yet.
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm">
            {GRID_KEYS.map(([key, action]) => (
              <div key={key} className="contents">
                <dt>
                  <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{key}</kbd>
                </dt>
                <dd className="text-muted-foreground">{action}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </section>
  );
}
