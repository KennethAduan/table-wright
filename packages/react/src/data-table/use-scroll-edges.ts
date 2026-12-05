import { useEffect, useRef, useState } from "react";

/**
 * Tells which sides of a horizontally scrolling element still have content past the edge, so the UI can show a cue.
 * Attach `ref` to the element that scrolls. `start` and `end` are logical (the left side in LTR, the right side in RTL), because `scrollLeft` is measured from the start edge.
 */
export function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      const left = Math.abs(element.scrollLeft);
      const next = { start: left > 1, end: left < element.scrollWidth - element.clientWidth - 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    // The element resizes with the window; the table inside resizes when columns, rows or fonts change.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(element);
    const table = element.querySelector("table");
    if (table) observer?.observe(table);
    return () => {
      element.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);
  return { ref, ...edges };
}
