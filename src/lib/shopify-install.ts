import axios from "axios";

import { bestErrorMessage, errorEnvelope } from "@/lib/api-errors";
import {
  ENDPOINTS,
  SHOPIFY_LAUNCH_CLOCK_SKEW_SECONDS,
  SHOPIFY_LAUNCH_MAX_AGE_SECONDS,
  SHOPIFY_LAUNCH_PARAMS,
  SHOPIFY_PENDING_LAUNCH_KEY,
} from "@/lib/config";

/**
 * Install from Shopify by a merchant who is not logged in to StoreSignal.
 *
 * Plain axios, not the app's `axiosInstance`: there is no session yet, and
 * these endpoints trust Shopify's signature instead of a StoreSignal token.
 * Nobody is signed in by an install: the owner logs in with the emailed
 * password, so Shopify staff never get StoreSignal access through the app.
 */
const client = axios.create({ timeout: 30_000 });

/** What finishing the install did (see the backend's store.shopify_install). */
export type ShopifyInstallOutcome =
  | {
      result: "created" | "email_exists";
      /** The store owner's email, masked (o***@shop.com). */
      email: string;
      store_name: string;
    }
  | { result: "reconnected"; email: null; store_name: string };

type Failure = { ok: false; message: string };

/** The query params a Shopify page load can carry (read-only is enough). */
type Query = Pick<URLSearchParams, "has">;

/**
 * Which Shopify query a page was opened with: the OAuth `return` (code,
 * shop, state, hmac), a `launch` (signed shop, no code; after an install or
 * when opened from the Shopify admin), or null for neither.
 */
export function shopifyQueryKind(
  query: Query | null | undefined,
): "return" | "launch" | null {
  if (!query) return null;
  if (["code", "shop", "state", "hmac"].every((key) => query.has(key))) {
    return "return";
  }
  if (
    !query.has("code") &&
    SHOPIFY_LAUNCH_PARAMS.every((key) => query.has(key))
  ) {
    return "launch";
  }
  return null;
}

function failure(error: unknown, fallback: string): Failure {
  // The real reason (e.g. "This Shopify link is not valid or has expired")
  // can sit in a field error rather than the top-level message.
  return {
    ok: false,
    message: bestErrorMessage(errorEnvelope(error), fallback),
  };
}

/**
 * Send the signed launch Shopify opened our app with. Returns Shopify's
 * authorize URL, or null when the store is already connected (log in).
 */
export async function startShopifyInstall(
  launch: Record<string, string>,
): Promise<{ ok: true; authorizeUrl: string | null } | Failure> {
  try {
    const res = await client.post(ENDPOINTS.shopifyInstallStart(), { launch });
    return { ok: true, authorizeUrl: res.data?.data?.authorize_url ?? null };
  } catch (error) {
    return failure(
      error,
      "Couldn't start the Shopify install. Open StoreSignal from your Shopify admin to try again.",
    );
  }
}

/** Forward Shopify's callback query (code, shop, state, hmac...) untouched. */
export async function finishShopifyInstall(
  search: string,
): Promise<{ ok: true; outcome: ShopifyInstallOutcome } | Failure> {
  try {
    const res = await client.get(
      `${ENDPOINTS.shopifyInstallCallback()}?${search}`,
    );
    return { ok: true, outcome: res.data?.data as ShopifyInstallOutcome };
  } catch (error) {
    return failure(
      error,
      "Couldn't finish the Shopify install. Open StoreSignal from your Shopify admin to try again.",
    );
  }
}

/** Keep a launch a logged-in user is connecting, in case their session ends. */
export function rememberLaunch(search: string) {
  sessionStorage.setItem(SHOPIFY_PENDING_LAUNCH_KEY, search);
}

/** Drop the kept launch: the connect went on (or failed for another reason). */
export function forgetLaunch() {
  sessionStorage.removeItem(SHOPIFY_PENDING_LAUNCH_KEY);
}

/**
 * The launch kept by `rememberLaunch`, handed out once, and only while
 * Shopify's signature on it is still accepted (the backend refuses older
 * launches anyway, so a stale one is dropped quietly).
 */
export function takeRememberedLaunch(): string | null {
  const search = sessionStorage.getItem(SHOPIFY_PENDING_LAUNCH_KEY);
  forgetLaunch();
  if (!search) return null;
  const signedAt = Number(new URLSearchParams(search).get("timestamp"));
  const age = Date.now() / 1000 - signedAt;
  return age > -SHOPIFY_LAUNCH_CLOCK_SKEW_SECONDS &&
    age < SHOPIFY_LAUNCH_MAX_AGE_SECONDS
    ? search
    : null;
}
