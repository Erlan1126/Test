// After an account is deleted its id is gone from our database, but PostHog and RevenueCat still hold records under it.
// Washington (RCW 19.373.040) and Nevada (NRS 603A.515) want deletions passed on, so the id is kept for 60 days
// (table deletions) and mailed to our own inbox, and the records are deleted there by hand (privacy-papers/deletion-routine.md). Never the email, name or anything logged.
import { BRAND } from "./brand.ts";
import { q } from "./db.ts";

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

/** Deletes the account and keeps its id in one statement, so neither can happen without the other. */
export const deleteUser = (id: string) =>
  q("with gone as (delete from users where id = $1 returning id) insert into deletions (user_id) select id from gone on conflict do nothing", [id]);

/** Nightly: drops ids older than 60 days and writes the rest to the log, where the weekly routine reads them. */
export async function listDeletions() {
  await q("delete from deletions where created_at < now() - interval '60 days'");
  const rows = await q<{ user_id: string; day: string }>("select user_id, to_char(created_at, 'YYYY-MM-DD') as day from deletions order by created_at");
  // One line per 50, so a long list is never cut off.
  for (let i = 0; i < rows.length; i += 50) console.log("[deletion] last 60 days:", rows.slice(i, i + 50).map((r) => `${r.day} ${r.user_id}`).join(", "));
}
