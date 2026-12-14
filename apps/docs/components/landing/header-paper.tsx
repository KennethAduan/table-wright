"use client";

import { useEffect } from "react";

/**
 * Sets `data-paper` on the landing header while the paper section is under the pill; global.css turns the glass
 * and its words to the paper's theme. Renders nothing. One rect read per animation frame while scrolling.
 */
export function HeaderPaper() {
  useEffect(() => {
    const header = document.getElementById("nd-nav");
    const pill = header?.querySelector("nav");
    const paper = document.querySelector(".tw-paper");
    if (!header || !pill || !paper) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const { top: pillTop, height } = pill.getBoundingClientRect();
      const y = pillTop + height / 2;
      const { top, bottom } = paper.getBoundingClientRect();
      header.toggleAttribute("data-paper", top <= y && bottom > y);
    };
    const onChange = () => {
      frame ||= requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
      cancelAnimationFrame(frame);
      header.removeAttribute("data-paper");
    };
  }, []);
  return null;
}
