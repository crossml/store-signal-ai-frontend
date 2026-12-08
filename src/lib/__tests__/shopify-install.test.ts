import { beforeEach, describe, it, expect } from "vitest";

import { SHOPIFY_PENDING_LAUNCH_KEY } from "@/lib/config";
import {
  rememberLaunch,
  shopifyQueryKind,
  takeRememberedLaunch,
} from "@/lib/shopify-install";

const query = (search: string) => new URLSearchParams(search);

describe("shopifyQueryKind", () => {
  it("spots Shopify's OAuth return", () => {
    expect(
      shopifyQueryKind(query("code=c&shop=a.myshopify.com&state=s&hmac=h")),
    ).toBe("return");
  });

  it("spots a signed launch (no code)", () => {
    expect(
      shopifyQueryKind(query("shop=a.myshopify.com&timestamp=1&hmac=h&host=x")),
    ).toBe("launch");
  });

  it("ignores partial or unrelated queries", () => {
    expect(shopifyQueryKind(query("shop=a.myshopify.com&hmac=h"))).toBeNull();
    expect(shopifyQueryKind(query("code=c&shop=a&hmac=h"))).toBeNull();
    expect(shopifyQueryKind(query("tab=stores"))).toBeNull();
    expect(shopifyQueryKind(null)).toBeNull();
  });
});

describe("remembered launch", () => {
  // The node test environment has no sessionStorage: a tiny stand-in.
  beforeEach(() => {
    const store = new Map<string, string>();
    globalThis.sessionStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    } as Storage;
  });

  const launchSignedSecondsAgo = (seconds: number) =>
    `shop=a.myshopify.com&timestamp=${Math.floor(Date.now() / 1000) - seconds}&hmac=h`;

  const kept = (seconds: number, userId: number | null = 7) => ({
    search: launchSignedSecondsAgo(seconds),
    startedHere: false,
    fromSettings: true,
    userId,
  });

  it("hands a fresh launch out once, as it was kept", () => {
    const launch = kept(30);
    rememberLaunch(launch);
    expect(takeRememberedLaunch(7)).toEqual(launch);
    expect(takeRememberedLaunch(7)).toBeNull();
  });

  it("never hands it to another user", () => {
    rememberLaunch(kept(30));
    expect(takeRememberedLaunch(8)).toBeNull();
    // Dropped, not kept for later.
    expect(takeRememberedLaunch(7)).toBeNull();
    rememberLaunch(kept(30, null));
    expect(takeRememberedLaunch(null)).toBeNull();
  });

  it("drops a launch Shopify's signature no longer covers", () => {
    rememberLaunch(kept(3600));
    expect(takeRememberedLaunch(7)).toBeNull();
  });

  it("drops what isn't a kept launch", () => {
    // The plain query kept before launches were stored with their context.
    sessionStorage.setItem(
      SHOPIFY_PENDING_LAUNCH_KEY,
      "shop=a.myshopify.com&timestamp=1&hmac=h",
    );
    expect(takeRememberedLaunch(7)).toBeNull();
  });
});
