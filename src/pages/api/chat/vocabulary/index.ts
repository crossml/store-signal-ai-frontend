import type { NextApiRequest, NextApiResponse } from "next";

import { getVocabulary } from "@/db/chat";
import { APIResponse } from "@/lib/config";
import { createAPIResponse, handleApiError } from "@/lib/helpers";
import { withTenantRoute } from "@/lib/with-tenant-route";

/**
 * Port of Django `VocabularyAPIView` — GET only.
 * Serializer: VocabularySerializer.
 *  - GET -> Returns the vocabulary, replacements, and phrases for the specified store.
 *
 * This configuration is store-scoped and read-only here; modifications
 * are handled by the Django backend.
 */
// Store setup: owner and manager (Django tags these views roles.SETUP).
export default withTenantRoute(handler, "setup");

async function handler(req: NextApiRequest, res: NextApiResponse<APIResponse>) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json(createAPIResponse(false, "Method Not Allowed", null));
  }

  const storeCode =
    typeof req.query.store_code === "string" ? req.query.store_code : "";
  if (!storeCode) {
    return res
      .status(400)
      .json(createAPIResponse(false, "store_code is required", null));
  }

  try {
    // A store that hasn't saved this yet has no row: send {}, not null.
    const data = (await getVocabulary(storeCode)) ?? {};

    return res
      .status(200)
      .json(createAPIResponse(true, "Vocabulary retrieved successfully", data));
  } catch (e) {
    return handleApiError(res, e, "chat/vocabulary");
  }
}
