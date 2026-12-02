/**
 * Pages that live outside the dashboard: no sidebar, no session needed.
 *
 * Read by the proxy (who may open them) and the main layout (no app chrome,
 * and the same rule again in the browser), so they can never disagree about
 * which pages these are.
 */

/** Sign-in pages; a signed-in user is sent to the dashboard instead. */
export const SIGNED_OUT_ROUTES = ["/login", "/signup", "/forgot-password"];

/** Password reset links (/reset-password/<uid>/<token>), signed-out only too. */
const SIGNED_OUT_PREFIXES = ["/reset-password/"];

/** Pages only a signed-out user may open; every other page needs a session. */
export function isSignedOutRoute(pathname: string): boolean {
  return (
    SIGNED_OUT_ROUTES.includes(pathname) ||
    SIGNED_OUT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

/** Rendered without the dashboard's sidebar and store loading. */
export function isAuthPage(pathname: string | null): boolean {
  return Boolean(pathname && isSignedOutRoute(pathname));
}
