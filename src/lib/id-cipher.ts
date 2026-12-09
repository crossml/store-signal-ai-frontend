/**
 * Database IDs as tokens.
 *
 * The dashboard never shows or handles a raw database ID: `/helpdesk?ticket=154`
 * reads `/helpdesk?ticket=U1NBSS1JRDEAAAAAAAAAmg`, and an API response's
 * `{ "id": 125, "customer_id": 50 }` arrives as two tokens. The browser keeps
 * tokens end to end (in state, links and the requests it sends); only the
 * servers turn them back into IDs:
 *
 *  - Django (core/middleware.py in the backend) reads tokens in every request
 *    and encodes the IDs in its responses, for requests sent with
 *    `X-Encrypted-Ids: 1` (src/redux/axios-config.tsx sends it).
 *  - This app's own API routes do the same through `withTenantRoute`
 *    (src/lib/with-tenant-route.ts), with `decodeQueryIds` and `encodeIds`.
 *  - The proxy (src/proxy.ts) sends a plain ID in the address bar (an old
 *    bookmark, a link in an email) to its token, and renders not-found for a
 *    token-shaped value that does not decode (edited by hand).
 *
 * A token is the ID next to a fixed marker, in unpadded base64url (URL-safe
 * characters), byte for byte what Django mints:
 *
 *  - An integer ID: the marker, then the ID's 8 bytes: 22 characters.
 *  - A chat thread's UUID: its 16 bytes between two copies of the marker:
 *    43 characters. Other UUIDs (products, categories, collections) are left
 *    as they are.
 *
 * The same ID always gives the same token, and the marker tells a token apart
 * from any other text. Base64 is an encoding, not encryption: anyone can read
 * the ID back, so the APIs still check access to every record.
 */

/** Written in front of the ID; bytes that start with anything else are not a token. */
const MARKER = Buffer.from("SSAI-ID1", "ascii");

/** Written on both sides of a thread's UUID. */
const THREAD_MARKER = Buffer.from("SSAI-TH1", "ascii");

/** Database IDs are Django BigAutoFields: positive, signed 64-bit. */
const MIN_ID = BigInt(1);
const MAX_ID = BigInt("9223372036854775807");

/** The exact shape of a token: 16 bytes (marker and ID) as unpadded base64url. */
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

/** The exact shape of a thread token: 32 bytes (markers and UUID) as unpadded base64url. */
const THREAD_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** A plain ID as it appears in a URL (19 digits hold any 64-bit ID). */
const PLAIN_ID_RE = /^\d{1,19}$/;

/** A UUID, with or without its hyphens. */
const UUID_RE =
  /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

/**
 * Relations to a model with an integer key. Each names a row under its own
 * name, `<name>_id` and `<name>_ids`. Mirrors `id_keys()` in the backend's
 * core/middleware.py, which reads them off the Django models.
 */
const RELATIONS = [
  "account",
  "after_message",
  "agent",
  "answer_message",
  "assigned_by",
  "campaign",
  "category",
  "changed_by",
  "charge",
  "chat_handler_user",
  "chat_message",
  "city",
  "closed_by",
  "company",
  "connected_by",
  "content_type",
  "country",
  "created_by",
  "customer",
  "email_template",
  "first_message",
  "from_agent",
  "integration",
  "internal_assignee",
  "linked_account",
  "message",
  "messaged_by",
  "order",
  "parent",
  "parent_message",
  "performed_by",
  "plan",
  "post",
  "preset",
  "razorpay_subscription",
  "recipient",
  "region",
  "replaces",
  "resolved_by",
  "resolved_by_user",
  "reviewed_by",
  "segment",
  "sequence_step",
  "setting",
  "sla_tag",
  "snoozed_by",
  "social_user",
  "state",
  "store",
  "store_integration",
  "subregion",
  "subscription",
  "tag",
  "template",
  "tenant",
  "test_question",
  "ticket",
  "to_agent",
  "top_up",
  "top_up_pack",
  "updated_by",
  "usage",
  "user",
  "whatsapp_template",
  "widget",
  "workflow",
];

/** Many-to-many relations to a model with an integer key: lists of IDs. */
const MANY_RELATIONS = [
  "depends_on",
  "groups",
  "knowledge_categories",
  "orders",
  "permissions",
  "quick_actions",
  "scope",
  "tags",
  "ticket_tags",
  "user_permissions",
  "word_replacements",
];

