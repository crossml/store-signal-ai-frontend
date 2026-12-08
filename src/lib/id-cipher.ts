import { createCipheriv, createDecipheriv, createHash } from "node:crypto";

/**
 * Encrypted database IDs in page URLs.
 *
 * No page URL shows a raw database ID: `/helpdesk?ticket=154` reads
 * `/helpdesk?ticket=x7Qp2LmN0vRc4TfA9sKdEw` in the address bar. The proxy
 * (src/proxy.ts) does both directions, so pages and links keep using plain
 * IDs:
 *
 *  - A plain ID in the address bar (an old bookmark, a link in an email, a
 *    `router.push` with `ticket.id`) is redirected to its token.
 *  - A token is rewritten back to the ID for the render, so a page still gets
 *    `154` from `params` / `searchParams` while the browser keeps the token.
 *  - A token that does not decrypt (edited, or minted with another key)
 *    renders the not-found page instead of some other record.
 *
 * A token is the ID sealed in one AES-256 block next to a fixed marker:
 * the same ID always gives the same token, editing any character breaks the
 * marker (a forgery passes 1 time in 2^64), and it is 22 URL-safe characters.
 * Django reads the same tokens (core/middleware.py in the backend) with the
 * same `ID_CIPHER_KEY`.
 *
 * Server-only: the key must never reach the browser. Without a key nothing
 * is encrypted and URLs keep their plain IDs.
 */

/** Sealed in front of the ID; a block that decrypts to anything else is refused. */
const MARKER = Buffer.from("SSAI-ID1", "ascii");

/** Database IDs are Django BigAutoFields: positive, signed 64-bit. */
const MIN_ID = BigInt(1);
const MAX_ID = BigInt("9223372036854775807");

/** The exact shape of a token: one 16-byte block as unpadded base64url. */
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

/** A plain ID as it appears in a URL (19 digits hold any 64-bit ID). */
const PLAIN_ID_RE = /^\d{1,19}$/;

/**
 * Page URLs whose path names a record by ID: the path up to the ID is
 * captured first, the ID segment second. Siblings such as
 * `/campaign/campaigns/create` are left alone: only a plain ID or a token in
 * that segment is touched.
 */
const PATH_ID_ROUTES: RegExp[] = [
  /^(\/crm\/orders\/)([^/]+)$/,
  /^(\/crm\/customers\/)([^/]+)$/,
  /^(\/campaign\/campaigns\/)([^/]+)(?:\/edit)?$/,
  /^(\/campaign\/segments\/)([^/]+)\/edit$/,
  /^(\/campaign\/email-templates\/)([^/]+)\/edit$/,
  /^(\/campaign\/whatsapp-templates\/)([^/]+)\/edit$/,
  /^(\/knowledge\/items\/)([^/]+)$/,
  /^(\/knowledge\/articles\/)([^/]+)$/,
];

/** Page URLs whose query string names a record by ID: path → parameters. */
const QUERY_ID_PARAMS: Record<string, string[]> = {
  "/helpdesk": ["ticket"],
};

let cachedKey: { secret: string; key: Buffer } | null = null;
let warnedMissingKey = false;

/** The AES-256 key: `ID_CIPHER_KEY` hashed to 32 bytes, as Django does. */
function cipherKey(): Buffer | null {
  const secret = process.env.ID_CIPHER_KEY ?? "";
  if (!secret) {
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      console.warn("ID_CIPHER_KEY is not set: page URLs keep plain IDs.");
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

/** One AES-256 block, no chaining or padding: each token is a single block. */
function aesBlock(key: Buffer, block: Buffer, mode: "encrypt" | "decrypt") {
  const cipher =
    mode === "encrypt"
      ? createCipheriv("aes-256-ecb", key, null)
      : createDecipheriv("aes-256-ecb", key, null);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(block), cipher.final()]);
}

function seal(key: Buffer, id: bigint): string {
  const block = Buffer.alloc(16);
  MARKER.copy(block, 0);
  block.writeBigUInt64BE(id, 8);
  return aesBlock(key, block, "encrypt").toString("base64url");
}

