import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
} from "node:crypto";

/**
 * Encryption middleware, this app's server side: the twin of the backend's
 * `core/encryption_middleware.py`. Both follow the same rules and make the
 * same tokens; change them together. `proxy.ts` checks page URLs with it and
 * `with-tenant-route.ts` runs every `/api` route through it.
 *
 * Id tokens (`/api` responses, `/api` query and path params, page URLs): the
 * value of an id key goes out as a token, `id_…`, when it is an integer or a
 * uuid; every token coming in becomes the id again. An id key is `id`, any
 * key ending in `_id` or `_ids`, and the models' relation names. Under JSON
 * columns the data is the shops' own, so only the JSON id keys there are ours.
 * Real ids are still accepted. Which keys those are comes from the backend,
 * read from its models (`loadIdKeys`), so a new model needs no change here.
 *
 * A token is `id_<base64url(IV + ciphertext + tag)>`: the id encrypted with
 * AES-256-GCM under ENCRYPTION_KEY; the IV comes from the id, so one id always
 * gives the same token. ENCRYPTION_KEY must never reach the browser.
 */

/**
 * Which keys hold ids, as the backend's middleware works them out from its
 * models. `relations`: relation name -> [holds a list of ids, the kind of id,
 * or null for either]. A to-many name holds a list ("tickets": 5 is a count),
 * and a key holds only its kind of id (our products have uuids, so a number
 * under `product_id` is the shop's). `jsonColumns`: the shops' own data, where
 * only `jsonIds` are ours (one id, or records whose `id` is ours). `notIds`:
 * id-looking keys that hold other things (as does any key with "external").
 */
type IdKeys = {
  relations: Record<string, [boolean, "int" | "uuid" | null]>;
  jsonColumns: Set<string>;
  jsonIds: Record<string, "one" | "records">;
  notIds: Set<string>;
};

// The backend's ID_KEYS_PATH (core/encryption_middleware.py), on the same
// base URL as `createAPIUrl(…, "django")`.
const ID_KEYS_URL = `${(
  process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "")}/api/encryption/id-keys/`;
const ID_KEYS_TTL_MS = 10 * 60_000;
const ID_KEYS_RETRY_MS = 60_000;

let idKeys: IdKeys | undefined;
let idKeysExpire = 0;
let idKeysLoading: Promise<void> | undefined;

/**
 * Load the backend's id key rules, which `encodeIds` needs; refreshed every
 * few minutes, so a new model's keys arrive without a restart. A failed
 * refresh keeps the last rules; it throws only when there are none yet.
 */
export function loadIdKeys(accessToken: string): Promise<void> {
  if (idKeys && Date.now() < idKeysExpire) return Promise.resolve();
  idKeysLoading ??= (async () => {
    try {
      const res = await fetch(ID_KEYS_URL, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(`Id key rules: HTTP ${res.status}`);
      const body = await res.json();
      idKeys = {
        relations: body.relations,
        jsonColumns: new Set(body.json_columns),
        jsonIds: body.json_ids,
        notIds: new Set(body.not_ids),
      };
      idKeysExpire = Date.now() + ID_KEYS_TTL_MS;
    } catch (err) {
      if (!idKeys) throw err;
      console.error("Keeping the last id key rules:", err);
      idKeysExpire = Date.now() + ID_KEYS_RETRY_MS;
    } finally {
      idKeysLoading = undefined;
    }
  })();
  return idKeysLoading;
}

const ID_TOKEN_RE = /^id_[A-Za-z0-9_-]{40,400}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A handover's chat marker id: "<assignment id>-joined". */
const MARKER_ID_RE = /^(\d+)-([a-z_]+)$/;
const ID_TOKEN_AAD = Buffer.from("store-signal-public-id");

const idTokenKeys = () => {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("ENCRYPTION_KEY is not set.");
  return {
    enc: createHash("sha256").update(`url-id-enc:${secret}`).digest(),
    iv: createHash("sha256").update(`url-id-iv:${secret}`).digest(),
  };
};

/** Whether a value can be an id of that kind (either kind when null). */
const isIdValue = (value: unknown, kind: "int" | "uuid" | null = null) =>
  (typeof value === "number" && Number.isInteger(value) && kind !== "uuid") ||
  (typeof value === "string" && UUID_RE.test(value) && kind !== "int");

/** The token for an id (an integer or a uuid); anything else as is. */
function encodeId<T>(value: T): T | string {
  if (!isIdValue(value)) return value;
  const text = Buffer.from(
    typeof value === "number"
      ? `i:${value}`
      : `u:${String(value).toLowerCase()}`,
  );
  const key = idTokenKeys();
  const iv = createHmac("sha256", key.iv).update(text).digest().subarray(0, 12);
  const cipher = createCipheriv("aes-256-gcm", key.enc, iv);
  cipher.setAAD(ID_TOKEN_AAD);
  const data = Buffer.concat([cipher.update(text), cipher.final()]);
  const body = Buffer.concat([iv, data, cipher.getAuthTag()]);
  return `id_${body.toString("base64url")}`;
}

/** Whether a value is shaped like a token (valid or not). */
const isIdToken = (value: unknown): value is string =>
  typeof value === "string" && ID_TOKEN_RE.test(value);

/** The id inside a token (a number or a uuid), or null when it is not ours. */
function decodeId(token: string): number | string | null {
  if (!isIdToken(token)) return null;
  const data = Buffer.from(token.slice(3), "base64url");
  if (data.length < 29) return null;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      idTokenKeys().enc,
      data.subarray(0, 12),
    );
    decipher.setAAD(ID_TOKEN_AAD);
    decipher.setAuthTag(data.subarray(-16));
    const text = Buffer.concat([
      decipher.update(data.subarray(12, -16)),
      decipher.final(),
    ]).toString();
    return text.startsWith("i:") ? Number(text.slice(2)) : text.slice(2);
  } catch {
    return null;
  }
}

