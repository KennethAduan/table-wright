"use client";

import { useEffect, useRef, useState } from "react";

/** Copies text and keeps the outcome, so the UI can confirm it or, when the browser blocks the clipboard, ask the visitor to copy by hand. */
export function useCopy(getText: () => string) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(getText());
      setStatus("copied");
      timer.current = setTimeout(() => setStatus("idle"), 1800);
    } catch {
      setStatus("failed");
    }
  }
  return { status, copy };
}