/**
 * Relation names that also hold plain numbers elsewhere: `order` is the
 * position of a workflow or an integration attribute, `usage` a daily total.
 */
const AMBIGUOUS_KEYS = new Set(["order", "usage"]);

/**
 * ID keys a serializer names itself, with no relation of that name behind
 * them: a knowledge page's categories, a copilot citation's knowledge item,
 * the items of a bulk action.
 */
const EXTRA_ID_KEYS = ["knowledge_category_ids", "knowledge_id", "ids"];

/** JSON keys whose integer values are database IDs. */
const ROW_KEYS = new Set(
  [
    "id",
    ...RELATIONS.flatMap((name) => [name, `${name}_id`, `${name}_ids`]),
    ...MANY_RELATIONS,
    ...EXTRA_ID_KEYS,
  ].filter((key) => !AMBIGUOUS_KEYS.has(key)),
);

/** JSON keys whose UUID values are chat threads. */
const THREAD_KEYS = new Set(["thread", "thread_id", "thread_ids", "threads"]);

/**
 * Keys holding a message's saved content, shown as it was sent: a chat
 * message's order, ticket and product cards. Never encoded: an order number
 * there is read by people, not used to address a row. Mirrors
 * `OPAQUE_CONTENT_KEYS` in the backend's core/constants.py.
 */
const OPAQUE_KEYS = new Set(["json_content"]);

/** Which kind of ID a URL slot holds. */
type IdKind = "id" | "thread";

/**
 * Page URLs whose path names a record by ID: the path up to the ID is
 * captured first, the ID segment second. Siblings such as
 * `/campaign/campaigns/create` are left alone: only a plain ID or a token in
 * that segment is touched.
 */
const PATH_ID_ROUTES: { pattern: RegExp; kind: IdKind }[] = [
  { pattern: /^(\/crm\/orders\/)([^/]+)$/, kind: "id" },
  { pattern: /^(\/crm\/customers\/)([^/]+)$/, kind: "id" },
  { pattern: /^(\/campaign\/campaigns\/)([^/]+)(?:\/edit)?$/, kind: "id" },
  { pattern: /^(\/campaign\/segments\/)([^/]+)\/edit$/, kind: "id" },
  { pattern: /^(\/campaign\/email-templates\/)([^/]+)\/edit$/, kind: "id" },
  { pattern: /^(\/campaign\/whatsapp-templates\/)([^/]+)\/edit$/, kind: "id" },
  { pattern: /^(\/knowledge\/items\/)([^/]+)$/, kind: "id" },
  { pattern: /^(\/knowledge\/articles\/)([^/]+)$/, kind: "id" },
  { pattern: /^(\/threads\/)([^/]+)$/, kind: "thread" },
];

/**
 * Page URLs whose query string names records by ID: the page's path, the
 * parameter, the kind of ID, and whether the value is a comma-separated list
 * (each ID in it is converted on its own).
 */
const QUERY_ID_SLOTS: {
  path: RegExp;
  param: string;
  kind: IdKind;
  list?: boolean;
}[] = [
  // Help Desk: the open ticket.
  { path: /^\/helpdesk$/, param: "ticket", kind: "id" },
  // Live Support: the open chat.
  { path: /^\/support$/, param: "chat", kind: "thread" },
  // Facebook and Instagram DM inboxes: the open conversation's contact.
  {
    path: /^\/social-ai\/(?:facebook|instagram)-messages$/,
    param: "chat",
    kind: "id",
  },
  // Past Chats, opened from a chat's detail panel: the chat to list before.
  { path: /^\/threads$/, param: "before_thread_id", kind: "thread" },
  // A knowledge list's "Added By" filter: the creators' user IDs.
  {
    path: /^\/knowledge\/categories\/[^/]+$/,
    param: "created_by",
    kind: "id",
    list: true,
  },
];

/**
 * Encode a database ID as its token.
 *
 * @returns The token, or `null` when `id` is not a positive 64-bit integer.
 */
function encodeId(id: number | bigint | string): string | null {
  let value: bigint;
  try {
    value = BigInt(id);
  } catch {
    return null;
  }
  if (value < MIN_ID || value > MAX_ID) return null;
  const raw = Buffer.alloc(16);
  MARKER.copy(raw, 0);
  raw.writeBigUInt64BE(value, 8);
  return raw.toString("base64url");
}

