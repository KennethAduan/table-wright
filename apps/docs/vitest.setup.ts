import "@testing-library/jest-dom/vitest";

// jsdom lacks these; the Radix and Base UI selects and the React Aria calendar call them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// The landing's motion and Lenis read the reduced-motion setting and watch elements scroll into view.
window.matchMedia ??= (media: string) =>
  ({
    matches: false,
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList;
// jsdom has no Web Animations; the landing reveals (motion/mini) call element.animate.
Element.prototype.animate ??= function () {
  return { finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {}, commitStyles() {}, currentTime: 0, playbackRate: 1 } as unknown as Animation;
};
globalThis.IntersectionObserver ??= class {
  root = null;
  rootMargin = "";
  thresholds = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;
