import { act, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoFrameSkeleton } from "./demo-skeleton";
import { BlurWords, FeatureCell, MotionProvider, Press, Reveal, Tile } from "./motion";
import { MOTION_GATE } from "./motion-gate";

// jsdom has no Web Animations: record what the landing asks `motion/mini` to play, finish it by hand, and fire view
// triggers by hand.
const cancel = vi.fn();
const finishers: (() => void)[] = [];
const finishAll = async () => {
  finishers.splice(0).forEach((f) => f());
  await act(async () => {});
};
const views: (() => void)[] = [];
vi.mock("motion/mini", () => ({
  animate: vi.fn(() => ({ cancel, finished: new Promise<void>((resolve) => finishers.push(resolve)) })),
}));
vi.mock("motion", () => ({
  inView: vi.fn((_el: Element, onStart: () => void) => {
    views.push(onStart);
    // Unsubscribing removes the trigger, so an unmounted test's callback can never fire in a later test.
    return () => views.splice(views.indexOf(onStart) >>> 0, 1);
  }),
}));

const matchMedia = window.matchMedia;
let listeners: (() => void)[] = [];
/** Pretend the visitor asked for less motion (or not). Returns the stub, so a test can flip it later. */
function setReduced(reduced: boolean) {
  const media = {
    matches: reduced,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: (_: string, fn: () => void) => (listeners = listeners.filter((l) => l !== fn)),
  };
  window.matchMedia = (() => media) as unknown as typeof window.matchMedia;
  return media;
}
afterEach(() => {
  window.matchMedia = matchMedia;
  listeners = [];
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-tw-ready");
  vi.useRealTimers();
});

const lines = [{ text: "Copy a data table in." }, { text: "Own every line.", className: "text-brand" }];

describe("server HTML", () => {
  it("carries the headline as real text", () => {
    const html = renderToString(
      <h1>
        <BlurWords stacked lines={lines} />
      </h1>,
    );
    expect(html.replace(/<[^>]+>/g, "")).toBe("Copy a data table in.Own every line.");
  });

  it("has no hidden start state: a slow or failed hydration, print and reader mode all see the final page", () => {
    const html = renderToString(
      <>
        <BlurWords stacked lines={lines} />
        <Reveal on="load">Install</Reveal>
        <Reveal>Later</Reveal>
        <Tile>Tile</Tile>
        <FeatureCell icon={<i />} title="Title">
          Body
        </FeatureCell>
      </>,
    );
    expect(html).not.toMatch(/opacity|filter|transform/);
    expect(html).toContain("data-reveal");
  });
});

