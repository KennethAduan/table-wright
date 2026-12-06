import { render } from "@testing-library/react";
import Lenis from "lenis";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmoothScroll } from "./smooth-scroll";

vi.mock("lenis/dist/lenis.css", () => ({}));
vi.mock("lenis", () => ({ default: vi.fn(function Lenis() {}) }));

const matchMedia = window.matchMedia;
let listeners: (() => void)[] = [];
function setReduced(reduced: boolean) {
  const media = {
    matches: reduced,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: (_: string, fn: () => void) => (listeners = listeners.filter((l) => l !== fn)),
  };
  window.matchMedia = (() => media) as unknown as typeof window.matchMedia;
  return media;
}

const destroy = vi.fn();
const stop = vi.fn();
const start = vi.fn();
beforeEach(() => {
  listeners = [];
  vi.mocked(Lenis).mockClear();
  destroy.mockClear();
  stop.mockClear();
  start.mockClear();
  vi.mocked(Lenis).mockImplementation(function () {
    return { destroy, stop, start } as unknown as Lenis;
  } as never);
});
afterEach(() => {
  window.matchMedia = matchMedia;
  document.body.removeAttribute("data-scroll-locked");
  document.documentElement.style.removeProperty("overflow");
});

describe("SmoothScroll", () => {
  it("does not start Lenis when the visitor prefers reduced motion", () => {
    setReduced(true);
    render(<SmoothScroll />);
    expect(Lenis).not.toHaveBeenCalled();
  });

  it("starts Lenis with nested scrollers handled and its own anchor handling off, and destroys it on unmount", () => {
    setReduced(false);
    const { unmount } = render(<SmoothScroll />);
    expect(Lenis).toHaveBeenCalledTimes(1);
    expect(vi.mocked(Lenis).mock.calls[0]?.[0]).toMatchObject({ allowNestedScroll: true, autoRaf: true });
    expect(vi.mocked(Lenis).mock.calls[0]?.[0]?.anchors).toBeFalsy();
    unmount();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("keeps wheel scrolling native inside dialogs, menus and elements marked data-lenis-prevent", () => {
    setReduced(false);
    render(<SmoothScroll />);
    const { prevent } = vi.mocked(Lenis).mock.calls[0]![0]!;
    const inside = (html: string) => {
      document.body.innerHTML = html;
      return document.body.querySelector("span") as HTMLElement;
    };
    expect(prevent!(inside('<div role="dialog"><span></span></div>'))).toBe(true);
    expect(prevent!(inside('<div data-lenis-prevent><span></span></div>'))).toBe(true);
    expect(prevent!(inside("<div><span></span></div>"))).toBe(false);
  });

  it("destroys Lenis when the setting turns on, and starts it again when it turns off", () => {
    const media = setReduced(false);
    render(<SmoothScroll />);
    media.matches = true;
    listeners.forEach((fn) => fn());
    expect(destroy).toHaveBeenCalledTimes(1);
    media.matches = false;
    listeners.forEach((fn) => fn());
    expect(Lenis).toHaveBeenCalledTimes(2);
  });

  it("leaves shift+wheel to the browser, so tables and the URL bar scroll sideways", () => {
    setReduced(false);
    render(<SmoothScroll />);
    const { virtualScroll } = vi.mocked(Lenis).mock.calls[0]![0]!;
    const wheel = (shiftKey: boolean) => virtualScroll!({ deltaX: 0, deltaY: 100, event: { shiftKey } as WheelEvent });
    expect(wheel(true)).toBe(false);
    expect(wheel(false)).not.toBe(false);
  });

  describe("while a modal holds the scroll lock", () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve));

    it("stops Lenis for a Radix lock on the body, and starts it again after", async () => {
      setReduced(false);
      render(<SmoothScroll />);
      document.body.setAttribute("data-scroll-locked", "1");
      await tick();
      expect(stop).toHaveBeenCalledTimes(1);
      document.body.removeAttribute("data-scroll-locked");
      await tick();
      expect(start).toHaveBeenCalledTimes(1);
    });

    it("stops Lenis for a Base UI or React Aria lock (overflow hidden on the page)", async () => {
      setReduced(false);
      render(<SmoothScroll />);
      document.documentElement.style.overflow = "hidden";
      await tick();
      expect(stop).toHaveBeenCalledTimes(1);
      document.documentElement.style.removeProperty("overflow");
      await tick();
      expect(start).toHaveBeenCalledTimes(1);
    });

    it("stops at once when Lenis starts under an open modal", () => {
      document.body.setAttribute("data-scroll-locked", "1");
      setReduced(false);
      render(<SmoothScroll />);
      expect(stop).toHaveBeenCalledTimes(1);
    });
  });
});
