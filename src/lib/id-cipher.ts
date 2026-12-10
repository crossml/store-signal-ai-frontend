/**
 * Database IDs as tokens, byte for byte the ones Django's core/middleware.py
 * makes, so the browser never sees a raw ID.
 *
 * An integer ID and a UUID are handled the same way: a token is unpadded
 * base64url of an 8-byte tag followed by the ID's text XORed with a keystream.
 * The tag and the keystream are HMAC-SHA512 keyed with ID_CIPHER_KEY, the same
 * value as the backend's, so only the servers can read or make a token. It is
 * a key for IDs only: NEXTAUTH_SECRET and Django's SECRET_KEY sign logins.
 * Server only (pages, API routes): ID_CIPHER_KEY has no NEXT_PUBLIC_ prefix,
 * so it never reaches the browser.
 *
 * Django's core/tests.py and src/lib/__tests__/id-cipher.test.ts check both
 * sides against the same fixed tokens.
 */

import { createHmac } from "crypto";
import z from "zod";

/** HMAC-SHA512 of `data`, keyed with ID_CIPHER_KEY (the backend's too). */
const sign = (data: Buffer) =>
  createHmac("sha512", process.env.ID_CIPHER_KEY!).update(data).digest();

/** XOR `data` with the keystream for `tag`. The same call undoes it. */
function mask(data: Buffer, tag: Buffer): Buffer {
  const stream = sign(tag);
  return Buffer.from(data.map((byte, index) => byte ^ stream[index]));
}

/**
 * The token for an ID, an integer or a UUID alike. A row that names a relation
 * without `_id` (`customer`, `preset`) encodes it with this, as Django does.
 */
export function encodeId(id: number | string): string {
  const raw = Buffer.from(String(id));
  const tag = sign(raw).subarray(0, 8);
  return Buffer.concat([tag, mask(raw, tag)]).toString("base64url");
}

/** The ID in a token, or `null` when `token` is not one. */
export function decodeId(token: string): string | null {
  const raw = Buffer.from(token, "base64url");
  const id = mask(raw.subarray(8), raw.subarray(0, 8)).toString();
  // Re-encoding must give back the same token: this checks the tag.
  return encodeId(id) === token ? id : null;
}

/**
 * Decode a value that is a token, or a comma list made only of tokens. Any
 * other text, such as a search with a dashboard link in it, stays as it is.
 */
function decodeValue(value: string): string {
  const ids = value.split(",").map(decodeId);
  return ids.every((id) => id !== null) ? ids.join(",") : value;
}

/**
 * An old link with plain IDs (a bookmark, an older email): the same link with
 * each ID as its token, or `null` when it has none. A path segment that is a
 * positive integer or a UUID is an ID, and so are the `ticket` (help desk)
 * and `chat` (support) parameters; other parameters (`page=2`) are not.
 */
export function tokenizeLink(url: URL): URL | null {
  const tokenize = (value: string) => {
    const number = Number(value);
    const isId =
      (Number.isSafeInteger(number) &&
        number > 0 &&
        String(number) === value) ||
      z.guid().safeParse(value).success;
    return isId ? encodeId(value.toLowerCase()) : value;
  };
  const link = new URL(url);
  link.pathname = url.pathname.split("/").map(tokenize).join("/");
  for (const name of ["ticket", "chat"]) {
    const value = link.searchParams.get(name);
    if (value && tokenize(value) !== value) {
      link.searchParams.set(name, tokenize(value));
    }
  }
  return link.href === url.href ? null : link;
}

/** A page's record segment (`[orderId]`): itself when a token, else `null`. */
export const readRouteId = (value: string) => (decodeId(value) ? value : null);

/** Replace the tokens in an API route's query (path params included), in place. */
export function decodeQueryIds(
  query: Partial<Record<string, string | string[]>>,
): void {
  for (const [name, value] of Object.entries(query)) {
    query[name] = Array.isArray(value)
      ? value.map(decodeValue)
      : value && decodeValue(value);
  }
}

/**
 * Encode the IDs in an API route's JSON body, at any depth: positive integers
 * and UUIDs under `id`, `*_id` or `*_ids`. Other text there (a ticket
 * number, a Shopify ID, which these routes send as text) stays as it is, and
 * so does a message's saved content (`json_content`).
 */
export function encodeIds<T>(body: T, key = ""): T {
  if (Array.isArray(body)) {
    return body.map((item) => encodeIds(item, key)) as T;
  }
  if ((body as object | null)?.constructor === Object) {
    return Object.fromEntries(
      Object.entries(body as object).map(([name, item]) => [
        name,
        name === "json_content" ? item : encodeIds(item, name),
      ]),
    ) as T;
  }
  const isIdKey = key === "id" || key.endsWith("_id") || key.endsWith("_ids");
  const isId =
    (typeof body === "number" && Number.isSafeInteger(body) && body > 0) ||
    z.guid().safeParse(body).success;
  return (isIdKey && isId ? encodeId(body as number | string) : body) as T;
}
