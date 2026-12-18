// Sign in with Apple (audit #6: the way back in without a password). The app gets an identity token from Apple
// on the phone; the server checks Apple signed it for this app before trusting the Apple user id (sub) or email.
// Checks: RS256 signature against Apple's published keys, issuer, audience (our bundle id), expiry, optional nonce.
import { createPublicKey, verify, createHash } from "node:crypto";
import { HttpError } from "./errors.ts";

export const APPLE_ISSUER = "https://appleid.apple.com";
export const APPLE_AUDIENCE = () => process.env.APPLE_BUNDLE_ID || "com.erlenco.sately";
type Jwk = { kid: string; kty?: string; n?: string; e?: string; [k: string]: unknown };
export type AppleClaims = { sub: string; email?: string; email_verified?: boolean | string; is_private_email?: boolean | string; nonce?: string; iss: string; aud: string; exp: number; iat: number };

let cache: { at: number; keys: Jwk[] } | null = null;
async function appleKeys(force = false): Promise<Jwk[]> {
  if (!force && cache && Date.now() - cache.at < 6 * 3600_000) return cache.keys;
  const res = await fetch(`${APPLE_ISSUER}/auth/keys`);
  if (!res.ok) throw new HttpError(503, "Sign in with Apple isn't answering right now. Please try again in a minute.");
  cache = { at: Date.now(), keys: ((await res.json()) as { keys: Jwk[] }).keys };
  return cache.keys;
}

const b64 = (s: string) => Buffer.from(s, "base64url");
const BAD = "Sign in with Apple didn't work. Please try again.";

/** Verifies an Apple identity token and returns its claims. `keys` and `now` are for tests. */
export async function verifyAppleToken(token: string, opts: { nonce?: string; keys?: Jwk[]; now?: number } = {}): Promise<AppleClaims> {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new HttpError(401, BAD);
  let header: { kid?: string; alg?: string }, claims: AppleClaims;
  try { header = JSON.parse(b64(parts[0]).toString()); claims = JSON.parse(b64(parts[1]).toString()); } catch { throw new HttpError(401, BAD); }
  if (header.alg !== "RS256" || !header.kid) throw new HttpError(401, BAD);
  let keys = opts.keys ?? await appleKeys();
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk && !opts.keys) { keys = await appleKeys(true); jwk = keys.find((k) => k.kid === header.kid); } // Apple rotated keys
  if (!jwk) throw new HttpError(401, BAD);
  const ok = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: "jwk" }), b64(parts[2]));
  if (!ok) throw new HttpError(401, BAD);
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  if (claims.iss !== APPLE_ISSUER || claims.aud !== APPLE_AUDIENCE() || !claims.sub || !(claims.exp > now)) throw new HttpError(401, BAD);
  // The app may send a raw nonce; Apple puts its SHA-256 (hex) in the token, which stops a stolen token being replayed.
  if (opts.nonce && claims.nonce !== createHash("sha256").update(opts.nonce).digest("hex") && claims.nonce !== opts.nonce) throw new HttpError(401, BAD);
  return claims;
}
export const truthy = (v: unknown) => v === true || v === "true";
