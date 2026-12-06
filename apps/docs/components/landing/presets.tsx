"use client";

import { parseAsString, useQueryStates } from "nuqs";
import { useRef, useState } from "react";
import { Button } from "@repo/ui-base/components/button";
import { cn } from "@repo/ui-base/lib/utils";
import { X } from "lucide-react";

const OPEN = JSON.stringify([{ id: "preset-open", column: "status", operator: "in", value: ["backlog", "todo", "in-progress"] }]);

/**
 * Each preset sets the same URL keys a click in the table would. `key` says which one it owns.
 * `on` / `off` are said only for a sort: a filter change moves the result count, which the table's toolbar already announces.
 */
const PRESETS = [
  { id: "title", label: "Sort by title", key: "sort", value: "title.asc", on: "Sorted by Title, ascending.", off: "Sort cleared." },
  { id: "open", label: "Open tasks", key: "filters", value: OPEN, on: "", off: "" },
  { id: "newest", label: "Newest first", key: "sort", value: "createdAt.desc", on: "Sorted by Created, newest first.", off: "Sort cleared." },
] as const;

const parsers = { sort: parseAsString, filters: parseAsString, page: parseAsString, join: parseAsString };

/**
 * Buttons that drive the real table: they write the table's own URL keys (the table reads them), so a preset
 * and a click on a header end in the same URL. A press sets it; pressing again clears it.
 */
export function Presets() {
  const [url, setUrl] = useQueryStates(parsers, { shallow: true });
  const [message, setMessage] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const dirty = url.sort !== null || url.filters !== null || url.page !== null || url.join !== null;

  return (
    <div ref={root} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium" id="presets-label">
        Try
      </span>
      <div role="group" aria-labelledby="presets-label" className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => {
          const pressed = url[preset.key] === preset.value;
          return (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={pressed ? "default" : "outline"}
              aria-pressed={pressed}
              className={cn("tw-press min-h-9 px-3 text-sm max-sm:min-h-11", pressed && "ring-2 ring-brand ring-offset-2 ring-offset-card")}
              onClick={() => {
                void setUrl(pressed ? { [preset.key]: null, page: null } : { [preset.key]: preset.value, page: null });
                setMessage(pressed ? preset.off : preset.on);
              }}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>
      {dirty && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-9 text-sm max-sm:min-h-11"
          onClick={() => {
            // The table's own Reset drops a search still waiting to be written; writing `filters` to the URL would not.
            const reset = [...(root.current?.closest("[data-tw-demo]")?.querySelectorAll("[data-tw-panel] button") ?? [])].find(
              (button) => button.textContent?.trim() === "Reset",
            ) as HTMLButtonElement | undefined;
            reset?.click();
            void setUrl({ sort: null, page: null, join: null, ...(reset ? {} : { filters: null }) });
            // This button is about to unmount: keep focus on a control that stays. The toolbar announces the count when filters change.
            root.current?.querySelector("button")?.focus();
            setMessage(url.filters === null && url.sort !== null ? "Sort cleared." : "");
          }}
        >
          <X aria-hidden />
          Clear
        </Button>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  );
}