describe("the motion gate", () => {
  const run = (reduced: boolean) => {
    setReduced(reduced);
    new Function(MOTION_GATE)();
  };
  const gated = () => document.documentElement.classList.contains("tw-motion");

  it("hides the start states only when script will animate them", () => {
    run(false);
    expect(gated()).toBe(true);
  });

  it("leaves everything visible under reduced motion", () => {
    run(true);
    expect(gated()).toBe(false);
  });

  it("leaves everything visible in a browser without Web Animations", () => {
    const animate = Element.prototype.animate;
    // @ts-expect-error simulating a browser without Web Animations
    delete Element.prototype.animate;
    try {
      run(false);
      expect(gated()).toBe(false);
    } finally {
      Element.prototype.animate = animate;
    }
  });

  it("drops the gate after 2.5s when hydration has not happened", () => {
    vi.useFakeTimers();
    run(false);
    vi.advanceTimersByTime(2400);
    expect(gated()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(gated()).toBe(false);
  });

  it("keeps the gate once the page has hydrated, so later sections still reveal on scroll", () => {
    vi.useFakeTimers();
    run(false);
    render(<MotionProvider>x</MotionProvider>);
    vi.advanceTimersByTime(5000);
    expect(gated()).toBe(true);
  });

  it("hides in CSS only under the gate, and shows the final state for print and for focus inside a section", () => {
    const css = readFileSync("app/global.css", "utf8");
    expect(css).toMatch(/html\.tw-motion \[data-reveal\]:not\(\[data-revealed\]\) \{[^}]*opacity: 0/);
    expect(css).toMatch(/@media print \{\s*\[data-reveal\] \{[^}]*opacity: 1 !important/);
    expect(css).toMatch(/section:focus-within \[data-reveal\] \{[^}]*opacity: 1 !important/);
  });
});

describe("Press", () => {
  it("adds no tab stop: the link inside is the only focusable thing", () => {
    const { container } = render(
      <MotionProvider>
        <Press>
          <a href="/x">Go</a>
        </Press>
      </MotionProvider>,
    );
    expect(container.querySelectorAll("[tabindex='0']")).toHaveLength(0);
  });
});

describe("hover and press", () => {
  it("are CSS scale transitions, on motion-safe only, so reduced motion gets none", () => {
    const { container } = render(
      <MotionProvider>
        <Press>
          <a href="/x">Go</a>
        </Press>
        <Tile>Tile</Tile>
      </MotionProvider>,
    );
    for (const el of container.querySelectorAll("div")) {
      const scales = el.className.split(" ").filter((c) => /scale|transition/.test(c));
      expect(scales.length).toBeGreaterThan(0);
      expect(scales.every((c) => c.startsWith("motion-safe:"))).toBe(true);
    }
  });
});

describe("reveals", () => {
  const run = (ui: React.ReactNode) => render(<MotionProvider>{ui}</MotionProvider>);
  const animate = async () => vi.mocked((await import("motion/mini")).animate);
  afterEach(async () => {
    (await animate()).mockClear();
    cancel.mockClear();
    finishers.length = 0;
    views.length = 0;
  });

  it("plays a load reveal to opacity 1 and no transform, once", async () => {
    setReduced(false);
    run(<Reveal on="load" delay={0.5}>Block</Reveal>);
    expect(await animate()).toHaveBeenCalledTimes(1);
    expect(await animate()).toHaveBeenCalledWith(
      screen.getByText("Block"),
      { opacity: 1, transform: "none" },
      expect.objectContaining({ duration: 0.6, delay: 0.5 }),
    );
  });

  it("waits for the view trigger, then plays", async () => {
    setReduced(false);
    run(<Tile>Tile</Tile>);
    expect(await animate()).not.toHaveBeenCalled();
    act(() => [...views].forEach((fn) => fn()));
    expect(await animate()).toHaveBeenCalledTimes(1);
  });

  it("staggers headline words 0.07s apart and clears the blur", async () => {
    setReduced(false);
    run(<BlurWords lines={lines} delay={0.1} />);
    const calls = (await animate()).mock.calls;
    expect(calls).toHaveLength(8);
    expect(calls[0]![1]).toEqual({ opacity: 1, transform: "none", filter: "none" });
    expect(calls[1]![2]).toMatchObject({ delay: 0.1 + 0.07 });
  });

  it("does not animate at all under reduced motion: the final state comes from CSS", async () => {
    setReduced(true);
    run(
      <>
        <Reveal on="load">Block</Reveal>
        <BlurWords lines={lines} />
        <Tile>Tile</Tile>
      </>,
    );
    act(() => [...views].forEach((fn) => fn()));
    expect(await animate()).not.toHaveBeenCalled();
  });

  it("settles a running reveal at once when reduced motion turns on mid-way", () => {
    const media = setReduced(false);
    run(<Reveal on="load">Block</Reveal>);
    expect(cancel).not.toHaveBeenCalled();
    media.matches = true;
    act(() => listeners.forEach((fn) => fn()));
    expect(cancel).toHaveBeenCalled();
    expect(screen.getByText("Block")).toHaveAttribute("data-revealed");
  });

  it("marks a finished reveal as revealed, so the gate never hides it again", async () => {
    setReduced(false);
    run(<Reveal on="load">Block</Reveal>);
    expect(screen.getByText("Block")).not.toHaveAttribute("data-revealed");
    await finishAll();
    expect(screen.getByText("Block")).toHaveAttribute("data-revealed");
  });

  it("keeps a reveal settled under reduced motion visible when the setting turns off again", async () => {
    const media = setReduced(true);
    run(<Tile>Tile</Tile>);
    expect(screen.getByText("Tile")).toHaveAttribute("data-revealed");
    media.matches = false;
    act(() => listeners.forEach((fn) => fn()));
    expect(screen.getByText("Tile")).toHaveAttribute("data-revealed");
    expect(await animate()).not.toHaveBeenCalled();
  });

  it("shows replacement targets at once after the reveal has played", async () => {
    setReduced(false);
    const { rerender } = run(<Reveal on="load">Block</Reveal>);
    await finishAll();
    rerender(
      <MotionProvider>
        <Reveal on="load" as="p">
          Block
        </Reveal>
      </MotionProvider>,
    );
    expect(screen.getByText("Block").tagName).toBe("P");
    expect(screen.getByText("Block")).toHaveAttribute("data-revealed");
  });

  it("shows a reveal at once, without throwing, in a browser without Web Animations", async () => {
    setReduced(false);
    const animateFn = Element.prototype.animate;
    // @ts-expect-error simulating a browser without Web Animations
    delete Element.prototype.animate;
    try {
      run(<Reveal on="load">Block</Reveal>);
      expect(await animate()).not.toHaveBeenCalled();
      expect(screen.getByText("Block")).toHaveAttribute("data-revealed");
    } finally {
      Element.prototype.animate = animateFn;
    }
  });

  it("shows replacement headline words at once after the reveal has played, even when the text is regrouped", async () => {
    setReduced(false);
    const { container, rerender } = run(<BlurWords lines={[{ text: "A\nB" }]} />);
    await finishAll();
    rerender(
      <MotionProvider>
        <BlurWords lines={[{ text: "A" }, { text: "B" }]} />
      </MotionProvider>,
    );
    const words = container.querySelectorAll('[data-reveal="blur"]');
    expect(words).toHaveLength(2);
    words.forEach((w) => expect(w).toHaveAttribute("data-revealed"));
  });

  it("does not animate when hydrating for a visitor who already asked for less motion", async () => {
    setReduced(true);
    const ui = <Reveal on="load">Block</Reveal>;
    const host = document.createElement("div");
    host.innerHTML = renderToString(ui);
    document.body.append(host);
    await act(async () => void hydrateRoot(host, ui));
    expect(await animate()).not.toHaveBeenCalled();
    expect(host.querySelector("[data-reveal]")).toHaveAttribute("data-revealed");
    host.remove();
  });

  it("still plays the entrance after a Strict Mode re-run: teardown cancels, it does not settle", async () => {
    setReduced(false);
    render(
      <StrictMode>
        <Reveal on="load">Block</Reveal>
      </StrictMode>,
    );
    expect(await animate()).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Block")).not.toHaveAttribute("data-revealed");
  });

  it("keeps no start state of its own: the gate class in CSS hides it, so removing the gate shows it", () => {
    setReduced(false);
    run(<Reveal on="view">Block</Reveal>);
    expect(screen.getByText("Block").style.opacity).toBe("");
  });

  it("pins every hidden start state to its final state in CSS", async () => {
    const css = readFileSync("app/global.css", "utf8");
    const rule = css.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\[data-reveal\] \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/opacity: 1 !important/);
    expect(rule).toMatch(/transform: none !important/);
    expect(rule).toMatch(/filter: none !important/);
  });
});

describe("anchor targets", () => {
  it("sit under the sticky header: both copies of #live-checks keep the same scroll margin", () => {
    const { container } = render(<DemoFrameSkeleton />);
    expect(container.querySelector("#live-checks")).toHaveClass("scroll-mt-20");
  });
});
