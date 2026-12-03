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
import {
  decodeQueryIds,
  encodeIds,
  InvalidIdToken,
  loadIdKeys,
  toRawId,
} from "@/lib/encryption-middleware";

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
 */
export function withTenantRoute(
  handler: NextApiHandler,
  permission?: Permission,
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

    const companyCode = resolveTenant(session.user);
    if (!companyCode) {
      // Authenticated but no tenant to scope to (a user with no active company
      // membership — e.g. a platform account that shouldn't be in the dashboard).
      return res
        .status(403)
        .json(createAPIResponse(false, "No tenant for this session.", null));
    }

    // Record ids travel as tokens (lib/encryption-middleware): the handler
    // gets the real ids, and what it sends back carries tokens again.
    try {
      req.query = decodeQueryIds(req.query);
    } catch (err) {
      if (!(err instanceof InvalidIdToken)) throw err;
      return res.status(404).json(createAPIResponse(false, "Not found.", null));
    }
    // Which keys hold ids comes from the backend's models. Without those
    // rules nothing is sent, rather than real ids.
    try {
      await loadIdKeys(session.user?.access_token ?? "");
    } catch (err) {
      console.error("Couldn't load the id key rules:", err);
      return res
        .status(503)
        .json(createAPIResponse(false, "Service unavailable.", null));
    }
    const json = res.json.bind(res);
    res.json = (body) => json(encodeIds(body));

    // Central backstop: any error escaping the handler (or the tenant
    // transaction) is logged server-side and returned as a generic 500 — never
    // the raw DB error, which would leak the SQL + params.
    try {
      return await runWithTenant(
        companyCode,
        // The session holds the user's id as a token (it came from Django);
        // the queue filter compares it with database rows, so use the id.
        buildAccess({
          ...session.user,
          user_id: toRawId(session.user?.user_id ?? null) as number | null,
        }),
        async () => {
          await handler(req, res);
        },
      );
    } catch (err) {
      return handleApiError(res, err, `${req.method} ${req.url}`);
    }
  };
}
