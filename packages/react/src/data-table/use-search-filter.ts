import { useEffect, useRef, useState } from "react";
import { ruleFor, withRule } from "./filter-model";
import type { DataTableFilters } from "./use-data-table";

/**
 * Text box state for a `contains` rule on one column. While the user types, `value` is the draft;
 * after `delay` ms the rule is written and the box shows the URL value again (no effect copies the URL into state).
 * A pending write is dropped when the URL value changes from elsewhere (Back) or the column changes.
 */
export function useSearchFilter(filters: DataTableFilters, column: string, delay = 300) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The text this hook wrote last, to tell its own URL change from an outside one.
  const written = useRef<string | null>(null);
  // The toolbar re-renders on every filters change, so the timer reads the latest setter through a ref.
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filters;
  });

  const stored = ruleFor(filters.model, column, "contains")?.value;
  const storedText = typeof stored === "string" ? stored : "";

  const cancel = () => {
    clearTimeout(timer.current);
    setDraft(null);
  };
  const change = (text: string) => {
    setDraft(text);
    clearTimeout(timer.current);
    // The rule this keystroke saw. An outside change can still be waiting in a suspended transition (no effect has run to cancel us),
    // so the write checks the current rule inside the URL update and skips itself, page reset included, when it moved.
    const seen = JSON.stringify(ruleFor(latest.current.model, column, "contains"));
    timer.current = setTimeout(() => {
      written.current = text.trim() === "" ? "" : text;
      latest.current.setModel((prev) =>
        JSON.stringify(ruleFor(prev, column, "contains")) === seen
          ? withRule(prev, column, "contains", text.trim() === "" ? undefined : text)
          : prev,
      );
      setDraft(null);
    }, delay);
  };
  // The write above is for the column of that keystroke: a new column drops it (the cleanup clears the timer).
  const [draftColumn, setDraftColumn] = useState(column);
  if (draftColumn !== column) {
    setDraftColumn(column);
    setDraft(null);
  }
  useEffect(() => {
    written.current = null;
    return () => clearTimeout(timer.current);
  }, [column]);
  // Reset (Clear filters too) drops the draft and the pending write, even when the URL text did not change.
  const [seenResets, setSeenResets] = useState(filters.resets);
  if (seenResets !== filters.resets) {
    setSeenResets(filters.resets);
    setDraft(null);
  }
  useEffect(() => () => clearTimeout(timer.current), [filters.resets]);
  useEffect(() => {
    if (written.current !== storedText) cancel();
    written.current = null;
  }, [storedText]);

  return { value: draft ?? storedText, change, cancel };
}
