import { get_thread_details, isValidUuid } from "@/db/threads";
import { APIResponse } from "@/lib/config";
import { createAPIResponse } from "@/lib/helpers";
import type { NextApiRequest, NextApiResponse } from "next";
import { withTenantRoute } from "@/lib/with-tenant-route";

/**
 * GET /analytics/threads/{thread_id}/  ->  ThreadChatsAPIView (analytics/views.py)
 *
 * Optional query param `limit`: when a positive integer, returns the latest
 * `limit` messages (ordered -created_at); otherwise all messages (created_at).
 */
// Open to a paused store too (reads only): threads stay readable.
export default withTenantRoute(handler, "conversations", true);

async function handler(req: NextApiRequest, res: NextApiResponse<APIResponse>) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json(createAPIResponse(false, "Method Not Allowed", null));
  }

  const { thread_id } = req.query;
  if (typeof thread_id !== "string" || !isValidUuid(thread_id)) {
    return res
      .status(400)
      .json(
        createAPIResponse(
          false,
          "Invalid thread ID. Check the link and try again.",
          {},
        ),
      );
  }

  let limit: number | null = null;
  const limitParam = Array.isArray(req.query.limit)
    ? req.query.limit[0]
    : req.query.limit;
  if (typeof limitParam === "string") {
    const parsed = parseInt(limitParam, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      limit = parsed;
    }
  }

  // The store selected in the app. A thread from another store answers like
  // an unknown one.
  const storeCode = Array.isArray(req.query.store_code)
    ? req.query.store_code[0]
    : req.query.store_code;

  const data = await get_thread_details(thread_id as string, limit, storeCode);

  // No such thread in the selected store: an unknown id, or one from another
  // company (e.g. a thread left open while switching company). Not a success.
  if (!("id" in data)) {
    return res
      .status(404)
      .json(
        createAPIResponse(
          false,
          "Invalid thread ID. Check the link and try again.",
          {},
        ),
      );
  }

  return res
    .status(200)
    .json(
      createAPIResponse(true, "Thread chats retrieved successfully.", data),
    );
}
