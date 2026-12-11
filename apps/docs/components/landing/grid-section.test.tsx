import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { GridSection } from "./grid-section";
import { LazyGrid } from "./lazy-grid";

const imported = vi.fn();
vi.mock("@/components/demo/grid-demo", () => {
  imported();
  return { GridDemo: () => <div>the live grid</div> };
});

const observers: { notify: IntersectionObserverCallback; margin?: string; watched: Element[] }[] = [];

afterEach(() => vi.unstubAllGlobals());

it("renders its heading and links, and imports the grid only when the section is near the viewport", async () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      watched: Element[] = [];
      constructor(notify: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        observers.push({ notify, margin: options?.rootMargin, watched: this.watched });
      }
      observe(el: Element) {
        this.watched.push(el);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  render(<GridSection />);
  expect(screen.getByRole("region", { name: "Need to edit? Use the Data Grid" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Install the Data Grid" })).toHaveAttribute("href", "/docs/data-grid#install");
  expect(screen.getByRole("link", { name: "Key map" })).toHaveAttribute("href", "/docs/data-grid/accessibility#keys");

  // The reveals observe too; the grid's observer is the one that looks ahead of the viewport.
  const near = observers.find((o) => o.margin === "400px 0px")!;
  const enter = (isIntersecting: boolean) =>
    act(async () => near.notify([{ isIntersecting, target: near.watched[0]! } as IntersectionObserverEntry], {} as IntersectionObserver));

  await enter(false);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(imported).not.toHaveBeenCalled();

  await enter(true);
  expect(await screen.findByText("the live grid")).toBeInTheDocument();
  expect(imported).toHaveBeenCalledTimes(1);
});

it("loads the grid at once where there is no IntersectionObserver", async () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  render(<LazyGrid />);
  expect(await screen.findByText("the live grid")).toBeInTheDocument();
});

it("serves a silent placeholder and, without JavaScript, a link to the docs", () => {
  const html = renderToString(<LazyGrid />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toMatch(/Loading|role="status"/);
  expect(html).toMatch(/<noscript>.*needs JavaScript.*href="\/docs\/data-grid".*<\/noscript>/);
});