/** The id behind a token, or the value itself when it is not one. */
export const toRawId = (value: unknown) =>
  isIdToken(value) ? (decodeId(value) ?? value) : value;

/** A value shaped like an id token that is not one of ours. */
export class InvalidIdToken extends Error {}

/** A text value (or a comma-separated list) with each token as its id. */
function decodeTextIds(value: string): string {
  return value
    .split(",")
    .map((part) => {
      if (!isIdToken(part)) return part;
      const id = decodeId(part);
      if (id === null) throw new InvalidIdToken(part);
      return String(id);
    })
    .join(",");
}

/** `req.query` (path params included) with every token as its id. */
export function decodeQueryIds(
  query: Partial<Record<string, string | string[]>>,
): Partial<Record<string, string | string[]>> {
  const out: Partial<Record<string, string | string[]>> = {};
  for (const [key, value] of Object.entries(query)) {
    out[key] = Array.isArray(value)
      ? value.map(decodeTextIds)
      : value === undefined
        ? value
        : decodeTextIds(value);
  }
  return out;
}

/** Whether a key's value is one of our ids (a list of them, to-many). */
function isId(keys: IdKeys, key: string, value: unknown): boolean {
  if (keys.notIds.has(key) || key.includes("external")) return false;
  let many: boolean;
  let kind: "int" | "uuid" | null = null;
  if (keys.relations[key]) [many, kind] = keys.relations[key];
  else if (key === "id" || key.endsWith("_id")) many = false;
  else if (key.endsWith("_ids")) many = true;
  else return false;
  return many
    ? Array.isArray(value) && value.every((x) => isIdValue(x, kind))
    : isIdValue(value, kind);
}

/** A JSON column's content with only its JSON id keys as tokens. */
function encodeJsonColumnIds(
  keys: IdKeys,
  value: unknown,
  key?: string,
): unknown {
  if (Array.isArray(value))
    return value.map((v) => encodeJsonColumnIds(keys, v, key));
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const ours =
      (k === "id" && key !== undefined && keys.jsonIds[key] === "records") ||
      keys.jsonIds[k] === "one";
    out[k] = ours ? encodeId(v) : encodeJsonColumnIds(keys, v, k);
  }
  return out;
}

/** A response body with every id as a token. Needs `loadIdKeys` first. */
export function encodeIds(value: unknown): unknown {
  if (!idKeys) throw new Error("Id key rules are not loaded (loadIdKeys).");
  const keys = idKeys;
  const encode = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(encode);
    if (!value || typeof value !== "object") return value;
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
      const marker =
        k === "id" && typeof v === "string" ? MARKER_ID_RE.exec(v) : null;
      if (marker && record.type === "handler_event") {
        out[k] = `${encodeId(Number(marker[1]))}-${marker[2]}`;
      } else if (keys.jsonColumns.has(k)) {
        out[k] = encodeJsonColumnIds(keys, v);
      } else if (isId(keys, k, v)) {
        out[k] = Array.isArray(v) ? v.map(encodeId) : encodeId(v);
      } else {
        out[k] = encode(v);
      }
    }
    return out;
  };
  return encode(value);
}

/** Page routes whose path carries a record id. */
const PAGE_PATHS = [
  /^\/crm\/customers\/([^/]+)/,
  /^\/crm\/orders\/([^/]+)/,
  /^\/threads\/([^/]+)/,
  /^\/knowledge\/(?:items|articles)\/([^/]+)/,
  /^\/campaign\/campaigns\/([^/]+)/,
  /^\/campaign\/segments\/([^/]+)/,
  /^\/campaign\/email-templates\/([^/]+)/,
  /^\/campaign\/whatsapp-templates\/([^/]+)/,
];
/** Page query params that carry a record id: page -> params. */
const PAGE_PARAMS: Record<string, string[]> = {
  "/helpdesk": ["ticket"],
  "/support": ["chat"],
  "/crm/orders": ["customer"],
  "/threads": ["before_thread_id"],
};

/** Whether URL text is a real id: digits or a uuid. */
const isRawId = (text: string) => /^\d+$/.test(text) || UUID_RE.test(text);
/** URL text as an id: digits are a number, a uuid stays text. */
const toId = (text: string) => (/^\d+$/.test(text) ? Number(text) : text);

/**
 * How a page URL's ids check out: `"ok"`; `"not-found"` when its path holds a
 * token that is not ours; or the URL to send the browser to instead, with its
 * real ids (e.g. from an email link) swapped for tokens and its bad tokens in
 * query params dropped.
 */
export function checkPageUrl(
  pathname: string,
  params: URLSearchParams,
): "ok" | "not-found" | { redirect: string } {
  let path = pathname;
  for (const re of PAGE_PATHS) {
    const segment = re.exec(pathname)?.[1];
    if (segment === undefined) continue;
    const value = decodeURIComponent(segment);
    if (isIdToken(value)) {
      if (decodeId(value) === null) return "not-found";
    } else if (isRawId(value)) {
      path = path.replace(segment, String(encodeId(toId(value))));
    }
  }
  const query = new URLSearchParams(params);
  for (const param of PAGE_PARAMS[pathname.replace(/\/+$/, "") || "/"] ?? []) {
    const value = params.get(param);
    if (value === null) continue;
    if (isIdToken(value)) {
      if (decodeId(value) === null) query.delete(param);
    } else if (isRawId(value)) {
      query.set(param, String(encodeId(toId(value))));
    }
  }
  const search = query.toString();
  if (path === pathname && search === params.toString()) return "ok";
  return { redirect: search ? `${path}?${search}` : path };
}
