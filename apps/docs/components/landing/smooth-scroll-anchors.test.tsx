import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import Lenis from "lenis";
import Link from "next/link";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmoothScroll } from "./smooth-scroll";

vi.mock("lenis/dist/lenis.css", () => ({}));

// The real Lenis, with its scrollTo spied: one handler of ours owns in-page links, Lenis' own anchors are off.
describe("in-page links", () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    scrollTo = vi.spyOn(Lenis.prototype, "scrollTo").mockImplementation(() => {});
    history.replaceState(null, "", "/");
    render(
      <>
        <SmoothScroll />
        <a href="#main-content" data-native-anchor>
          Skip to content
        </a>
        <a href="#live-checks">All live checks</a>
        <a href="#nowhere">Dead link</a>
        <Link href="/#live-checks">Home live checks</Link>
        <a href="https://example.com/#live-checks">Elsewhere</a>
        <div id="main-content" className="scroll-mt-20" />
        <div id="live-checks" className="scroll-mt-20" />
      </>,
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  /** Click and report whether the browser's own navigation was cancelled. */
  function click(name: string, init: MouseEventInit = {}) {
    const el = screen.getByText(name);
    const event = createEvent.click(el, { bubbles: true, cancelable: true, ...init });
    fireEvent(el, event);
    return event.defaultPrevented;
  }

  it("scroll through Lenis to the target, once, and take over from the browser", () => {
    expect(click("All live checks")).toBe(true);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.calls[0]![0]).toBe(document.getElementById("live-checks"));
  });

  it("put the hash in the URL and move focus to the target", () => {
    click("All live checks");
    expect(location.hash).toBe("#live-checks");
    expect(document.activeElement).toBe(document.getElementById("live-checks"));
  });

  it("also handle a link to this same page", () => {
    expect(click("Home live checks")).toBe(true);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("leave the skip link to the browser, entirely", () => {
    expect(click("Skip to content")).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each([
    ["ctrl", { ctrlKey: true }],
    ["meta", { metaKey: true }],
    ["shift", { shiftKey: true }],
    ["alt", { altKey: true }],
    ["middle button", { button: 1 }],
  ])("leave a %s click to the browser", (_, init) => {
    expect(click("All live checks", init)).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(location.hash).toBe("");
  });

  it("leave a hash with no target, and other pages, to the browser", () => {
    expect(click("Dead link")).toBe(false);
    expect(click("Elsewhere")).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("leave links to other docs pages alone", () => {
    render(<Link href="/docs/installation#check-your-base">Find your base</Link>);
    expect(click("Find your base")).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
