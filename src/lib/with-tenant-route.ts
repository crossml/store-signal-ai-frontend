import type { NextApiHandler } from "next";
import { getServerSession } from "next-auth";

import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { createAPIResponse, handleApiError } from "@/lib/helpers";
import { runWithTenant } from "@/lib/tenant-context";
import {
  buildAccess,
  can,
  isWriteMethod,
  resolveTenant,
} from "@/lib/access-rules";
import type { Permission } from "@/lib/tenant-types";
import { isSessionActive } from "@/lib/session-verify";

/**
 * Wrap a Pages-Router API handler so it runs inside its session's tenant scope.
 *
 * Establishes the tenant context once at the route boundary: reads the NextAuth
 * session, resolves the tenant, and runs the handler under
 * `runWithTenant(...)` — so every `getDb()` call inside `src/db/*` hits the
 * right schema. The handler itself stays unchanged.
 *
 * `permission` is the role permission the route needs, the same one its
 * Django twin declares as `role_permission`. These routes read the database
 * directly and never reach Django's role check, so it is repeated here.
 * Leaving it out makes the route admin-only, as in Django.
 *
 * `openWhilePaused` lets a paused store (no plan) still read the route (GET
 * only), as Django's `allowed_without_plan = ("GET",)` does: the dashboard
 * and threads stay readable.
 */
export function withTenantRoute(
  handler: NextApiHandler,
  permission?: Permission,
  openWhilePaused = false,
): NextApiHandler {
  return async (req, res) => {
    const session = await getServerSession(req, res, authOptions);
    if (!session) {
      return res
        .status(401)
        .json(createAPIResponse(false, "Authentication required.", null));
    }

    // Authoritative session check (company-deactivation cascade): confirm the
    // Django access token is still valid + the user still active. Cached, so at
    // most one Django round-trip per minute per session. A 401 here trips the
    // client's axios interceptor, which signs the user out.
    if (!(await isSessionActive(session.user?.access_token))) {
      return res
        .status(401)
        .json(createAPIResponse(false, "Session is no longer valid.", null));
    }

    if (!can(session.user, permission, { write: isWriteMethod(req.method) })) {
      return res
        .status(403)
        .json(
          createAPIResponse(
            false,
            "You do not have permission to perform this action.",
            null,
          ),
        );
    }

    // A paused store (no plan) is blocked, as Django blocks it. "open"
    // routes (like the store list) and the dashboard reads stay reachable.
    const storeCode = req.query.store_code;
    if (
      permission !== "open" &&
      !(openWhilePaused && !isWriteMethod(req.method)) &&
      typeof storeCode === "string" &&
      session.user?.store_plans?.[storeCode]?.plan_name === null
    ) {
      return res
        .status(403)
        .json(
          createAPIResponse(
            false,
            "This store has no active plan, so it is paused. Choose a plan to turn it back on.",
            null,
          ),
        );
    }

    const companyCode = resolveTenant(session.user);
    if (!companyCode) {
      // Authenticated but no tenant to scope to (a user with no active company
      // membership — e.g. a platform account that shouldn't be in the dashboard).
      return res
        .status(403)
        .json(createAPIResponse(false, "No tenant for this session.", null));
    }

    // Central backstop: any error escaping the handler (or the tenant
    // transaction) is logged server-side and returned as a generic 500 — never
    // the raw DB error, which would leak the SQL + params.
    try {
      return await runWithTenant(
        companyCode,
        buildAccess(session.user),
        async () => {
          await handler(req, res);
        },
      );
    } catch (err) {
      return handleApiError(res, err, `${req.method} ${req.url}`);
    }
  };
}
