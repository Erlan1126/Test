// Password reset by email (audit #6). The person asks for a code, gets a 6-digit code by email (valid 30
// minutes, 5 tries), and sets a new password with it. Only a hash of the code is stored. The request always
// answers the same way whether or not the email has an account, so nobody can probe which emails are users.
import { randomInt, timingSafeEqual } from "node:crypto";
import { sha256 } from "./crypto.ts";
import { codeMail, sendMail } from "./mail.ts";

export const RESET_MINUTES = 30;
export const RESET_TRIES = 5;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
/** Tied to the account, so a code can't be reused for anyone else. */
export const codeHash = (userId: string, code: string) => sha256(`${userId}:${code.trim()}`);
export function sameHash(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Pure: the reset email. */
export const resetEmail = (code: string) => codeMail(code, `Enter it in the app to set a new password. It works for ${RESET_MINUTES} minutes.`,
  "If you didn't ask for this, you can ignore this email. Your password stays the same.");
export const sendResetEmail = (to: string, code: string, fetchFn?: typeof fetch) => sendMail(to, resetEmail(code), "reset", fetchFn);
