// Sign in with Google (row 40). Same idea as apple.ts: the phone gets an ID token, the server checks Google signed it
// for our app. GOOGLE_CLIENT_IDS = our own client ids, comma-separated (not secrets). Without it Google sign-in is off.
import { createHash } from "node:crypto";
import { HttpError } from "./errors.ts";
import { keySource, verifyIdToken, truthy, type Claims, type Jwk } from "./idtoken.ts";

export type GoogleClaims = Claims & { hd?: string; name?: string };
export const googleClientIds = () => (process.env.GOOGLE_CLIENT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);

const googleKeys = keySource("https://www.googleapis.com/oauth2/v3/certs", "Sign in with Google isn't answering right now. Please try again in a minute.");
const BAD = "Sign in with Google didn't work. Please try again.";

/** Verifies a Google ID token and returns its claims. The nonce is required: the token carries its SHA-256 (hex). */
export async function verifyGoogleToken(token: string, opts: { nonce: string; keys?: Jwk[]; now?: number; clientIds?: string[] }): Promise<GoogleClaims> {
  const claims = await verifyIdToken<GoogleClaims>(token, { getKeys: googleKeys, keys: opts.keys, now: opts.now,
    issuers: ["https://accounts.google.com", "accounts.google.com"], audiences: opts.clientIds ?? googleClientIds(), bad: BAD });
  if (!opts.nonce || claims.nonce !== createHash("sha256").update(opts.nonce).digest("hex")) throw new HttpError(401, BAD);
  return claims;
}

/** The email in the token, and whether Google can vouch for it today. It can for Gmail and Google Workspace (hd). Any other
 *  address was checked once, when the Google account was made, and may belong to someone else by now. */
export function googleEmail(c: GoogleClaims): { email: string | null; vouched: boolean } {
  const email = c.email?.trim().toLowerCase() || null;
  return { email, vouched: !!email && truthy(c.email_verified) && (email.endsWith("@gmail.com") || !!c.hd) };
}
