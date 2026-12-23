import { afterEach, describe, expect, it, vi } from "vitest";

import { refreshIdentity } from "@/lib/session-verify";

// Django's profile reply with the given onboarding state.
const profile = (pending: boolean) =>
  new Response(JSON.stringify({ data: { onboarding_pending: pending } }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("refreshIdentity", () => {
  it("never caches unfinished setup, so its end shows on the next read", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(profile(true))
      .mockResolvedValueOnce(profile(false));
    vi.stubGlobal("fetch", fetchMock);

    expect((await refreshIdentity("token-a"))?.onboarding_pending).toBe(true);
    // Not served from the cache: Django is asked again and setup is done.
    expect((await refreshIdentity("token-a"))?.onboarding_pending).toBe(false);
    // A finished setup is cached as before.
    expect((await refreshIdentity("token-a"))?.onboarding_pending).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
