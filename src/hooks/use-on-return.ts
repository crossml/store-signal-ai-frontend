import { useEffect } from "react";

/** Focus and visibility both fire on one tab switch: run once for both. */
const RETURN_GAP_MS = 1000;

/**
 * Runs `callback` when the user comes back to this tab (tab switch) or to
 * this window (another window or app), so data changed elsewhere, such as
 * the app uninstalled in Shopify, shows without a reload.
 */
export function useOnReturn(callback: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    const run = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < RETURN_GAP_MS) return;
      last = Date.now();
      callback();
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [callback, enabled]);
}
