import { NextRequest, NextResponse } from "next/server";

import { getToken } from "next-auth/jwt";

import { isSignedOutRoute } from "@/lib/auth-routes";
import { isDisabledRoute } from "@/lib/disabled-routes";
import { resolveEncryptedIds } from "@/lib/id-cipher";

// Next.js 16 renamed Middleware → Proxy (see node_modules/next/dist/docs/.../proxy.md).
// Proxy runs on the Node.js runtime and is meant for FAST, optimistic checks —
// not slow data fetching or full session management. So this only does the
// optimistic auth gate (is there a session at all?). The authoritative check
// that the session is still valid server-side — i.e. the company-deactivation
// cascade via Django verify-token — lives in the Node route layer
// (src/lib/with-tenant-route.ts → src/lib/session-verify.ts), where a fetch is
// appropriate and its result can be cached.

export async function proxy(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const { pathname } = req.nextUrl;

  // API routes (the ported GET endpoints) require a valid session. Respond with
  // 401 JSON instead of redirecting (NextAuth's own /api/auth/* is excluded by
  // the matcher, and writes go to Django, not here).
  if (pathname.startsWith("/api/")) {
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication credentials were not provided.",
          data: null,
        },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  // Authenticated user trying to access auth pages → redirect to /dashboard
  if (token && isSignedOutRoute(pathname)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // Unauthenticated user trying to access protected route → redirect to /login.
  // A Shopify-signed query (app launch or OAuth return, both carry `hmac`)
  // rides along: the login page's ShopifyInstallNotice handles it there.
  if (!token && !isSignedOutRoute(pathname)) {
    const url = new URL("/login", req.url);
    if (req.nextUrl.searchParams.has("hmac")) url.search = req.nextUrl.search;
    return NextResponse.redirect(url);
  }

  // Onboarding not finished → the user is pinned to "/" where the onboarding
  // drawer opens. Every other page (deep links, back button, typed URLs)
  // bounces here, so nothing else is reachable until setup is done — and
  // Shopify's OAuth return always lands on the page that finishes it. The
  // query string is kept so those OAuth params survive the bounce.
  if (token?.onboarding_pending && pathname !== "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Switched-off screens can't be opened by typing the URL either.
  if (isDisabledRoute(pathname)) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // No raw database ID in the address bar (src/lib/id-cipher.ts): a plain ID
  // is redirected to its encrypted token, a token is rewritten back to the ID
  // for the page, and a token that does not decrypt renders not-found.
  const encryptedIds = resolveEncryptedIds(pathname, req.nextUrl.searchParams);
  if (encryptedIds?.action === "not-found") {
    // No page lives here, so Next.js answers with app/not-found.tsx (404).
    return NextResponse.rewrite(new URL("/404", req.url));
  }
  if (encryptedIds) {
    const url = req.nextUrl.clone();
    url.pathname = encryptedIds.pathname;
    url.search = encryptedIds.search;
    return encryptedIds.action === "redirect"
      ? NextResponse.redirect(url)
      : NextResponse.rewrite(url);
  }

  // Otherwise, allow the request to continue
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all pages AND api routes, except: NextAuth endpoints (/api/auth/*),
    // Next internals, and any file with an extension (public assets: .svg, .png, etc.)
    "/((?!api/auth|_next|static|.*\\..*).*)",
  ],
};
