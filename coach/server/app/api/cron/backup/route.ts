// Nightly backup (Vercel Cron, see vercel.json). Writes an encrypted copy of the database to the private
// Blob store, reads it straight back to prove it opens and matches, and drops copies older than 35 nights.
import { put, get, list, del } from "@vercel/blob";
import { q } from "@/lib/db.ts";
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { dump, seal, open } from "@/lib/backup.ts";
import { resetReviewAccount } from "@/lib/review.ts";
import { listDeletions } from "@/lib/deletion.ts";

export const maxDuration = 300;
export const dynamic = "force-dynamic";
const KEEP = 35;

export const GET = handle(async () => {
  // Vercel Cron sends CRON_SECRET; the team can also run it by hand with the admin token.
  await requireAdmin("CRON_SECRET").catch(() => requireAdmin());
  const b = await dump((text, params) => q(text, params ?? []));
  const path = `backups/sately-${b.made_at.slice(0, 10)}.bin`;
  await put(path, seal(b), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/octet-stream" });

  // Read it back and check it: a backup nobody has opened isn't a backup.
  const r = await get(path, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) throw new Error("Backup written but can't be read back");
  const back = open(Buffer.from(await new Response(r.stream).arrayBuffer()));
  const same = Object.entries(b.counts).every(([t, n]) => back.counts[t] === n && back.tables[t].length === n);
  if (!same) throw new Error("Backup read back with different row counts");

  // Retention: usage counts and AI call records are kept 13 months (privacy policy), then deleted.
  await q("delete from events where created_at < now() - interval '13 months'");
  await q("delete from ai_calls where created_at < now() - interval '13 months'");
  // Estimates that were shown but never logged are only needed for a day (retry of a lost answer), and
  // public food lookups for 30 days (lib/fdc.ts reads nothing older).
  await q("delete from meal_previews where created_at < now() - interval '1 day'");
  await q("delete from food_cache where created_at < now() - interval '30 days'");
  await q("delete from email_changes where expires_at < now()");
  await q("delete from old_emails where changed_at < now() - interval '30 days'");
  await listDeletions();

  const { blobs } = await list({ prefix: "backups/" });
  const old = blobs.map((x) => x.pathname).sort().reverse().slice(KEEP);
  if (old.length) await del(old);
  console.log(`backup ok ${path}`, b.counts);

  // Keep the App Review account's sample data current (no-op until it exists). Never fails the backup.
  try { const r = await resetReviewAccount(null); if (r) console.log("[review] data refreshed", r.to); }
  catch (e) { console.error("[review] refresh failed", e); }
  return { ok: true, path, counts: b.counts, kept: Math.min(blobs.length, KEEP) };
});
