// The emails about someone's own account, sent through Resend. Nothing else is ever emailed from here.
import { BRAND } from "./brand.ts";

export type Mail = { subject: string; text: string; html: string };
const HELP = "hello@erlanandco.com";

/**
 * Sends through Resend when RESEND_API_KEY is set. Without it (local runs, QA, or before the sender is set up)
 * nothing is sent and false comes back; the text is never logged.
 */
export async function sendMail(to: string, m: Mail, tag: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn(`[${tag}] RESEND_API_KEY not set: email not sent`); return false; }
  const res = await fetchFn(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESET_FROM || `${BRAND} <${HELP}>`, to: [to], subject: m.subject, text: m.text, html: m.html }),
  });
  if (!res.ok) { console.error(`[${tag}] email send failed`, res.status); return false; }
  return true;
}

const box = (inner: string) => `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1C1815;max-width:420px">\n${inner}</div>`;

/** A 6-digit code, what it's for, and what to do if you didn't ask. */
export function codeMail(code: string, use: string, ignore: string): Mail {
  return { subject: `${code} is your ${BRAND} code`,
    text: `Your ${BRAND} code is ${code}.\n\n${use}\n\n${ignore}`,
    html: box(`<p>Your ${BRAND} code is</p><p style="font-size:32px;letter-spacing:6px;font-weight:600;margin:8px 0 16px">${code}</p>
<p>${use}</p>
<p style="color:#6A625B">${ignore}</p>`) };
}
const note = (subject: string, ...lines: string[]): Mail => ({ subject, text: lines.join("\n\n"), html: box(lines.map((l) => `<p>${l}</p>`).join("\n")) });

export const emailCodeMail = (code: string, minutes: number) => codeMail(code,
  `Enter it in the app to use this address for your ${BRAND} account. It works for ${minutes} minutes.`,
  "If you didn't ask for this, you can ignore this email. Nothing changes without the code, so don't share it.");
/** To an address that already has an account. No code, and nothing about who asked. */
export const emailInUseMail = () => note(`This email already has a ${BRAND} account`,
  `Someone asked to use this address for another ${BRAND} account. It already has one, so nothing was changed.`,
  `If that was you, log in with this address, or tap "Forgot password?" in the app.`,
  "If it wasn't you, you can ignore this email.");
/** To the old address. It never shows the new one. */
export const emailChangedMail = () => note(`Your ${BRAND} email was changed`,
  `The email of your ${BRAND} account was changed, so this address no longer opens it.`,
  `If this wasn't you, write to ${HELP} from this address within 30 days.`);
export const passwordChangedMail = () => note(`Your ${BRAND} password was changed`,
  `The password of your ${BRAND} account was changed, and your other phones were logged out.`,
  `If this wasn't you, tap "Forgot password?" in the app to set a new one, or write to ${HELP}.`);
