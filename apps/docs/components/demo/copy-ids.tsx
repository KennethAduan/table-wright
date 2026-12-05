"use client";

import { useEffect, useRef, useState } from "react";

type CopyState = { status: "idle" | "copied" | "failed"; ids: string[] };

/** Copies a list of IDs and keeps the outcome, so the demo can say whether it worked. */
export function useCopyIds(getIds: () => string[]) {
  const [state, setState] = useState<CopyState>({ status: "idle", ids: [] });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const ids = getIds();
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(ids.join("\n"));
      setState({ status: "copied", ids });
      timer.current = setTimeout(() => setState({ status: "idle", ids: [] }), 2000);
    } catch {
      // Clipboard blocked (no permission, an insecure page, an in-app browser): leave the IDs on screen to copy by hand.
      setState({ status: "failed", ids });
    }
  }
  return { ...state, copy };
}

/**
 * The live region for `useCopyIds`. Mount it with the button, so the region exists before its text changes.
 * Success is announced to screen readers (the button keeps its name; only its icon changes); failure also shows the IDs as selectable text.
 */
export function CopyIdsStatus({ status, ids }: CopyState) {
  return (
    <span
      role="status"
      className={status === "failed" ? "w-full px-2 text-xs text-muted-foreground" : "sr-only"}
    >
      {status === "copied" && `Copied ${ids.length} ${ids.length === 1 ? "ID" : "IDs"}`}
      {status === "failed" && (
        <>
          Could not copy. Select the IDs to copy them yourself:{" "}
          <code className="font-mono text-foreground select-all">{ids.join(", ")}</code>
        </>
      )}
    </span>
  );
}
