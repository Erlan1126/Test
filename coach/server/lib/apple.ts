// Sign in with Apple (audit #6: the way back in without a password). The app gets an identity token from Apple
// on the phone; the server checks Apple signed it for this app before trusting the Apple user id (sub) or email.
import { createHash } from "node:crypto";
import { HttpError } from "./errors.ts";
import { keySource, verifyIdToken, type Claims, type Jwk } from "./idtoken.ts";
export { truthy } from "./idtoken.ts";

export const APPLE_ISSUER = "https://appleid.apple.com";
export const APPLE_AUDIENCE = () => process.env.APPLE_BUNDLE_ID || "com.erlenco.sately";
export type AppleClaims = Claims & { is_private_email?: boolean | string };

const appleKeys = keySource(`${APPLE_ISSUER}/auth/keys`, "Sign in with Apple isn't answering right now. Please try again in a minute.");
const BAD = "Sign in with Apple didn't work. Please try again.";

/** Verifies an Apple identity token and returns its claims. `keys` and `now` are for tests. */
export async function verifyAppleToken(token: string, opts: { nonce?: string; keys?: Jwk[]; now?: number } = {}): Promise<AppleClaims> {
  const claims = await verifyIdToken<AppleClaims>(token, { getKeys: appleKeys, keys: opts.keys, now: opts.now, issuers: [APPLE_ISSUER], audiences: [APPLE_AUDIENCE()], bad: BAD });
  // The app may send a raw nonce; Apple puts its SHA-256 (hex) in the token, which stops a stolen token being replayed.
  if (opts.nonce && claims.nonce !== createHash("sha256").update(opts.nonce).digest("hex") && claims.nonce !== opts.nonce) throw new HttpError(401, BAD);
  return claims;
}
