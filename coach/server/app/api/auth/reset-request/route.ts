// POST /api/auth/reset-request {email}: emails a 6-digit code to set a new password (lib/reset.ts).
// Always answers 200 {ok: true}, whether or not the email has an account. Only 400 (bad email) or 429 (too many).
import { z } from "zod";
import { q } from "@/lib/db.ts";
import { sha256 } from "@/lib/crypto.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { newCode, codeHash, sendResetEmail, RESET_MINUTES } from "@/lib/reset.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email.") });
const WAIT = "Too many codes asked for. Please wait an hour and try again.";

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const { email } = await body(req, Body);
  const ip = ipKey(req);
  if (ip) await limit(`reset-ip:${ip}`, 10, 3600, WAIT);
  await limit(`reset:${sha256(email).slice(0, 24)}`, 3, 3600, WAIT);
  // Placeholder emails of Apple accounts without a shared email (…@apple.sately.invalid) never match a real inbox.
  const [u] = await q<{ id: string }>("select id from users where email = $1 and email not like '%.invalid'", [email]);
  if (u) {
    const code = newCode();
    await q("delete from password_resets where user_id = $1 and used_at is null", [u.id]);
    // The lock waits for an email change that is under way, so no code for the old inbox can appear after it.
    const made = await q(`insert into password_resets (user_id, code_hash, expires_at)
      select u.id, $2, now() + make_interval(mins => $3) from (select id from users where id = $1 and email = $4 for share) u returning id`,
      [u.id, codeHash(u.id, code), RESET_MINUTES, email]);
    if (made.length) await sendResetEmail(email, code).catch((e) => console.error("[reset] send error", (e as Error).message));
  }
  return { ok: true };
});
