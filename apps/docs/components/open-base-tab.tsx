"use client";

import { useLayoutEffect } from "react";

/** The tab each `?base=` value opens, as Fumadocs names them from the items "Base UI", "Radix" and "React Aria". */
const TABS: Record<string, string> = { base: "base-ui", radix: "radix", aria: "react-aria" };

/**
 * Renders nothing. A link such as `/docs/installation?base=aria` opens the matching tab of every `groupId="base"`
 * Tabs on the page: Fumadocs reads the group's choice from sessionStorage when its Tabs mount, so write it
 * first. Put this before the Tabs. Session storage wins over a saved (`persist`) choice, and nothing is saved
 * for later visits: a link is not a preference.
 */
export function OpenBaseTab() {
  useLayoutEffect(() => {
    const base = new URLSearchParams(window.location.search).get("base");
    const tab = base && Object.hasOwn(TABS, base) ? TABS[base] : null;
    if (!tab) return;
    try {
      sessionStorage.setItem("base", tab);
    } catch {
      // Storage blocked: the page keeps its default tab.
    }
  }, []);
  return null;
}
