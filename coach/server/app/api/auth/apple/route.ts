// POST /api/auth/apple {identityToken, nonce?, name?}: signs in (or signs up) with Apple. Returns {token, userId, created}.
// An existing account with the same Apple-verified email is linked, so someone who forgot their password gets back
// into their own data. New accounts get the same free checks and limits as email signups.
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { q } from "@/lib/db.ts";
import { newUserFreeChecks, newUserWeekChecks } from "@/lib/subscription.ts";
import { hashPassword } from "@/lib/crypto.ts";
import { startSession } from "@/lib/auth.ts";
import { verifyAppleToken, truthy } from "@/lib/apple.ts";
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
  if (ip) await limit(`apple:${ip}`, 30, 900, "Too many tries. Please wait 15 minutes and try again.");
  const b = await body(req, Body);
  const c = await verifyAppleToken(b.identityToken, { nonce: b.nonce });
  const email = c.email && truthy(c.email_verified ?? true) ? c.email.trim().toLowerCase() : null;

  let [u] = await q<{ id: string }>("select id from users where apple_sub = $1", [c.sub]);
  if (!u && email) {
    [u] = await q<{ id: string }>("update users set apple_sub = $2 where email = $1 and apple_sub is null returning id", [email, c.sub]);
  }
  let created = false;
  if (!u) {
    if (ip) await limit(`signup:${ip}`, 10, 3600, "Too many new accounts from this network. Please try again in an hour.");
    // No password: a random one nobody knows, so only Apple can sign in to this account.
    [u] = await q<{ id: string }>(
      "insert into users (email, password_hash, name, apple_sub, week_checks_used, free_checks_left) values ($1, $2, $3, $4, $5, $6) returning id",
      [email ?? `${c.sub}@apple.sately.invalid`, await hashPassword(randomBytes(24).toString("hex")), b.name ?? "", c.sub, newUserWeekChecks(b.plan), newUserFreeChecks(b.plan)]);
    created = true;
  } else if (b.name) {
    await q("update users set name = $2 where id = $1 and name = ''", [u.id, b.name]);
  }
  return { token: await startSession(u.id), userId: u.id, created };
});
