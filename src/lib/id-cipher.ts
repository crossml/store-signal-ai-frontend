import { createCipheriv, createDecipheriv, createHash } from "node:crypto";

/**
 * Encrypted database IDs.
 *
 * The dashboard never shows or handles a raw database ID: `/helpdesk?ticket=154`
 * reads `/helpdesk?ticket=x7Qp2LmN0vRc4TfA9sKdEw`, and an API response's
 * `{ "id": 125, "customer_id": 50 }` arrives as two tokens. The browser keeps
 * tokens end to end (in state, links and the requests it sends); only the
 * servers turn them back into IDs:
 *
 *  - Django (core/middleware.py in the backend) reads tokens in every request
 *    and seals the IDs in its responses, for requests sent with
 *    `X-Encrypted-Ids: 1` (src/redux/axios-config.tsx sends it).
 *  - This app's own API routes do the same through `withTenantRoute`
 *    (src/lib/with-tenant-route.ts), with `decodeQueryIds` and `encodeIds`.
 *  - The proxy (src/proxy.ts) sends a plain ID in the address bar (an old
 *    bookmark, a link in an email) to its token, and renders not-found for a
 *    token that does not decrypt (edited, or minted with another key).
 *
 * Two kinds of token, each tamper-evident and stable (the same ID always gives
 * the same token; editing any character breaks a marker, and a forgery passes
 * 1 time in 2^64):
 *
 *  - An integer ID is sealed in one AES-256 block next to a fixed marker:
 *    22 URL-safe characters.
 *  - A chat thread's UUID is sealed in two chained AES-256 blocks between two
 *    copies of a marker: 43 URL-safe characters. Other UUIDs (products,
 *    categories, collections) are left as they are.
 *
 * Server-only: the key must never reach the browser. Without a key nothing
 * is encrypted, but IDs still reach the browser as strings (their digits), so
 * forms, comparisons and URLs handle one type either way.
 */

/** Sealed in front of the ID; a block that decrypts to anything else is refused. */
const MARKER = Buffer.from("SSAI-ID1", "ascii");

/** Sealed on both sides of a thread's UUID, so each block carries a check. */
const THREAD_MARKER = Buffer.from("SSAI-TH1", "ascii");

/** Database IDs are Django BigAutoFields: positive, signed 64-bit. */
const MIN_ID = BigInt(1);
const MAX_ID = BigInt("9223372036854775807");

/** The exact shape of a token: one 16-byte block as unpadded base64url. */
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

/** The exact shape of a thread token: two 16-byte blocks as unpadded base64url. */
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

let cachedKey: { secret: string; key: Buffer } | null = null;
let warnedMissingKey = false;

/** The AES-256 key: `ID_CIPHER_KEY` hashed to 32 bytes, as Django does. */
function cipherKey(): Buffer | null {
  const secret = process.env.ID_CIPHER_KEY ?? "";
  if (!secret) {
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      console.warn("ID_CIPHER_KEY is not set: IDs are not encrypted.");
    }
    return null;
  }
  if (cachedKey?.secret !== secret) {
    cachedKey = {
      secret,
      key: createHash("sha256").update(secret, "utf8").digest(),
    };
  }
  return cachedKey.key;
}

/**
 * AES-256 without padding: a single block for an ID (ECB), or two blocks
 * chained from a zero IV for a thread (CBC), so the token is stable and an
 * edit to the first block also scrambles the second.
 */
function aes(
  key: Buffer,
  data: Buffer,
  mode: "encrypt" | "decrypt",
  chained = false,
) {
  const algorithm = chained ? "aes-256-cbc" : "aes-256-ecb";
  const iv = chained ? Buffer.alloc(16) : null;
  const cipher =
    mode === "encrypt"
      ? createCipheriv(algorithm, key, iv)
      : createDecipheriv(algorithm, key, iv);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(data), cipher.final()]);
}

