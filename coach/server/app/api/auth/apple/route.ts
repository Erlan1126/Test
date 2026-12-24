// POST /api/auth/apple {identityToken, nonce?, name?}: signs in (or signs up) with Apple. Returns {token, userId, created}.
// An existing account with the same Apple-verified email is linked, so someone who forgot their password gets back
// into their own data. Email sign-up never checks that the address is yours, so someone else may have made that account:
// unless a reset code from that inbox was used, linking replaces its password and signs out every phone.
// New accounts get the same free checks and limits as email signups.
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { q } from "@/lib/db.ts";
import { newUserFreeChecks, newUserWeekChecks } from "@/lib/subscription.ts";
import { hashPassword } from "@/lib/crypto.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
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

// A random password nobody knows, so only Apple (or a reset code) can open the account.
const noPassword = () => hashPassword(randomBytes(24).toString("hex"));

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const ip = ipKey(req);
  if (ip) await limit(`apple:${ip}`, 30, 900, "Too many tries. Please wait 15 minutes and try again.");
  const b = await body(req, Body);
  const c = await verifyAppleToken(b.identityToken, { nonce: b.nonce });
  const email = c.email && truthy(c.email_verified ?? true) ? c.email.trim().toLowerCase() : null;

  const bySub = async () => (await q<{ id: string }>("select id from users where apple_sub = $1", [c.sub]))[0];
  let u: { id: string } | undefined = await bySub();
  if (!u && email) {
    // Two steps on purpose. First the old password stops working. Then the link signs out every phone, and by then it
    // sees each login that got in just before. In one step, a login in the same moment survived.
    const unconfirmed = "not exists (select 1 from password_resets r where r.user_id = users.id and r.used_at is not null)";
    await q(`update users set password_hash = $2 where email = $1 and apple_sub is null and ${unconfirmed}`, [email, await noPassword()]);
    // The yes to AI was that first person's too, so the owner is asked.
    [u] = await q<{ id: string }>(
      `with linked as (
         update users set apple_sub = $2, ai_consent = case when ${unconfirmed} then null else ai_consent end,
             ai_consent_at = case when ${unconfirmed} then null else ai_consent_at end,
             ai_consent_version = case when ${unconfirmed} then null else ai_consent_version end
          where email = $1 and apple_sub is null returning id, ${unconfirmed} as unconfirmed),
       signed_out as (delete from sessions s using linked l where s.user_id = l.id and l.unconfirmed)
       select id from linked`, [email, c.sub]);
    u ??= await bySub(); // a double tap: the other request linked it
  }
  let created = false;
  if (!u) {
    if (ip) await limit(`signup:${ip}`, 10, 3600, "Too many new accounts from this network. Please try again in an hour.");
    [u] = await q<{ id: string }>(
      "insert into users (email, password_hash, name, apple_sub, week_checks_used, free_checks_left) values ($1, $2, $3, $4, $5, $6) on conflict do nothing returning id",
      [email ?? `${c.sub}@apple.sately.invalid`, await noPassword(), b.name ?? "", c.sub, newUserWeekChecks(b.plan), newUserFreeChecks(b.plan)]);
    created = !!u;
    u ??= await bySub(); // a double tap: the other request made it
    if (!u) throw new HttpError(409, "That email already has an account with another Apple sign-in. Use \"Forgot password\" to get in.");
  } else if (b.name) {
    await q("update users set name = $2 where id = $1 and name = ''", [u.id, b.name]);
  }
  return { token: await startSession(u.id), userId: u.id, created };
});
