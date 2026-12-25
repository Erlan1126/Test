// POST /api/auth/apple {identityToken, nonce?, name?}: signs in (or signs up) with Apple. Returns {token, userId, created}.
// An existing account with the same Apple-verified email is linked, so someone who forgot their password gets back
// into their own data (rules in lib/link.ts). New accounts get the same free checks and limits as email signups.
import { z } from "zod";
import { verifyAppleToken, truthy } from "@/lib/apple.ts";
import { signInWith } from "@/lib/link.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  identityToken: z.string().min(20).max(5000),
  nonce: z.string().max(200).optional(),
  // Apple sends the name only the first time, to the phone; the app passes it on.
  name: z.string().trim().max(60).optional(),
  plan: z.number().int().min(1).max(99).optional(),
});

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const ip = ipKey(req);
  if (ip) await limit(`apple:${ip}`, 200, 900, "Too many tries. Please wait 15 minutes and try again.");
  const b = await body(req, Body);
  const c = await verifyAppleToken(b.identityToken, { nonce: b.nonce });
  const email = c.email && truthy(c.email_verified ?? true) ? c.email.trim().toLowerCase() : null;
  return signInWith("apple", { sub: c.sub, email, name: b.name, plan: b.plan }, ip);
});
