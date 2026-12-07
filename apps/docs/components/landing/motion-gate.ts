/**
 * Inline script for the home layout, run before first paint. It adds `tw-motion` to <html> only when script will
 * animate the page (no reduced-motion setting, and Web Animations and IntersectionObserver exist), and `global.css` hides the start states only under that class. The
 * server HTML is fully visible, so print, reader mode, and a slow or failed hydration all show the real page.
 * If hydration has not marked <html data-tw-ready> within 2.5s, the gate is dropped and everything shows.
 * Not in `motion.tsx`: that file is a client module, and the layout needs this as a plain string.
 */
export const MOTION_GATE = `(function(){var e=document.documentElement;if(matchMedia("(prefers-reduced-motion: reduce)").matches||!e.animate||!window.IntersectionObserver)return;e.classList.add("tw-motion");setTimeout(function(){if(!e.hasAttribute("data-tw-ready"))e.classList.remove("tw-motion")},2500)})()`;