function seal(key: Buffer, id: bigint): string {
  const block = Buffer.alloc(16);
  MARKER.copy(block, 0);
  block.writeBigUInt64BE(id, 8);
  return aes(key, block, "encrypt").toString("base64url");
}

function unseal(key: Buffer, token: string): bigint | null {
  if (!TOKEN_RE.test(token)) return null;
  const block = aes(key, Buffer.from(token, "base64url"), "decrypt");
  if (!block.subarray(0, 8).equals(MARKER)) return null;
  const id = block.readBigUInt64BE(8);
  if (id < MIN_ID || id > MAX_ID) return null;
  // The last character carries 2 unused bits, so a few spellings decode to
  // the same block. Only the one we mint is accepted.
  return seal(key, id) === token ? id : null;
}

function sealThread(key: Buffer, uuid: string): string {
  const raw = Buffer.from(uuid.replace(/-/g, ""), "hex");
  const plain = Buffer.concat([THREAD_MARKER, raw, THREAD_MARKER]);
  return aes(key, plain, "encrypt", true).toString("base64url");
}

function unsealThread(key: Buffer, token: string): string | null {
  if (!THREAD_TOKEN_RE.test(token)) return null;
  const plain = aes(key, Buffer.from(token, "base64url"), "decrypt", true);
  if (
    !plain.subarray(0, 8).equals(THREAD_MARKER) ||
    !plain.subarray(24).equals(THREAD_MARKER)
  ) {
    return null;
  }
  const hex = plain.subarray(8, 24).toString("hex");
  const uuid = [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
  // As for IDs, the last character carries 2 unused bits.
  return sealThread(key, uuid) === token ? uuid : null;
}

/**
 * Seal a database ID into its token.
 *
 * @returns The token, or `null` when no key is configured or `id` is not a
 * positive 64-bit integer.
 */
export function encryptId(id: number | bigint | string): string | null {
  const key = cipherKey();
  if (!key) return null;
  let value: bigint;
  try {
    value = BigInt(id);
  } catch {
    return null;
  }
  if (value < MIN_ID || value > MAX_ID) return null;
  return seal(key, value);
}

/**
 * Read a database ID back out of its token.
 *
 * @returns The ID as a decimal string (IDs can pass 2^53), or `null` when no
 * key is configured or `token` was not sealed with it.
 */
export function decryptId(token: string): string | null {
  const key = cipherKey();
  if (!key) return null;
  return unseal(key, token)?.toString() ?? null;
}

/**
 * Seal a chat thread's UUID into its token.
 *
 * @returns The token, or `null` when no key is configured or `uuid` is not a
 * UUID.
 */
export function encryptThreadId(uuid: string): string | null {
  const key = cipherKey();
  if (!key || !UUID_RE.test(uuid)) return null;
  return sealThread(key, uuid.toLowerCase());
}

/**
 * Read a chat thread's UUID back out of its token.
 *
 * @returns The UUID (lowercase, hyphenated), or `null` when no key is
 * configured or `token` was not sealed with it.
 */
export function decryptThreadId(token: string): string | null {
  const key = cipherKey();
  if (!key) return null;
  return unsealThread(key, token);
}

/**
 * Check a page's record segment, e.g. the `[orderId]` of `/crm/orders/…`.
 * The proxy has already sent a plain ID to its token, so a page only meets a
 * token, or something that is not one.
 *
 * @returns The segment for the page to use: a token that decrypts, or a
 * plain ID when no key is configured (IDs then stay plain). `null` for
 * anything else, for the page to render not-found.
 */
export function readRouteId(value: string): string | null {
  if (!cipherKey()) {
    return PLAIN_ID_RE.test(value) && BigInt(value) >= MIN_ID ? value : null;
  }
  return decryptId(value) ? value : null;
}

/**
 * Read whichever kind of token `value` is.
 *
 * @returns The ID as a decimal string, the thread's UUID, or `null` when
 * `value` is neither.
 */
export function decryptToken(value: string): string | null {
  return decryptId(value) ?? decryptThreadId(value);
}

/**
 * Replace the tokens in a query value: whole, or comma-separated parts (lists
 * of IDs travel comma-joined).
 *
 * @returns The value with each token replaced by its ID, or `null` when no
 * part of it decrypted.
 */
function decryptText(value: string): string | null {
  const parts = value.split(",");
  const decoded = parts.map(decryptToken);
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
  if (!cipherKey()) return;
  for (const [name, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      query[name] = value.map((item) => decryptText(item) ?? item);
    } else if (typeof value === "string") {
      query[name] = decryptText(value) ?? value;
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
 * Seal one JSON value.
 *
 * @param value The value.
 * @param key The key it sits under (a list passes its own on).
 * @param sealed Whether a key is configured. Without one an ID still goes out
 * as a string (its digits), so the client meets one type either way.
 */
function encodeValue(value: unknown, key: string, sealed: boolean): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => encodeValue(item, key, sealed));
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([itemKey, item]) => [
        itemKey,
        OPAQUE_KEYS.has(itemKey) ? item : encodeValue(item, itemKey, sealed),
      ]),
    );
  }
  if (typeof value === "string" && (THREAD_KEYS.has(key) || key === "id")) {
    // These routes select no UUID but a thread's, so a UUID `id` is a thread.
    return encryptThreadId(value) ?? value;
  }
  if (
    typeof value === "number" &&
    ROW_KEYS.has(key) &&
    Number.isSafeInteger(value) &&
    value >= 1
  ) {
    return sealed ? (encryptId(value) ?? value) : String(value);
  }
  return value;
}

