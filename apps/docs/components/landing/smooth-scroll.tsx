"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

/** Wheel events inside these keep scrolling natively (dialogs, drawers, menus, listboxes). Add `data-lenis-prevent` for others. */
const NATIVE = '[role="dialog"], [data-vaul-drawer], [role="menu"], [role="listbox"], [data-lenis-prevent]';

/**
 * A modal holds the page's scroll lock: Radix and vaul set `data-scroll-locked` on the body, Base UI and React Aria
 * set `overflow: hidden` inline on <html> or <body>. Lenis' own stopped state is a class with `overflow: clip`, so it never reads as a lock.
 */
const scrollLocked = () =>
  document.body.hasAttribute("data-scroll-locked") ||
  document.documentElement.style.overflow === "hidden" ||
  document.body.style.overflow === "hidden";

/**
 * Smooth scrolling for the landing page only: mounted in the home layout, so docs pages keep native scrolling.
 * Under `prefers-reduced-motion: reduce` Lenis is not created at all (and is destroyed if the setting turns on).
 * Keyboard scrolling and find-in-page stay native, since Lenis only smooths wheel input. Nested scrollers
 * (the Source box, the file list, the table region, the URL bar) scroll natively through `allowNestedScroll`, and
 * shift+wheel is left to the browser, so sideways scrolling works. Lenis stops while a modal holds the scroll lock.
 *
 * In-page `#…` links are handled here, not by Lenis' `anchors` (that one runs next to the browser's own jump). A plain
 * click scrolls through Lenis (which honours the target's `scroll-margin-top`, the sticky header), sets the hash and
 * moves focus to the target. Modified clicks, other pages and links marked `data-native-anchor` (the skip link) stay native.
 */
export function SmoothScroll() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;

    const syncLock = () => (scrollLocked() ? lenis?.stop() : lenis?.start());
    const lockObserver = new MutationObserver(syncLock);
    for (const el of [document.documentElement, document.body]) {
      lockObserver.observe(el, { attributes: true, attributeFilter: ["style", "data-scroll-locked"] });
    }

    const onClick = (event: MouseEvent) => {
      if (!lenis || event.defaultPrevented || event.button !== 0) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("data-native-anchor") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      const target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target);
      history.pushState(null, "", url.hash);
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    };
    document.addEventListener("click", onClick);

    const sync = () => {
      if (media.matches) {
        lenis?.destroy();
        lenis = null;
      } else if (!lenis) {
        lenis = new Lenis({
          autoRaf: true,
          allowNestedScroll: true,
          prevent: (node) => node.closest(NATIVE) !== null,
          virtualScroll: ({ event }) => !event.shiftKey,
        });
        if (scrollLocked()) lenis.stop();
      }
    };
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("click", onClick);
      lockObserver.disconnect();
      lenis?.destroy();
    };
  }, []);
  return null;
}
