// POST /api/auth/google {identityToken, nonce, name?, plan?}: signs in (or signs up) with Google. Returns {token, userId, created}.
// Same shape and account rules as /api/auth/apple (lib/link.ts). 404 google_off until GOOGLE_CLIENT_IDS is set.
// 409 email_taken: that email has an account and Google can't vouch for the address (lib/google.ts).
import { z } from "zod";
import { q } from "@/lib/db.ts";
import { verifyGoogleToken, googleClientIds, googleEmail } from "@/lib/google.ts";
import { signInWith, emailTaken } from "@/lib/link.ts";
import { HttpError } from "@/lib/errors.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  identityToken: z.string().min(20).max(5000),
  nonce: z.string().min(16).max(200),
  name: z.string().trim().max(60).optional(),
  plan: z.number().int().min(1).max(99).optional(),
});

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  if (!googleClientIds().length) throw new HttpError(404, "Sign in with Google isn't available yet. Please use your email.", "google_off");
  const ip = ipKey(req);
  if (ip) await limit(`google:${ip}`, 200, 900, "Too many tries. Please wait 15 minutes and try again.");
  const b = await body(req, Body);
  const c = await verifyGoogleToken(b.identityToken, { nonce: b.nonce });
  const { email, vouched } = googleEmail(c);
  if (email && !vouched) {
    const known = await q("select 1 from users where google_sub = $1", [c.sub]);
    if (!known.length && (await q("select 1 from users where email = $1", [email])).length) throw emailTaken();
  }
  return signInWith("google", { sub: c.sub, email: vouched ? email : null, name: b.name, plan: b.plan }, ip);
});
