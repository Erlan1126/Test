// Checks a sign-in token (OpenID Connect ID token) from Apple or Google: RS256 signature against the company's
// published keys, issuer, audience (our own app), expiry. What each company adds is in apple.ts and google.ts.
import { createPublicKey, verify } from "node:crypto";
import { HttpError } from "./errors.ts";

export type Jwk = { kid: string; kty?: string; n?: string; e?: string; [k: string]: unknown };
export type Claims = { sub: string; email?: string; email_verified?: boolean | string; nonce?: string; iss: string; aud: string; exp: number; iat: number; [k: string]: unknown };
export const truthy = (v: unknown) => v === true || v === "true";

/** The company's current public keys, kept for 6 hours. `force` fetches again (they change their keys). */
export function keySource(url: string, down: string) {
  let cache: { at: number; keys: Jwk[] } | null = null;
  return async (force = false): Promise<Jwk[]> => {
    if (!force && cache && Date.now() - cache.at < 6 * 3600_000) return cache.keys;
    const res = await fetch(url);
    if (!res.ok) throw new HttpError(503, down);
    cache = { at: Date.now(), keys: ((await res.json()) as { keys: Jwk[] }).keys };
    return cache.keys;
  };
}

const b64 = (s: string) => Buffer.from(s, "base64url");
export async function verifyIdToken<T extends Claims>(token: string, o: { getKeys: (force?: boolean) => Promise<Jwk[]>; keys?: Jwk[]; now?: number; issuers: string[]; audiences: string[]; bad: string }): Promise<T> {
  const bad = () => new HttpError(401, o.bad);
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw bad();
  let header: { kid?: string; alg?: string }, claims: T;
  try { header = JSON.parse(b64(parts[0]).toString()); claims = JSON.parse(b64(parts[1]).toString()); } catch { throw bad(); }
  if (header?.alg !== "RS256" || !header.kid || !claims) throw bad();
  const find = (keys: Jwk[]) => keys.find((k) => k.kid === header.kid);
  let jwk = find(o.keys ?? await o.getKeys());
  if (!jwk && !o.keys) jwk = find(await o.getKeys(true)); // they changed their keys
  if (!jwk) throw bad();
  if (!verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: "jwk" }), b64(parts[2]))) throw bad();
  const now = Math.floor((o.now ?? Date.now()) / 1000);
  if (!o.issuers.includes(claims.iss) || !o.audiences.includes(claims.aud) || !claims.sub || !(claims.exp > now)) throw bad();
  return claims;
}
