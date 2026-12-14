import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderPaper } from "./header-paper";

const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top }) as DOMRect;

let queued: FrameRequestCallback[] = [];
let header: HTMLElement;
let paper: HTMLElement;
beforeEach(() => {
  queued = [];
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => queued.push(fn));
  document.body.innerHTML = '<header id="nd-nav"><nav></nav></header><section class="tw-paper"></section>';
  header = document.getElementById("nd-nav")!;
  paper = document.querySelector<HTMLElement>(".tw-paper")!;
  // The pill's row: 12px inset, 56px high, so its middle is at 40px (and moves with the root font size).
  header.querySelector("nav")!.getBoundingClientRect = () => rect(12, 68);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function scrollTo(top: number, bottom: number) {
  paper.getBoundingClientRect = () => rect(top, bottom);
  window.dispatchEvent(new Event("scroll"));
  queued.splice(0).forEach((fn) => fn(0));
}

describe("HeaderPaper", () => {
  it("marks the header only while the paper is under the pill, and clears it on unmount", () => {
    paper.getBoundingClientRect = () => rect(600, 1200);
    const { unmount } = render(<HeaderPaper />);
    expect(header).not.toHaveAttribute("data-paper");
    scrollTo(20, 620);
    expect(header).toHaveAttribute("data-paper");
    scrollTo(-700, 30);
    expect(header).not.toHaveAttribute("data-paper");
    scrollTo(-100, 500);
    unmount();
    expect(header).not.toHaveAttribute("data-paper");
  });

  it("does nothing when the page has no paper", () => {
    paper.remove();
    expect(() => render(<HeaderPaper />)).not.toThrow();
    expect(header).not.toHaveAttribute("data-paper");
  });
});
