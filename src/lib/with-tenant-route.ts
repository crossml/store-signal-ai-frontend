import type { NextApiHandler } from "next";
import { getServerSession } from "next-auth";

import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { createAPIResponse, handleApiError } from "@/lib/helpers";
import { decodeId, decodeQueryIds, encodeIds } from "@/lib/id-cipher";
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

    // Encrypted IDs (src/lib/id-cipher.ts), as Django's middleware does: the
    // dashboard names records by token, so the handler gets plain IDs, and
    // when it asks for tokens back the IDs in the JSON reply are sealed.
    decodeQueryIds(req.query);
    if (req.headers["x-encrypted-ids"] === "1") {
      const json = res.json.bind(res);
      res.json = (body) => json(encodeIds(body));
    }

    // Central backstop: any error escaping the handler (or the tenant
    // transaction) is logged server-side and returned as a generic 500 — never
    // the raw DB error, which would leak the SQL + params.
    try {
      return await runWithTenant(
        companyCode,
        buildAccess({
          ...session.user,
          // The session holds the user's token; the queries need the id.
          user_id: Number(decodeId(session.user.user_id ?? "")) || null,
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
