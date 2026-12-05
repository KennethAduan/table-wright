import { Badge } from "@repo/ui-base/components/badge";
import { SectionHead } from "./section-head";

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
        <div className="overflow-x-auto rounded-xl border">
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
      </div>
    </section>
  );
}