/**
 * Seal the database IDs in an API route's JSON body, at any depth.
 *
 * Only integers under an ID key (see `ROW_KEYS`) and thread UUIDs are sealed,
 * so counts, prices and external IDs keep their values. A message's saved
 * content (`OPAQUE_KEYS`) is left as it is. Dates and other class instances
 * are left for `JSON.stringify`.
 *
 * @param body The body about to be sent with `res.json`.
 * @returns The body with each ID replaced by its token, or without a key by
 * its digits as a string.
 */
export function encodeIds<T>(body: T): T {
  return encodeValue(body, "", cipherKey() !== null) as T;
}

/** What one ID slot of a page URL needs. */
type SlotResult =
  | { kind: "plain"; token: string } // plain ID: redirect to this token
  | { kind: "token" } // valid token: render as it is
  | { kind: "invalid" } // token-shaped but does not decrypt
  | null; // anything else ("create", "new", …): leave alone

function readSlot(value: string, kind: IdKind): SlotResult {
  if (kind === "thread") {
    if (UUID_RE.test(value)) {
      const token = encryptThreadId(value);
      return token ? { kind: "plain", token } : null;
    }
    if (THREAD_TOKEN_RE.test(value)) {
      return decryptThreadId(value) ? { kind: "token" } : { kind: "invalid" };
    }
    return null;
  }
  if (PLAIN_ID_RE.test(value)) {
    const token = encryptId(value);
    return token ? { kind: "plain", token } : null;
  }
  if (TOKEN_RE.test(value)) {
    return decryptId(value) ? { kind: "token" } : { kind: "invalid" };
  }
  return null;
}

/** What the proxy should do with a page URL's IDs. */
export type EncryptedIdRoute =
  /** Plain IDs in the address bar: send the browser to their tokens. */
  | { action: "redirect"; pathname: string; search: string }
  /** A token that does not decrypt: render not-found. */
  | { action: "not-found" };

/**
 * Work out how a page URL's ID slots should be served. Pages receive tokens
 * as they are and hand them to the API, which reads them back.
 *
 * @param pathname The request's pathname.
 * @param searchParams The request's query parameters (not modified).
 * @returns The proxy's next step, or `null` when the URL needs nothing (no ID
 * slot, only valid tokens, or no key configured) and passes through.
 */
export function resolveEncryptedIds(
  pathname: string,
  searchParams: URLSearchParams,
): EncryptedIdRoute | null {
  if (!cipherKey()) return null;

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
