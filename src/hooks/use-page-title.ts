import { useLayoutEffect } from "react";

import { tabTitle } from "@/lib/brand";

/**
 * Names the browser tab after the record on screen, "<page> | Storesignal".
 *
 * Records load in the browser, after Next.js has already set the route's
 * static title from `metadata`. Next can write that title again (a query
 * string change, late streamed metadata), so the head is watched and the
 * record's title put back. Pass null while the record isn't loaded: the
 * static title shows, as it does again when the screen is left.
 */
export function usePageTitle(page: string | null | undefined) {
  useLayoutEffect(() => {
    if (!page) return;

    const title = tabTitle(page);
    // What the tab would read without this hook.
    let fallback = document.title;

    const apply = () => {
      // The browser collapses whitespace when reading the title back, so
      // compare against what it stored, not the string passed in.
      const current = document.title;
      if (current === title.replace(/\s+/g, " ").trim()) return;
      fallback = current;
      document.title = title;
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      // Leave a title someone else has set since.
      if (document.title === title.replace(/\s+/g, " ").trim()) {
        document.title = fallback;
      }
    };
  }, [page]);
}
