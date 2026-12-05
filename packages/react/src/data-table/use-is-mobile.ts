import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 639px)";

const subscribe = (notify: () => void) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener("change", notify);
  return () => media?.removeEventListener("change", notify);
};

/** True below the `sm` breakpoint (640px). Server and first render say `false`. */
export const useIsMobile = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(QUERY).matches ?? false,
    () => false,
  );
