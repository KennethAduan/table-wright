"use client";

import { inView } from "motion";
import { animate } from "motion/mini";
import { Fragment, useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";

/**
 * Landing motion, built on `motion/mini` (Web Animations, no React layer) and CSS.
 *
 * The server HTML is fully visible. The hidden start state of every `[data-reveal]` lives in CSS, under the `tw-motion`
 * class that `motion-gate.ts` sets on <html> before first paint, and only when script will animate. `useReveal` animates
 * from that CSS state to the final one. No script, print, reader mode, a failed hydration (the gate drops after 2.5s)
 * and reduced motion never see a hidden start state.
 *
 * Hover and press are CSS transitions on the `scale` and `rotate` properties, so they never fight a reveal's
 * `transform`. Reduced motion: `useReveal` does not animate (and settles at once if the setting turns on mid-way),
 * the hover and press utilities are `motion-safe:` only, and `global.css` pins `[data-reveal]` to its final state.
 * Blur never runs.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** True when the visitor asked for less motion. False on the server, so the first client render matches the HTML. */
export function useReduced() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export function MotionProvider({ children }: { children: ReactNode }) {
  // Hydrated: the gate script in the layout stops its 2.5s countdown and keeps the start states for scroll reveals.
  useEffect(() => document.documentElement.setAttribute("data-tw-ready", ""), []);
  return children;
}

/**
 * Plays the reveal on `ref` (or on each of its `[data-reveal="blur"]` words, staggered 0.07s, clearing the blur) from
 * the CSS start state: on mount for `load`, once when `amount` of it is in view for `view`. Only opacity, transform and
 * filter move. A finished reveal sets `data-revealed`, which `global.css` keeps at the final state, so it never hides
 * again. Reduced motion (read live, so hydration with the server's `false` does not animate) settles every target at
 * once, mid-way too. Teardown cancels rather than completes, so a Strict Mode re-run still plays the entrance.
 * `targetsKey` re-runs it when the targets are replaced (a new `as` or new words); a played reveal shows them at once.
 */
function useReveal(
  ref: RefObject<HTMLElement | null>,
  on: "load" | "view",
  amount: number,
  delay: number,
  targetsKey: string,
  words = false,
) {
  const reduce = useReduced();
  const played = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const targets = words ? [...el.querySelectorAll<HTMLElement>('[data-reveal="blur"]')] : [el];
    const settle = () => targets.forEach((t) => t.setAttribute("data-revealed", ""));
    // No Web Animations or IntersectionObserver (old or locked-down browsers): show the final state rather than throw.
    const unsupported = typeof el.animate !== "function" || typeof IntersectionObserver === "undefined";
    if (played.current || reduce || unsupported || window.matchMedia(query).matches) return (played.current = true), settle();
    const to = words ? { opacity: 1, transform: "none", filter: "none" } : { opacity: 1, transform: "none" };
    let live = true;
    let running: { cancel(): void; finished: Promise<unknown> }[] = [];
    const play = () => {
      running = targets.map((t, i) => animate(t, to, { duration: words ? 0.7 : 0.6, delay: delay + (words ? i * 0.07 : 0), ease: EASE }));
      Promise.all(running.map((a) => a.finished)).then(() => live && ((played.current = true), settle()), () => {});
    };
    let stop: (() => void) | undefined;
    if (on === "load") play();
    else stop = inView(el, () => (play(), stop?.()), { amount });
    return () => {
      live = false;
      stop?.();
      running.forEach((a) => a.cancel());
    };
  }, [ref, reduce, on, amount, delay, targetsKey, words]);
}

/**
 * Fades and rises into place. `on="load"` plays once on hydration (the hero); `on="view"` plays once when 20% of it
 * has scrolled into view. Opacity and a few pixels of transform only, so nothing shifts layout. `y` is the start
 * offset, read by the CSS gate through `--tw-y`.
 */
export function Reveal({
  as: Tag = "div",
  on = "view",
  delay = 0,
  y = 14,
  className,
  children,
}: {
  as?: "div" | "li" | "header" | "p";
  on?: "load" | "view";
  delay?: number;
  y?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, on, 0.2, delay, Tag);
  const El = Tag as "div";
  return (
    <El ref={ref} data-reveal className={className} style={y === 14 ? undefined : ({ "--tw-y": `${y}px` } as CSSProperties)}>
      {children}
    </El>
  );
}

/**
 * Headline words that resolve from blur as they rise, one after another (the React Bits "Blur Text" idea). Each line
 * is a block when `stacked`. The text is real text in the server HTML.
 */
export function BlurWords({
  lines,
  on = "load",
  delay = 0,
  stacked = false,
}: {
  lines: { text: string; className?: string }[];
  on?: "load" | "view";
  delay?: number;
  stacked?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useReveal(ref, on, 0.6, delay, JSON.stringify(lines.map((l) => l.text)), true);
  return (
    // A real box, not `display: contents`: the view trigger needs one to observe.
    <span ref={ref} className={stacked ? "block" : undefined}>
      {lines.map(({ text, className }, line) => (
        <Fragment key={text}>
          <span className={stacked ? `block ${className ?? ""}`.trim() : className}>
            {text.split(" ").map((w, i, all) => (
              <Fragment key={`${w}-${i}`}>
                <span data-reveal="blur" className="inline-block">
                  {w}
                </span>
                {i < all.length - 1 && " "}
              </Fragment>
            ))}
          </span>
          {!stacked && line < lines.length - 1 && " "}
        </Fragment>
      ))}
    </span>
  );
}

/** A small scale on hover and press. It grows, never slides, so the pointer stays on the target. Not a tab stop: the link inside is the real one. */
export function Press({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`motion-safe:transition-[scale] motion-safe:duration-200 motion-safe:hover:scale-[1.03] motion-safe:active:scale-[0.97] ${className ?? ""}`.trim()}>
      {children}
    </div>
  );
}

/** A bento tile: it rises in once on scroll, then grows 1% under the pointer. */
export function Tile({ delay = 0, className, children }: { delay?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, "view", 0.2, delay, "tile");
  return (
    <div
      ref={ref}
      data-reveal="tile"
      className={`motion-safe:transition-[scale] motion-safe:duration-200 motion-safe:hover:scale-[1.01] ${className ?? ""}`.trim()}
    >
      {children}
    </div>
  );
}

/** One cell of the feature grid. The cell keeps its fill; only its content fades in, and the icon turns on hover. */
export function FeatureCell({
  delay = 0,
  icon,
  title,
  children,
}: {
  delay?: number;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, "view", 0.3, delay, "cell");
  return (
    <div ref={ref} data-reveal className="group">
      <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-balance">
        <span className="inline-flex motion-safe:transition-[scale,rotate] motion-safe:duration-200 motion-safe:group-hover:scale-[1.18] motion-safe:group-hover:-rotate-8">
          {icon}
        </span>
        {title}
      </h3>
      <p className="mt-3 text-base text-pretty text-muted-foreground">{children}</p>
    </div>
  );
}
