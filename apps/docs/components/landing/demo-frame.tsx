"use client";

import { useQueryState } from "nuqs";
import { useId, useRef, useState } from "react";
import { BaseSwitch } from "@/components/demo/base-switch";
import { baseParser } from "@/components/demo/demo-base";
import { TasksPanel } from "@/components/demo/tasks-demo";
import { LiveChecks } from "./live-checks";
import { Presets } from "./presets";
import { SortBeam } from "./sort-beam";
import { SourceView } from "./source-view";
import { UrlBar } from "./url-bar";

type View = "preview" | "source";
const VIEWS: { id: View; label: string }[] = [
  { id: "preview", label: "Preview" },
  { id: "source", label: "Source" },
];

/** Preview or Source: the same segmented control as the base switch. */
function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label="Show the table or its source" className="inline-flex rounded-lg bg-muted p-0.5">
      {VIEWS.map(({ id, label }) => (
        <label
          key={id}
          className="relative flex cursor-pointer items-center rounded-md px-3 py-1.5 text-sm font-medium text-foreground/75 transition-colors hover:text-foreground has-[:checked]:bg-background has-[:checked]:text-foreground has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-foreground max-sm:min-h-11"
        >
          <input type="radio" name={name} value={id} checked={view === id} onChange={() => onChange(id)} className="peer sr-only" />
          {label}
        </label>
      ))}
    </div>
  );
}

/**
 * The hero: the real Data Table in a window. Address bar on top, then the view and base controls, the presets, the
 * table (or its source), and its live checks. The beam is drawn over the whole window, so it can join the sorted
 * header to the URL.
 */
export function DemoFrame() {
  const frame = useRef<HTMLDivElement>(null);
  const [base] = useQueryState("base", baseParser);
  const [view, setView] = useState<View>("preview");
  const preview = view === "preview";
  return (
    <div
      ref={frame}
      data-tw-demo
      data-tw-base={base}
      className="tw-window tw-hero-table relative overflow-hidden rounded-2xl border bg-card text-card-foreground"
    >
      <div className="flex flex-col gap-3 border-b bg-muted/40 p-3">
        <UrlBar />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <ViewSwitch view={view} onChange={setView} />
          <BaseSwitch label="Base" />
        </div>
        {/* Hidden, not unmounted: switching to Source keeps the table's own state. */}
        <div hidden={!preview}>
          <Presets />
        </div>
      </div>
      <div className="p-3 sm:p-4" hidden={!preview}>
        <TasksPanel />
      </div>
      {!preview && (
        <div className="p-3 sm:p-4">
          <SourceView />
        </div>
      )}
      <div hidden={!preview}>
        <LiveChecks />
        <p className="border-t px-3 py-3 text-sm text-muted-foreground sm:px-4">
          A shared link carries sort, filters, page and base. Row selection and column visibility are not in the URL, so
          switching base resets them.
        </p>
      </div>
      <SortBeam frame={frame} />
    </div>
  );
}
