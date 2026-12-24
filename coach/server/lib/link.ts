// Finds or makes the account behind a checked Apple or Google sign-in. One set of rules for both:
// 1. The company's own user id (sub) decides. An email only counts the first time, and only if the company vouches for it.
// 2. Email sign-up never checks that the address is yours, so someone else may have made the account with it. Linking
//    therefore replaces its password, signs out every phone and asks about AI again, unless its owner is already proven (users.email_confirmed_at):
//    a code from that inbox was used, or Google vouched for the address. Apple links made before
//    December 2026 didn't follow them, so an Apple link proves nothing here.
// 3. An address nobody vouches for is never saved on the account: whoever really owns it could be locked in with a stranger.
import { randomBytes } from "node:crypto";
import { q } from "./db.ts";
import { hashPassword } from "./crypto.ts";
import { startSession } from "./auth.ts";
import { HttpError } from "./errors.ts";
import { limit } from "./limits.ts";
import { newUserFreeChecks, newUserWeekChecks } from "./subscription.ts";

const COLUMN = { apple: "apple_sub", google: "google_sub" } as const;

export async function signInWith(company: keyof typeof COLUMN, who: { sub: string; email: string | null; name?: string; plan?: number }, ip: string | null) {
  const col = COLUMN[company];
  // Two taps at once can both find nothing: the one that loses the insert looks again.
  for (let i = 0; i < 2; i++) {
    let [u] = await q<{ id: string }>(`select id from users where ${col} = $1`, [who.sub]);
    // A random password nobody knows, so only this sign-in (or a reset code) opens the account.
    const noPassword = u ? "" : await hashPassword(randomBytes(24).toString("hex"));
    if (!u && who.email) {
      // Two steps on purpose. First the old password stops working. Then the link signs out every phone, and by then it
      // sees each login that got in just before (lib/auth.ts startSession). In one step, a login in the same moment survived.
      const unproven = "email_confirmed_at is null";
      await q(`update users set password_hash = $2, password_set = false where email = $1 and ${col} is null and ${unproven}`, [who.email, noPassword]);
      // The yes to AI was that first person's too, so the owner is asked. "old" is the account before the link, because
      // linking Google confirms the address.
      [u] = await q<{ id: string }>(
        `with old as (select id, ${unproven} as unproven from users where email = $1 and ${col} is null),
         linked as (
           update users set ${col} = $2, email_confirmed_at = ${company === "google" ? "coalesce(email_confirmed_at, now())" : "email_confirmed_at"}, ai_consent = case when old.unproven then null else ai_consent end,
               ai_consent_at = case when old.unproven then null else ai_consent_at end,
               ai_consent_version = case when old.unproven then null else ai_consent_version end
             from old where users.id = old.id and users.${col} is null returning users.id, old.unproven),
         signed_out as (delete from sessions s using linked l where s.user_id = l.id and l.unproven)
         select id from linked`, [who.email, who.sub]);
    }
    if (u) {
      if (who.name) await q("update users set name = $2 where id = $1 and name = ''", [u.id, who.name]);
      return { token: await startSession(u.id), userId: u.id, created: false };
    }
    if (ip && !i) await limit(`signup:${ip}`, 10, 3600, "Too many new accounts from this network. Please try again in an hour.");
    [u] = await q<{ id: string }>(
      `insert into users (email, password_hash, name, ${col}, week_checks_used, free_checks_left, password_set, email_confirmed_at) values ($1, $2, $3, $4, $5, $6, false, case when $7::boolean then now() end) on conflict do nothing returning id`,
      [who.email ?? `${who.sub}@${company}.sately.invalid`, noPassword, who.name ?? "", who.sub, newUserWeekChecks(who.plan), newUserFreeChecks(who.plan), company === "google" && !!who.email]);
    if (u) return { token: await startSession(u.id), userId: u.id, created: true };
  }
  throw emailTaken(); // that email's account is already linked to another Apple or Google id
}
export const emailTaken = () => new HttpError(409, "That email already has an account. Log in the way you did before.", "email_taken");
