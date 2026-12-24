// Password reset by email (audit #6). The person asks for a code, gets a 6-digit code by email (valid 30
// minutes, 5 tries), and sets a new password with it. Only a hash of the code is stored. The request always
// answers the same way whether or not the email has an account, so nobody can probe which emails are users.
import { randomInt, timingSafeEqual } from "node:crypto";
import { BRAND } from "./brand.ts";
import { sha256 } from "./crypto.ts";

export const RESET_MINUTES = 30;
export const RESET_TRIES = 5;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
/** Tied to the account, so a code can't be reused for anyone else. */
export const codeHash = (userId: string, code: string) => sha256(`${userId}:${code.trim()}`);
export function sameHash(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Pure: plain-text and HTML bodies for the reset email. */
export function resetEmail(code: string) {
  const text = `Your ${BRAND} code is ${code}.\n\nEnter it in the app to set a new password. It works for ${RESET_MINUTES} minutes.\n\nIf you didn't ask for this, you can ignore this email. Your password stays the same.`;
  const html = `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1C1815;max-width:420px">
<p>Your ${BRAND} code is</p><p style="font-size:32px;letter-spacing:6px;font-weight:600;margin:8px 0 16px">${code}</p>
<p>Enter it in the app to set a new password. It works for ${RESET_MINUTES} minutes.</p>
<p style="color:#6A625B">If you didn't ask for this, you can ignore this email. Your password stays the same.</p></div>`;
  return { subject: `${code} is your ${BRAND} code`, text, html };
}

/**
 * Sends through Resend when RESEND_API_KEY is set. Without it (local runs, QA, or before the sender is set up)
 * nothing is sent and false comes back; the code is never logged.
 */
export async function sendResetEmail(to: string, code: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[reset] RESEND_API_KEY not set: reset email not sent"); return false; }
  const m = resetEmail(code);
  const res = await fetchFn(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESET_FROM || `${BRAND} <hello@erlanandco.com>`, to: [to], subject: m.subject, text: m.text, html: m.html }),
  });
  if (!res.ok) { console.error("[reset] email send failed", res.status); return false; }
  return true;
}
