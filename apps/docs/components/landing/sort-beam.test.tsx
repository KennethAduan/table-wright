import { act, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SortBeam } from "./sort-beam";

const url = vi.hoisted(() => ({ search: "sort=title.asc" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(url.search) }));

const box = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;

/** The boxes jsdom cannot lay out, by `data-r`. A test moves them, then fires the scroll that would have moved them. */
const rects: Record<string, DOMRect> = {};
const reset = () =>
  Object.assign(rects, {
    frame: box(0, 0, 800, 600),
    tscroll: box(0, 100, 400, 300), // the table's scroller
    th: box(100, 110, 80, 30),
    uscroll: box(20, 20, 300, 30), // the address bar's scroller
    token: box(60, 20, 90, 30),
  });

function Harness() {
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div ref={frame} data-r="frame" style={{ position: "relative", overflow: "hidden" }}>
      <div data-tw-panel="base">
        <div data-r="tscroll" data-testid="tscroll" style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th aria-sort="ascending" data-r="th">
                  Title
                </th>
              </tr>
            </thead>
          </table>
        </div>
      </div>
      <div data-r="uscroll" data-testid="uscroll" style={{ overflowX: "auto" }}>
        <span data-url-token="sort" data-r="token">
          sort=title.asc
        </span>
      </div>
      <SortBeam frame={frame} />
    </div>
  );
}

const beam = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-sort-beam]");
const startDot = (c: HTMLElement) => beam(c)!.querySelector<HTMLElement>("span")!;

beforeEach(() => {
  reset();
  url.search = "sort=title.asc";
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return rects[this.getAttribute("data-r") ?? ""] ?? box(0, 0, 0, 0);
  });
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => vi.restoreAllMocks());

describe("SortBeam", () => {
  it("follows the sorted header when the table scrolls sideways", () => {
    const { container, getByTestId } = render(<Harness />);
    expect(startDot(container).style.left).toBe("136px"); // 100 + 40 - 4
    rects.th = box(200, 110, 80, 30);
    act(() => void fireEvent.scroll(getByTestId("tscroll")));
    expect(startDot(container).style.left).toBe("236px");
  });

  it("follows the address token when the address bar scrolls sideways", () => {
    const { container, getByTestId } = render(<Harness />);
    const end = () => [...beam(container)!.querySelectorAll<HTMLElement>("span")].at(-1)!.style.left;
    expect(end()).toBe("101px"); // 60 + 45 - 4
    rects.token = box(10, 20, 90, 30);
    act(() => void fireEvent.scroll(getByTestId("uscroll")));
    expect(end()).toBe("51px");
  });

  it("hides when the header scrolls out of the table, and comes back when it scrolls in", () => {
    const { container, getByTestId } = render(<Harness />);
    expect(beam(container)).not.toHaveClass("invisible");
    rects.th = box(450, 110, 80, 30);
    act(() => void fireEvent.scroll(getByTestId("tscroll")));
    expect(beam(container)).toHaveClass("invisible");
    rects.th = box(100, 110, 80, 30);
    act(() => void fireEvent.scroll(getByTestId("tscroll")));
    expect(beam(container)).not.toHaveClass("invisible");
  });

  it("hides when the token scrolls out of the address bar", () => {
    const { container, getByTestId } = render(<Harness />);
    rects.token = box(400, 20, 90, 30);
    act(() => void fireEvent.scroll(getByTestId("uscroll")));
    expect(beam(container)).toHaveClass("invisible");
  });

  it("re-measures on window resize", () => {
    const { container } = render(<Harness />);
    rects.th = box(150, 110, 80, 30);
    act(() => void fireEvent(window, new Event("resize")));
    expect(startDot(container).style.left).toBe("186px");
  });

  it("shows the resting connector, without the draw animation, on a link that is already sorted", () => {
    const { container } = render(<Harness />);
    expect(beam(container)).toBeInTheDocument();
    expect(container.querySelector(".tw-seg, .tw-settle")).toBeNull();
  });

  it("draws once for a sort made after load, and does not replay it when hidden and shown again", () => {
    url.search = "";
    const { container, rerender, getByTestId } = render(<Harness />);
    expect(beam(container)).toBeNull();
    url.search = "sort=title.asc";
    rerender(<Harness />);
    const drawn = container.querySelector(".tw-settle");
    expect(drawn).not.toBeNull();
    expect(container.querySelector(".tw-seg")).not.toBeNull();
    rects.th = box(450, 110, 80, 30);
    act(() => void fireEvent.scroll(getByTestId("tscroll")));
    rects.th = box(100, 110, 80, 30);
    act(() => void fireEvent.scroll(getByTestId("tscroll")));
    expect(container.querySelector(".tw-settle")).toBe(drawn);
  });
});