/**
 * Read a database ID back out of its token.
 *
 * @returns The ID as a decimal string (IDs can pass 2^53), or `null` when
 * `token` is not an ID token.
 */
function decodeId(token: string): string | null {
  if (!TOKEN_RE.test(token)) return null;
  const raw = Buffer.from(token, "base64url");
  if (!raw.subarray(0, 8).equals(MARKER)) return null;
  const id = raw.readBigUInt64BE(8);
  if (id < MIN_ID || id > MAX_ID) return null;
  // The last character carries unused bits, so a few spellings decode to the
  // same bytes. Only the one we mint is accepted.
  return encodeId(id) === token ? id.toString() : null;
}

/**
 * Encode a chat thread's UUID as its token.
 *
 * @returns The token, or `null` when `uuid` is not a UUID.
 */
function encodeThreadId(uuid: string): string | null {
  if (!UUID_RE.test(uuid)) return null;
  const raw = Buffer.from(uuid.replace(/-/g, ""), "hex");
  return Buffer.concat([THREAD_MARKER, raw, THREAD_MARKER]).toString(
    "base64url",
  );
}

/**
 * Read a chat thread's UUID back out of its token.
 *
 * @returns The UUID (lowercase, hyphenated), or `null` when `token` is not a
 * thread token.
 */
function decodeThreadId(token: string): string | null {
  if (!THREAD_TOKEN_RE.test(token)) return null;
  const raw = Buffer.from(token, "base64url");
  if (
    !raw.subarray(0, 8).equals(THREAD_MARKER) ||
    !raw.subarray(24).equals(THREAD_MARKER)
  ) {
    return null;
  }
  const hex = raw.subarray(8, 24).toString("hex");
  const uuid = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
  // As for IDs, the last character carries unused bits.
  return encodeThreadId(uuid) === token ? uuid : null;
}

/**
 * Check a page's record segment, e.g. the `[orderId]` of `/crm/orders/…`.
 * The proxy has already sent a plain ID to its token, so a page only meets a
 * token, or something that is not one.
 *
 * @returns The segment for the page to use when it is an ID token, `null` for
 * anything else, for the page to render not-found.
 */
export function readRouteId(value: string): string | null {
  return decodeId(value) ? value : null;
}

/**
 * Read whichever kind of token `value` is.
 *
 * @returns The ID as a decimal string, the thread's UUID, or `null` when
 * `value` is neither.
 */
function decodeToken(value: string): string | null {
  return decodeId(value) ?? decodeThreadId(value);
}

/**
 * Replace the tokens in a query value: whole, or comma-separated parts (lists
 * of IDs travel comma-joined).
 *
 * @returns The value with each token replaced by its ID, or `null` when no
 * part of it is a token.
 */
function decodeText(value: string): string | null {
  const parts = value.split(",");
  const decoded = parts.map(decodeToken);
  if (decoded.every((item) => item === null)) return null;
  return parts.map((part, index) => decoded[index] ?? part).join(",");
}

/**
 * Replace the tokens in an API route's query (its path parameters included,
 * such as `[thread_id]`) with their IDs, in place, so the handler and the
 * database see plain IDs.
 *
 * @param query The request's `req.query`.
 */
export function decodeQueryIds(
  query: Partial<Record<string, string | string[]>>,
): void {
  for (const [name, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      query[name] = value.map((item) => decodeText(item) ?? item);
    } else if (typeof value === "string") {
      query[name] = decodeText(value) ?? value;
    }
  }
}

/** A JSON object as written by a route: not a Date or any other class. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Encode one JSON value.
 *
 * @param value The value.
 * @param key The key it sits under (a list passes its own on).
 */
function encodeValue(value: unknown, key: string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => encodeValue(item, key));
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([itemKey, item]) => [
        itemKey,
        OPAQUE_KEYS.has(itemKey) ? item : encodeValue(item, itemKey),
      ]),
    );
  }
  if (typeof value === "string" && (THREAD_KEYS.has(key) || key === "id")) {
    // These routes select no UUID but a thread's, so a UUID `id` is a thread.
    return encodeThreadId(value) ?? value;
  }
  if (
    typeof value === "number" &&
    ROW_KEYS.has(key) &&
    Number.isSafeInteger(value) &&
    value >= 1
  ) {
    return encodeId(value) ?? value;
  }
  return value;
}