function unseal(key: Buffer, token: string): bigint | null {
  if (!TOKEN_RE.test(token)) return null;
  const block = aesBlock(key, Buffer.from(token, "base64url"), "decrypt");
  if (!block.subarray(0, 8).equals(MARKER)) return null;
  const id = block.readBigUInt64BE(8);
  if (id < MIN_ID || id > MAX_ID) return null;
  // The last character carries 2 unused bits, so a few spellings decode to
  // the same block. Only the one we mint is accepted.
  return seal(key, id) === token ? id : null;
}

/**
 * Seal a database ID into its URL token.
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
 * Read a database ID back out of its URL token.
 *
 * @returns The ID as a decimal string (IDs can pass 2^53), or `null` when no
 * key is configured or `token` was not sealed with it.
 */
export function decryptId(token: string): string | null {
  const key = cipherKey();
  if (!key) return null;
  return unseal(key, token)?.toString() ?? null;
}

/** What one ID slot of a URL needs. */
type SlotResult =
  | { kind: "plain"; token: string } // plain ID: redirect to this token
  | { kind: "token"; id: string } // valid token: render with this ID
  | { kind: "invalid" } // token-shaped but does not decrypt
  | null; // anything else ("create", "new", …): leave alone

function readSlot(value: string): SlotResult {
  if (PLAIN_ID_RE.test(value)) {
    const token = encryptId(value);
    return token ? { kind: "plain", token } : null;
  }
  if (TOKEN_RE.test(value)) {
    const id = decryptId(value);
    return id ? { kind: "token", id } : { kind: "invalid" };
  }
  return null;
}

/** What the proxy should do with a page URL's IDs. */
export type EncryptedIdRoute =
  /** Plain IDs in the address bar: send the browser to their tokens. */
  | { action: "redirect"; pathname: string; search: string }
  /** Tokens: render the page for the IDs they seal, keeping the URL. */
  | { action: "rewrite"; pathname: string; search: string }
  /** A token that does not decrypt: render not-found. */
  | { action: "not-found" };

/**
 * Work out how a page URL's ID slots should be served.
 *
 * @param pathname The request's pathname.
 * @param searchParams The request's query parameters (not modified).
 * @returns The proxy's next step, or `null` when the URL carries no ID slot
 * (or no key is configured) and the request passes through unchanged.
 */
export function resolveEncryptedIds(
  pathname: string,
  searchParams: URLSearchParams,
): EncryptedIdRoute | null {
  if (!cipherKey()) return null;

  let plainPath = pathname; // plain IDs swapped for tokens
  let idPath = pathname; // tokens swapped for IDs
  const plainSearch = new URLSearchParams(searchParams);
  const idSearch = new URLSearchParams(searchParams);
  let hasPlain = false;
  let hasToken = false;

  for (const route of PATH_ID_ROUTES) {
    const match = route.exec(pathname);
    if (!match) continue;
    const [, prefix, segment] = match;
    const slot = readSlot(segment);
    if (slot?.kind === "invalid") return { action: "not-found" };
    const swap = (value: string) =>
      prefix + value + pathname.slice(prefix.length + segment.length);
    if (slot?.kind === "plain") {
      plainPath = swap(slot.token);
      hasPlain = true;
    } else if (slot?.kind === "token") {
      idPath = swap(slot.id);
      hasToken = true;
    }
    break;
  }

  for (const param of QUERY_ID_PARAMS[pathname] ?? []) {
    const values = searchParams.getAll(param);
    if (values.length === 0) continue;
    const slots = values.map(readSlot);
    if (slots.some((slot) => slot?.kind === "invalid")) {
      return { action: "not-found" };
    }
    plainSearch.delete(param);
    idSearch.delete(param);
    values.forEach((value, index) => {
      const slot = slots[index];
      plainSearch.append(param, slot?.kind === "plain" ? slot.token : value);
      idSearch.append(param, slot?.kind === "token" ? slot.id : value);
      hasPlain ||= slot?.kind === "plain";
      hasToken ||= slot?.kind === "token";
    });
  }

  const search = (params: URLSearchParams) => {
    const query = params.toString();
    return query ? `?${query}` : "";
  };
  if (hasPlain) {
    return {
      action: "redirect",
      pathname: plainPath,
      search: search(plainSearch),
    };
  }
  if (hasToken) {
    return { action: "rewrite", pathname: idPath, search: search(idSearch) };
  }
  return null;
}
