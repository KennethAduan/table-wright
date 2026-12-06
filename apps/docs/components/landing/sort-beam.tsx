"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

/** Points of the connector, in pixels inside the frame: header top -> lane above the header -> URL token. */
interface Route {
  x1: number;
  y1: number;
  yLane: number;
  x2: number;
  y2: number;
  /** Both ends are inside what the visitor can see; if not, the connector is hidden, not redrawn. */
  visible: boolean;
}

const SPEED = 0.9; // px per ms
const SORTED = 'th[aria-sort="ascending"], th[aria-sort="descending"]';

/** Whether the middle of `el` is inside every scrolling or clipping ancestor, up to the frame. */
function inView(el: Element, frame: HTMLElement) {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let a = el.parentElement; a; a = a.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(a);
    if (overflowX !== "visible" || overflowY !== "visible") {
      const b = a.getBoundingClientRect();
      if (cx < b.left || cx > b.right || cy < b.top || cy > b.bottom) return false;
    }
    if (a === frame) break;
  }
  return true;
}

/** The visible table panel's primary sorted header, and the sort token in the address bar. */
function measure(frame: HTMLElement): Route | null {
  const panel = [...frame.querySelectorAll("[data-tw-panel]")].find((el) => el.getClientRects().length > 0);
  const th = panel?.querySelector(SORTED);
  const token = frame.querySelector('[data-url-token="sort"]');
  if (!th || !token) return null;
  const f = frame.getBoundingClientRect();
  const a = th.getBoundingClientRect();
  const b = token.getBoundingClientRect();
  if (a.width === 0 || b.width === 0) return null;
  const y2 = b.bottom - f.top;
  const y1 = a.top - f.top;
  return {
    x1: a.left + a.width / 2 - f.left,
    y1,
    yLane: Math.max(y1 - 10, y2 + 4),
    x2: b.left + b.width / 2 - f.left,
    y2,
    visible: inView(th, frame) && inView(token, frame),
  };
}

const sameRoute = (a: Route | null, b: Route | null) =>
  a === b ||
  (!!a && !!b && a.visible === b.visible && (["x1", "y1", "yLane", "x2", "y2"] as const).every((k) => Math.abs(a[k] - b[k]) < 0.5));

const ms = (px: number) => Math.max(Math.round(px / SPEED), 1);
const timing = (delay: number, dur: number) => ({ "--delay": `${delay}ms`, "--dur": `${dur}ms` }) as CSSProperties;

/**
 * A connector from the sorted header to its `sort=` token in the address bar. After a real sort it draws once,
 * then stays as a quiet line; a shared link that already carries a sort shows it still. Decorative: the same
 * fact is in the header's `aria-sort` and the address text. Under reduced motion it never animates.
 */
export function SortBeam({ frame }: { frame: RefObject<HTMLElement | null> }) {
  const sort = useSearchParams().get("sort");
  const [route, setRoute] = useState<Route | null>(null);
  // The run number re-keys the segments, so the draw plays again.
  const [run, setRun] = useState(0);
  const lastSort = useRef(sort);
  const pending = useRef(false);

  useEffect(() => {
    if (lastSort.current === sort) return;
    // Only a sort the visitor makes after the page loaded draws; clearing it just removes the connector.
    pending.current = sort !== null;
    lastSort.current = sort;
  }, [sort]);

  useEffect(() => {
    const root = frame.current;
    if (!root) return;
    const update = () => {
      const next = measure(root);
      setRoute((prev) => (sameRoute(prev, next) ? prev : next));
      if (next && pending.current) {
        pending.current = false;
        setRun((n) => n + 1);
      }
    };
    update();
    // Either side can scroll sideways (the table, a long address): scroll does not bubble, so listen in the capture phase.
    root.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    // The header's `aria-sort` changes when the sort does; the frame resizes with the window and the base.
    const mutations = new MutationObserver(update);
    mutations.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-sort", "hidden", "data-tw-base"] });
    const resize = new ResizeObserver(update);
    resize.observe(root);
    return () => {
      root.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      mutations.disconnect();
      resize.disconnect();
    };
  }, [frame, sort]);

  if (!route || sort === null) return null;
  const { x1, y1, yLane, x2, y2, visible } = route;
  // A link that already carries a sort shows the line at rest; only a sort made on this page draws it.
  const draw = run > 0;
  const seg = (axis: "x" | "y") => (draw ? `tw-seg tw-seg-${axis}` : "");
  const d1 = ms(y1 - yLane);
  const d2 = ms(Math.abs(x2 - x1));
  const d3 = ms(yLane - y2);
  return (
    <div data-sort-beam aria-hidden className={`pointer-events-none absolute inset-0 z-20 overflow-hidden ${visible ? "" : "invisible"}`}>
      <div key={run} className={`${draw ? "tw-settle" : "opacity-55"} absolute inset-0 text-brand`} style={{ "--delay": `${d1 + d2 + d3}ms` } as CSSProperties}>
        <span className="absolute size-2 rounded-full bg-current" style={{ left: x1 - 4, top: y1 - 4 }} />
        <span
          className={`${seg("y")} absolute w-0.5 origin-bottom bg-current`}
          style={{ left: x1 - 1, top: yLane, height: y1 - yLane, ...timing(0, d1) }}
        />
        <span
          className={`${seg("x")} absolute h-0.5 bg-current ${x2 >= x1 ? "origin-left" : "origin-right"}`}
          style={{ left: Math.min(x1, x2) - 1, top: yLane - 1, width: Math.abs(x2 - x1) + 2, ...timing(d1, d2) }}
        />
        <span
          className={`${seg("y")} absolute w-0.5 origin-bottom bg-current`}
          style={{ left: x2 - 1, top: y2, height: yLane - y2, ...timing(d1 + d2, d3) }}
        />
        <span
          className={`${seg("y")} absolute size-2 origin-center rounded-full bg-current`}
          style={{ left: x2 - 4, top: y2 - 4, ...timing(d1 + d2 + d3, 120) }}
        />
      </div>
    </div>
  );
}
