import { useEffect, useRef, useState } from "react";

/**
 * Text box state for a value that is committed later: typing shows the draft, `commit` runs `delay` ms after the last key
 * (or on blur), then the box shows `stored` again. Same pattern as `useSearchFilter`, for one input of a filter rule.
 * `snapshot` is read when typing starts and handed back to `commit`, so the commit can tell whether what the user edited moved meanwhile.
 */
export function useDebouncedText<S>(stored: string, commit: (text: string, seen: S) => void, snapshot: () => S, delay = 300) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seen = useRef<{ value: S } | null>(null);
  // The timer fires later: it must call the commit of the latest render.
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });

  const flush = (text: string) => {
    clearTimeout(timer.current);
    setDraft(null);
    const at = seen.current;
    seen.current = null;
    if (at) latest.current(text, at.value);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    value: draft ?? stored,
    change: (text: string) => {
      setDraft(text);
      seen.current ??= { value: snapshot() };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flush(text), delay);
    },
    // A draft that was never typed has nothing to commit.
    blur: () => draft !== null && flush(draft),
  };
}
