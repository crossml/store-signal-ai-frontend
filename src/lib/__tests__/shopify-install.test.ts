import { beforeEach, describe, it, expect } from "vitest";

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

  it("hands a fresh launch out once", () => {
    const launch = launchSignedSecondsAgo(30);
    rememberLaunch(launch);
    expect(takeRememberedLaunch()).toBe(launch);
    expect(takeRememberedLaunch()).toBeNull();
  });

  it("drops a launch Shopify's signature no longer covers", () => {
    rememberLaunch(launchSignedSecondsAgo(3600));
    expect(takeRememberedLaunch()).toBeNull();
  });
});
