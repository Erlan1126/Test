// POST /api/auth/reset {email, code, password}: sets a new password with the emailed code, signs out every
// other session, and signs this phone in. Returns {token, userId}. A wrong, used or expired code (or an email
// without one) is 400 code "reset_invalid"; after 5 wrong tries the code stops working.
import { z } from "zod";
import { BRAND } from "@/lib/brand.ts";
import { q } from "@/lib/db.ts";
import { hashPassword, sha256 } from "@/lib/crypto.ts";
import { startSession } from "@/lib/auth.ts";
import { HttpError } from "@/lib/errors.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { codeHash, sameHash, RESET_TRIES } from "@/lib/reset.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});
const BAD = () => new HttpError(400, `That code didn't work. Check the newest email from ${BRAND}, or ask for a new code.`, "reset_invalid");

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const b = await body(req, Body);
  const ip = ipKey(req);
  if (ip) await limit(`reset-try-ip:${ip}`, 30, 900, "Too many tries. Please wait 15 minutes.");
  await limit(`reset-try:${sha256(b.email).slice(0, 24)}`, 10, 900, "Too many tries. Please wait 15 minutes.");
  const [r] = await q<{ id: string; user_id: string; code_hash: string }>(
    `select pr.id::text, pr.user_id, pr.code_hash from password_resets pr join users u on u.id = pr.user_id
      where u.email = $1 and pr.used_at is null and pr.expires_at > now() and pr.attempts < $2
      order by pr.created_at desc limit 1`, [b.email, RESET_TRIES]);
  if (!r) throw BAD();
  if (!sameHash(codeHash(r.user_id, b.code), r.code_hash)) {
    await q("update password_resets set attempts = attempts + 1 where id = $1", [r.id]);
    throw BAD();
  }
  // Mark used first, only if nobody else used it in the meantime (two taps at once).
  const used = await q("update password_resets set used_at = now() where id = $1 and used_at is null returning id", [r.id]);
  if (!used.length) throw BAD();
  // Only while the account still has this address: after an email change, a code from the old inbox opens nothing.
  const set = await q("update users set password_hash = $2, password_set = true, email_confirmed_at = now() where id = $1 and email = $3 returning id", [r.user_id, await hashPassword(b.password), b.email]);
  if (!set.length) throw BAD();
  await q("delete from sessions where user_id = $1", [r.user_id]);
  return { token: await startSession(r.user_id), userId: r.user_id };
});
