import { Badge } from "@repo/ui-base/components/badge";
import { ArrowDown, Boxes, FileCode2, Layers } from "lucide-react";
import { SectionHead } from "./section-head";

const FRAMEWORKS = [
  { name: "React / Next.js", ready: true },
  { name: "Vue", ready: false },
  { name: "Svelte", ready: false },
  { name: "Solid", ready: false },
  { name: "Angular", ready: false },
  { name: "Vanilla", ready: false },
];

const POINTS = [
  {
    icon: FileCode2,
    title: "Copied, not installed",
    body: "Everything we write lands in your repo, core included. Read it, change it, delete what you do not use.",
  },
  {
    icon: Layers,
    title: "One core",
    body: "Filters, sorting, URL strings and column kinds are plain TypeScript. No React, no Next.js, no DOM.",
  },
  {
    icon: Boxes,
    title: "Thin UI per framework",
    body: "Each framework gets UI written by hand in its own style. We reject compiling one source into many.",
  },
];

function Layer({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-mono text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{note}</span>
      </div>
      {children}
    </div>
  );
}

/** An arrow and what it means, in the same column as the card it points at: on a phone each arrow sits right above its card. */
function Joint({ text }: { text: string }) {
  return (
    <span aria-hidden className="flex items-center gap-2 py-1.5 pl-6 text-xs text-muted-foreground">
      <ArrowDown className="size-3.5" />
      {text}
    </span>
  );
}

export function Ownership() {
  return (
    <section aria-labelledby="own-title" className="border-b">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <SectionHead
          id="own-title"
          index="01"
          label="Ownership"
          title="You own the code. One core, many frameworks."
        >
          Most tables are a black box you cannot restyle, or one-off code that drifts between
          pages. Tablewright puts the source in your hands instead.
        </SectionHead>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <ul className="flex flex-col gap-6 lg:col-span-5">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ul>
          <figure className="lg:col-span-7" aria-label="Architecture: framework UI imports core, and the React UI also depends on TanStack Table">
            <ol className="flex flex-col">
              <li>
                <Layer label="Framework UI" note="copied into your project">
                  <ul className="flex flex-wrap gap-2">
                    {FRAMEWORKS.map(({ name, ready }) => (
                      <li
                        key={name}
                        className={
                          ready
                            ? "flex items-center gap-2 rounded-md border border-foreground/30 bg-background px-2.5 py-1 text-sm font-medium"
                            : "flex items-center gap-2 rounded-md border border-dashed px-2.5 py-1 text-sm text-muted-foreground"
                        }
                      >
                        {name}
                        {ready ? (
                          <Badge variant="secondary">Today</Badge>
                        ) : (
                          <span className="text-xs">Planned</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Layer>
              </li>
              <li>
                <ul className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
                  <li className="flex flex-col">
                    <Joint text="imports" />
                    <Layer label="core/" note="copied too, no framework or TanStack imports">
                      <p className="font-mono text-sm text-muted-foreground">
                        columns · filters · sorting · url
                      </p>
                    </Layer>
                  </li>
                  <li className="flex flex-col">
                    <Joint text="React UI depends on, from npm" />
                    <Layer label="TanStack Table" note="React layer only, never vendored">
                      <p className="font-mono text-sm text-muted-foreground">
                        @tanstack/react-table
                      </p>
                    </Layer>
                  </li>
                </ul>
              </li>
            </ol>
          </figure>
        </div>
      </div>
    </section>
  );
}
