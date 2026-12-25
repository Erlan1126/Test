// After an account is deleted its id is gone from our database, but PostHog and RevenueCat still hold records under it.
// Washington (RCW 19.373.040) and Nevada (NRS 603A.515) want deletions passed on, so the id goes to our own inbox and
// the records are deleted there by hand (privacy-papers/deletion-routine.md). Never the email, name or anything logged.
import { BRAND } from "./brand.ts";

export const deletionMail = (id: string) => ({
  subject: `Deleted account ${id}`,
  text: `A ${BRAND} account was deleted. Delete this id at PostHog (person) and RevenueCat (customer) within 30 days:\n\n${id}`,
});

/** Never throws: the account is already deleted, and the person must not see an error for this. */
export async function noteDeletion(id: string) {
  const key = process.env.RESEND_API_KEY;
  const sent = !!key && await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESET_FROM || `${BRAND} <hello@erlanandco.com>`, to: [process.env.SUPPORT_EMAIL || "hello@erlanandco.com"], ...deletionMail(id) }),
    signal: AbortSignal.timeout(4000),
  }).then((r) => r.ok, () => false);
  if (!sent) console.error("[deletion] pass on by hand:", id);
}
