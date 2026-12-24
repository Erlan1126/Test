// Changing the email or password of an account from inside the app (row 23). What each step promises:
// 1. A logged-in phone isn't enough: the current password, or a fresh Apple or Google sign-in for the same id, comes first.
// 2. A new email only counts once a code from its inbox is entered. Asking about an address that has an account answers
//    the same as a free one; only that inbox hears about it.
// 3. Each change is saved in one statement that checks the account is still as it was, and only then signs out the other
//    phones. In that order, a login in the same moment either fails or is signed out too (lib/auth.ts startSession).
// A wrong password is 403, never 401: the app logs the phone out on every 401.
import { q } from "./db.ts";
import { hashPassword, sha256, verifyPassword } from "./crypto.ts";
import { endOtherSessions, type CurrentUser } from "./auth.ts";
import { HttpError } from "./errors.ts";
import { limit } from "./limits.ts";
import { verifyAppleToken } from "./apple.ts";
import { verifyGoogleToken } from "./google.ts";
import { codeHash, newCode, sameHash } from "./reset.ts";
import { isReviewAccount } from "./review.ts";
import { emailChangedMail, emailCodeMail, emailInUseMail, passwordChangedMail, sendMail, type Mail } from "./mail.ts";

const CODE_MINUTES = 30, CODE_TRIES = 5, FRESH_SECONDS = 600;
const WAIT = "Too many tries. Please wait 15 minutes and try again.";
const WAIT_CODES = "Too many codes asked for. Please wait an hour and try again.";

export const isPlaceholder = (email: string) => email.endsWith(".invalid");
type SignIn = { identityToken: string; nonce: string };
export type Proof = { password?: string; apple?: SignIn; google?: SignIn };

function refuseReviewAccount(u: CurrentUser) {
  if (isReviewAccount(u)) throw new HttpError(403, "This demo account's email and password can't be changed.", "demo_account");
}

/** The account's password hash, once `password` has been checked against it. */
async function checkPassword(u: CurrentUser, password: string): Promise<string> {
  await limit(`account-password:${u.id}`, 10, 900, WAIT);
  const [r] = await q<{ password_hash: string }>("select password_hash from users where id = $1", [u.id]);
  if (!r || !(await verifyPassword(password, r.password_hash))) throw wrongPassword();
  return r.password_hash;
}
const wrongPassword = () => new HttpError(403, "That password is wrong.", "wrong_password");

/** A new sign-in sheet for the Apple or Google id that is linked to this account. Returns the account's password hash. */
async function checkSignIn(u: CurrentUser, company: "apple" | "google", s: SignIn): Promise<string> {
  await limit(`account-signin:${u.id}`, 10, 900, WAIT);
  const wrong = () => new HttpError(403, `That isn't the ${company === "apple" ? "Apple" : "Google"} account you use here, or it took too long. Please try again.`, "wrong_sign_in");
  const verify = company === "apple" ? verifyAppleToken : verifyGoogleToken;
  const c = await verify(s.identityToken, { nonce: s.nonce }).catch((e) => { throw e instanceof HttpError && e.status === 401 ? wrong() : e; });
  const [r] = await q<{ password_hash: string; sub: string | null }>(`select password_hash, ${company}_sub as sub from users where id = $1`, [u.id]);
  if (!r?.sub || r.sub !== c.sub || !(c.iat > Date.now() / 1000 - FRESH_SECONDS)) throw wrong();
  return r.password_hash;
}

/** The change is already saved, so a notice that can't be sent is logged and nothing more. */
async function notify(to: string, m: Mail) {
  if (!isPlaceholder(to)) await sendMail(to, m, "account").catch((e) => console.error("[account] notice error", (e as Error).message));
}

