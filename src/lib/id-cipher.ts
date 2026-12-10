/**
 * Database IDs as tokens, byte for byte the ones Django's core/middleware.py
 * makes, so the browser never sees a raw ID.
 *
 * An integer ID and a UUID are handled the same way: a token is unpadded
 * base64url of an 8-byte tag followed by the ID's text XORed with a keystream.
 * The tag and the keystream are HMAC-SHA512 keyed with NEXTAUTH_SECRET, which
 * holds the same value as the backend's DJ_SECRET_KEY, so only the servers can
 * read or make a token. Server only (pages, API routes): NEXTAUTH_SECRET has no
 * NEXT_PUBLIC_ prefix, so it never reaches the browser.
 */

import { createHmac } from "crypto";
import z from "zod";

/** HMAC-SHA512 of `data`, keyed with NEXTAUTH_SECRET (= Django's DJ_SECRET_KEY). */
const sign = (data: Buffer) =>
  createHmac("sha512", process.env.NEXTAUTH_SECRET!).update(data).digest();

/** XOR `data` with the keystream for `tag`. The same call undoes it. */
function mask(data: Buffer, tag: Buffer): Buffer {
  const stream = sign(tag);
  return Buffer.from(data.map((byte, index) => byte ^ stream[index]));
}

/** The token for an ID, an integer or a UUID alike. */
function encodeId(id: number | string): string {
  const raw = Buffer.from(String(id));
  const tag = sign(raw).subarray(0, 8);
  return Buffer.concat([tag, mask(raw, tag)]).toString("base64url");
}

/** The ID in a token, or `null` when `token` is not one. */
function decodeId(token: string): string | null {
  const raw = Buffer.from(token, "base64url");
  const id = mask(raw.subarray(8), raw.subarray(0, 8)).toString();
  // Re-encoding must give back the same token: this checks the tag.
  return encodeId(id) === token ? id : null;
}

/** A page's record segment (`[orderId]`): itself when a token, else `null`. */
export const readRouteId = (value: string) => (decodeId(value) ? value : null);

/** Replace the tokens in an API route's query (path params included), in place. */
export function decodeQueryIds(
  query: Partial<Record<string, string | string[]>>,
): void {
  const decode = (text: string) =>
    text.replace(/[\w-]+/g, (part) => decodeId(part) ?? part);
  for (const [name, value] of Object.entries(query)) {
    query[name] = Array.isArray(value)
      ? value.map(decode)
      : value && decode(value);
  }
}

/**
 * Encode the IDs in an API route's JSON body, at any depth, as Django does:
 * positive integers and UUIDs under `id`, `*_id` or `*_ids`. Other text there
 * (a ticket number, a Shopify order ID) stays as it is, and so does a
 * message's saved content (`json_content`).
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