/**
 * Encode the database IDs in an API route's JSON body, at any depth.
 *
 * Only integers under an ID key (see `ROW_KEYS`) and thread UUIDs are encoded,
 * so counts, prices and external IDs keep their values. A message's saved
 * content (`OPAQUE_KEYS`) is left as it is. Dates and other class instances
 * are left for `JSON.stringify`.
 *
 * @param body The body about to be sent with `res.json`.
 * @returns The body with each ID replaced by its token.
 */
export function encodeIds<T>(body: T): T {
  return encodeValue(body, "") as T;
}

/** What one ID slot of a page URL needs. */
type SlotResult =
  | { kind: "plain"; token: string } // plain ID: redirect to this token
  | { kind: "token" } // valid token: render as it is
  | { kind: "invalid" } // token-shaped but does not decode
  | null; // anything else ("create", "new", …): leave alone

function readSlot(value: string, kind: IdKind): SlotResult {
  if (kind === "thread") {
    if (UUID_RE.test(value)) {
      const token = encodeThreadId(value);
      return token ? { kind: "plain", token } : null;
    }
    if (THREAD_TOKEN_RE.test(value)) {
      return decodeThreadId(value) ? { kind: "token" } : { kind: "invalid" };
    }
    return null;
  }
  if (PLAIN_ID_RE.test(value)) {
    const token = encodeId(value);
    return token ? { kind: "plain", token } : null;
  }
  if (TOKEN_RE.test(value)) {
    return decodeId(value) ? { kind: "token" } : { kind: "invalid" };
  }
  return null;
}

/** What the proxy should do with a page URL's IDs. */
export type EncryptedIdRoute =
  /** Plain IDs in the address bar: send the browser to their tokens. */
  | { action: "redirect"; pathname: string; search: string }
  /** A token that does not decode: render not-found. */
  | { action: "not-found" };

/**
 * Work out how a page URL's ID slots should be served. Pages receive tokens
 * as they are and hand them to the API, which reads them back.
 *
 * @param pathname The request's pathname.
 * @param searchParams The request's query parameters (not modified).
 * @returns The proxy's next step, or `null` when the URL needs nothing (no ID
 * slot, or only valid tokens) and passes through.
 */
export function resolveEncryptedIds(
  pathname: string,
  searchParams: URLSearchParams,
): EncryptedIdRoute | null {
  let tokenPath = pathname; // plain IDs swapped for tokens
  const tokenSearch = new URLSearchParams(searchParams);
  let hasPlain = false;

  for (const { pattern, kind } of PATH_ID_ROUTES) {
    const match = pattern.exec(pathname);
    if (!match) continue;
    const [, prefix, segment] = match;
    const slot = readSlot(segment, kind);
    if (slot?.kind === "invalid") return { action: "not-found" };
    if (slot?.kind === "plain") {
      tokenPath =
        prefix + slot.token + pathname.slice(prefix.length + segment.length);
      hasPlain = true;
    }
    break;
  }

  for (const { path, param, kind, list } of QUERY_ID_SLOTS) {
    if (!path.test(pathname)) continue;
    const values = searchParams.getAll(param);
    if (values.length === 0) continue;
    const tokenValues: string[] = [];
    for (const value of values) {
      const parts = list ? value.split(",") : [value];
      const slots = parts.map((part) => readSlot(part, kind));
      if (slots.some((slot) => slot?.kind === "invalid")) {
        return { action: "not-found" };
      }
      hasPlain ||= slots.some((slot) => slot?.kind === "plain");
      tokenValues.push(
        parts
          .map((part, index) => {
            const slot = slots[index];
            return slot?.kind === "plain" ? slot.token : part;
          })
          .join(","),
      );
    }
    // `set` keeps the parameter where it was in the address bar.
    tokenSearch.set(param, tokenValues[0]);
    tokenValues.slice(1).forEach((value) => tokenSearch.append(param, value));
  }

  if (!hasPlain) return null;
  const query = tokenSearch.toString();
  return {
    action: "redirect",
    pathname: tokenPath,
    search: query ? `?${query}` : "",
  };
}