export async function askEmailChange(u: CurrentUser, email: string, proof: Proof, ip: string | null) {
  refuseReviewAccount(u);
  if (email === u.email) throw new HttpError(400, "That's already your email.", "same_email");
  if (isPlaceholder(email)) throw new HttpError(400, "Enter a valid email.");
  const passwordHash = proof.apple ? await checkSignIn(u, "apple", proof.apple)
    : proof.google ? await checkSignIn(u, "google", proof.google)
    : await checkPassword(u, proof.password ?? "");
  if (ip) await limit(`email-change-ip:${ip}`, 10, 3600, WAIT_CODES);
  await limit(`email-change:${u.id}`, 3, 3600, WAIT_CODES);
  await limit(`email-change-to:${sha256(email).slice(0, 24)}`, 3, 3600, WAIT_CODES);

  // A taken address gets the same row and the same wait as a free one, so nothing on the phone gives it away. Its code
  // is never sent to anyone.
  const code = newCode();
  await q(`insert into email_changes (user_id, new_email, code_hash, password_mark, expires_at) values ($1, $2, $3, $4, now() + make_interval(mins => $5))
           on conflict (user_id) do update set new_email = excluded.new_email, code_hash = excluded.code_hash, password_mark = excluded.password_mark,
             expires_at = excluded.expires_at, attempts = 0`,
    [u.id, email, codeHash(u.id, code), sha256(passwordHash), CODE_MINUTES]);
  const taken = await q("select 1 from users where email = $1", [email]);
  const sent = await sendMail(email, taken.length ? emailInUseMail() : emailCodeMail(code, CODE_MINUTES), "account")
    .catch((e) => { console.error("[account] send error", (e as Error).message); return false; });
  if (!sent) throw new HttpError(503, "We couldn't send the email. Please try again in a minute.", "mail_failed");
}

export async function confirmEmailChange(u: CurrentUser, code: string) {
  refuseReviewAccount(u);
  const bad = () => new HttpError(400, "That code didn't work. Check the newest email, or ask for a new code.", "code_invalid");
  // The try is counted before the code is looked at, so many guesses at once can't get past the limit.
  const [c] = await q<{ new_email: string; code_hash: string; password_mark: string }>(
    `update email_changes set attempts = attempts + 1 where user_id = $1 and expires_at > now() and attempts < $2
     returning new_email, code_hash, password_mark`, [u.id, CODE_TRIES]);
  if (!c || !sameHash(codeHash(u.id, code), c.code_hash)) throw bad();
  // Two taps at once: only one of them takes the code.
  if (!(await q("delete from email_changes where user_id = $1 and code_hash = $2 returning user_id", [u.id, c.code_hash])).length) throw bad();
  const [now] = await q<{ password_hash: string }>("select password_hash from users where id = $1", [u.id]);
  if (!now || sha256(now.password_hash) !== c.password_mark) throw bad();
  const saved = await q("update users set email = $2, email_confirmed_at = now() where id = $1 and email = $3 and password_hash = $4 returning id",
    [u.id, c.new_email, u.email, now.password_hash]).catch((e) => {
    // 23505 = the address is taken. Safe to say: the code came from that inbox.
    if ((e as { code?: string }).code === "23505") throw new HttpError(409, "That email already has an account. Log in with it, or use another email.", "email_taken");
    throw e;
  });
  if (!saved.length) throw bad();
  await endOtherSessions(u.id);
  await q("delete from password_resets where user_id = $1 and used_at is null", [u.id]);
  if (!isPlaceholder(u.email)) await q("insert into old_emails (user_id, email_hash) values ($1, $2)", [u.id, sha256(u.email)]);
  await notify(u.email, emailChangedMail());
  return { email: c.new_email };
}

export async function changePassword(u: CurrentUser, current: string, password: string) {
  refuseReviewAccount(u);
  const checked = await checkPassword(u, current);
  const saved = await q("update users set password_hash = $2, password_set = true where id = $1 and password_hash = $3 returning id", [u.id, await hashPassword(password), checked]);
  if (!saved.length) throw wrongPassword(); // changed in the meantime, on another phone or with a reset code
  await endOtherSessions(u.id);
  await notify(u.email, passwordChangedMail());
}
