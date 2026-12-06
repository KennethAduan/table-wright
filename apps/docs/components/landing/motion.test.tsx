import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoFrameSkeleton } from "./demo-skeleton";
import { BlurWords, FeatureCell, MotionProvider, Press, Reveal, Tile } from "./motion";
import { MOTION_GATE } from "./motion-gate";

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
    expect(css).toMatch(/html\.tw-motion \[data-reveal\] \{[^}]*opacity: 0/);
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

describe("hover under reduced motion", () => {
  it("drops to rest at once when the setting turns on mid-hover", async () => {
    const media = setReduced(false);
    render(
      <MotionProvider>
        <Press>
          <a href="/x">Go</a>
        </Press>
      </MotionProvider>,
    );
    const box = screen.getByText("Go").parentElement!;
    fireEvent.pointerEnter(box, { pointerType: "mouse" });
    await waitFor(() => expect(box.style.transform).toMatch(/scale\(1\.0[1-9]/));
    media.matches = true;
    act(() => listeners.forEach((fn) => fn()));
    await waitFor(() => expect(box.style.transform).toMatch(/^(none)?$/), { timeout: 150 });
  });
});

describe("reduced motion", () => {
  const run = (ui: React.ReactNode) => render(<MotionProvider>{ui}</MotionProvider>);

  it("moves a block to its final state at once, with no rise", async () => {
    setReduced(true);
    run(<Reveal on="load">Block</Reveal>);
    const el = screen.getByText("Block");
    await waitFor(() => expect(el.style.opacity).toBe("1"));
    expect(el.style.transform).toMatch(/^(none)?$/);
  });

  it("shows every headline word, with no blur left", async () => {
    setReduced(true);
    run(<BlurWords lines={lines} />);
    const word = screen.getByText("Copy");
    await waitFor(() => expect(word.style.opacity).toBe("1"));
    expect(word.style.filter).not.toMatch(/blur\((?!0)/);
  });

  it("keeps no start state of its own: the gate class in CSS hides it, so removing the gate shows it", () => {
    setReduced(false);
    run(<Reveal on="view">Block</Reveal>);
    expect(screen.getByText("Block").style.opacity).toBe("");
  });

  it("pins every hidden start state to its final state in CSS", async () => {
    const { readFileSync } = await import("node:fs");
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
