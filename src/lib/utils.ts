import type { MouseEvent } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { QuickLinkItem } from "@/components/custom/customization-types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * `onMouseEnter` handler that gives a label a native tooltip of its full
 * text, but only while the text is cut off — a label that fits has nothing
 * to reveal, so it gets none.
 */
export function titleWhenClipped(event: MouseEvent<HTMLElement>) {
  const label = event.currentTarget;
  if (label.scrollWidth > label.clientWidth) {
    label.title = label.textContent ?? "";
  } else {
    label.removeAttribute("title");
  }
}

/**
 * A random unique id for client-side keys and local ids.
 *
 * `crypto.randomUUID` only exists in secure contexts (HTTPS or localhost), so
 * it is undefined when the app is opened over plain HTTP on a LAN IP. Falls
 * back to `getRandomValues`, which is available everywhere.
 */
export function randomId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // RFC 4122 version 4: set the version and variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10).join(""),
  ].join("-");
}

/**
 * Whether the browser has an earlier page of this app to go back to.
 *
 * `history.length` cannot say: a tab opened straight onto a page already has
 * two entries in Chrome (its New Tab page is the first), so "back" would leave
 * the app. The Navigation API only lists this app's own entries, so for a page
 * opened directly it is false. Browsers without it fall back to the referrer.
 */
export function canGoBackInApp(): boolean {
  const navigation = (
    window as Window & { navigation?: { canGoBack: boolean } }
  ).navigation;
  if (navigation) return navigation.canGoBack;
  return (
    document.referrer.startsWith(window.location.origin) &&
    window.history.length > 1
  );
}

/**
 * Goes back to the page this one was opened from (so a list keeps its search,
 * filters and page), or to `fallbackHref` when there is none: a page opened
 * directly or in a new tab.
 *
 * @param event - Pass a link's click event so the link is not also followed;
 *   a button has no link to stop and needs none.
 */
export function goBackOr(
  router: { back: () => void; push: (href: string) => void },
  fallbackHref: string,
  event?: { preventDefault: () => void },
) {
  event?.preventDefault();
  if (canGoBackInApp()) router.back();
  else router.push(fallbackHref);
}

//Reassigns quick-link priorities sequentially while preserving visual row order.
export function renumber(links: QuickLinkItem[]): QuickLinkItem[] {
  const order = [...links].sort((a, b) => a.priority - b.priority);

  return links.map((link) => ({
    ...link,
    priority: order.indexOf(link) + 1,
  }));
}

//Moves a quick link to the requested priority and shifts the other links accordingly.
export function moveLink(
  links: QuickLinkItem[],
  index: number,
  position: number,
): QuickLinkItem[] {
  const moved = links[index];

  const order = links
    .filter((link) => link !== moved)
    .sort((a, b) => a.priority - b.priority);

  order.splice(position - 1, 0, moved);

  return links.map((link) => ({
    ...link,
    priority: order.indexOf(link) + 1,
  }));
}
