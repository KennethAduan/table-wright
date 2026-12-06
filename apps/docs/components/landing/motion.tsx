"use client";

import { domAnimation, LazyMotion, MotionConfig, type Transition } from "motion/react";
import { div as MDiv, header as MHeader, li as MLi, p as MP, span as MSpan } from "motion/react-m";
import { Fragment, useEffect, useSyncExternalStore, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Landing motion, built on Motion's small `m` component inside `LazyMotion`.
 *
 * The server HTML is fully visible. The hidden start state of every `[data-reveal]` lives in CSS, under the `tw-motion`
 * class that `motion-gate.ts` sets on <html> before first paint, and only when script will animate. Components carry
 * no `initial`, so Motion reads its start from that CSS and animates to the final state. No script, print, reader
 * mode, a failed hydration (the gate drops after 2.5s) and reduced motion never see a hidden start state.
 *
 * Reduced motion: `MotionConfig reducedMotion="user"` drops transform animation, `useReduced` makes every transition
 * instant and switches hover and press off (and rests them at once if the setting turns on mid-hover), and `global.css`
 * pins `[data-reveal]` to its final state. Blur never runs.
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const SPRING: Transition = { type: "spring", stiffness: 420, damping: 26 };
const INSTANT: Transition = { duration: 0 };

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
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

// Named imports, never `import * as m`: a namespace read by key keeps every element and the Reorder helpers in the bundle.
type Tag = "div" | "li" | "header" | "p";
const TAGS: Record<Tag, ElementType> = { div: MDiv, li: MLi, header: MHeader, p: MP };

/**
 * Fades and rises into place. `on="load"` plays once on hydration (the hero); `on="view"` plays once when 20% of it
 * has scrolled into view. Opacity and a few pixels of transform only, so nothing shifts layout. `y` is the start
 * offset, read by the CSS gate through `--tw-y`.
 */
export function Reveal({
  as = "div",
  on = "view",
  delay = 0,
  y = 14,
  className,
  children,
}: {
  as?: Tag;
  on?: "load" | "view";
  delay?: number;
  y?: number;
  className?: string;
  children: ReactNode;
}) {
  const reduce = useReduced();
  const Tag = TAGS[as];
  const shown = { opacity: 1, y: 0 };
  const transition: Transition = reduce ? INSTANT : { duration: 0.6, delay, ease: EASE };
  return (
    <Tag
      data-reveal
      className={className}
      style={y === 14 ? undefined : ({ "--tw-y": `${y}px` } as CSSProperties)}
      {...(on === "load" ? { animate: shown } : { whileInView: shown, viewport: { once: true, amount: 0.2 } })}
      transition={transition}
    >
      {children}
    </Tag>
  );
}

/**
 * Headline words that resolve from blur as they rise, one after another (the React Bits "Blur Text" idea, written
 * on `m`). Each line is a block when `stacked`. The text is real text in the server HTML.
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
  const reduce = useReduced();
  const parent = { show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : delay } } };
  const word = { show: { opacity: 1, y: 0, filter: "blur(0px)", transition: reduce ? INSTANT : { duration: 0.7, ease: EASE } } };
  return (
    // A real box, not `display: contents`: the view trigger needs one to observe.
    <MSpan
      className={stacked ? "block" : undefined}
      variants={parent}
      {...(on === "load" ? { animate: "show" } : { whileInView: "show", viewport: { once: true, amount: 0.6 } })}
    >
      {lines.map(({ text, className }, line) => (
        <Fragment key={text}>
          <span className={stacked ? `block ${className ?? ""}`.trim() : className}>
            {text.split(" ").map((w, i, all) => (
              <Fragment key={`${w}-${i}`}>
                <MSpan data-reveal="blur" className="inline-block" variants={word}>
                  {w}
                </MSpan>
                {i < all.length - 1 && " "}
              </Fragment>
            ))}
          </span>
          {!stacked && line < lines.length - 1 && " "}
        </Fragment>
      ))}
    </MSpan>
  );
}

/**
 * A small spring on hover and press. It scales up on hover, never slides, so the pointer stays on the target.
 * `tabIndex={-1}`: Motion makes a `whileTap` element a tab stop otherwise, and the link inside is the real one.
 */
export function Press({ className, children }: { className?: string; children: ReactNode }) {
  const reduce = useReduced();
  return (
    <MDiv
      className={className}
      tabIndex={-1}
      whileHover={reduce ? undefined : { scale: 1.03 }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={reduce ? INSTANT : SPRING}
    >
      {children}
    </MDiv>
  );
}

/** A bento tile: it rises in once on scroll, then grows 1% under the pointer. */
export function Tile({ delay = 0, className, children }: { delay?: number; className?: string; children: ReactNode }) {
  const reduce = useReduced();
  return (
    <MDiv
      data-reveal="tile"
      className={className}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      whileHover={reduce ? undefined : { scale: 1.01, transition: SPRING }}
      transition={reduce ? INSTANT : { duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </MDiv>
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
  const reduce = useReduced();
  return (
    <MDiv
      data-reveal
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      whileHover="hover"
      transition={reduce ? INSTANT : { duration: 0.6, delay, ease: EASE }}
    >
      <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-balance">
        <MSpan
          className="inline-flex"
          variants={{ hover: { scale: reduce ? 1 : 1.18, rotate: reduce ? 0 : -8 } }}
          transition={reduce ? INSTANT : SPRING}
        >
          {icon}
        </MSpan>
        {title}
      </h3>
      <p className="mt-3 text-base text-pretty text-muted-foreground">{children}</p>
    </MDiv>
  );
}
