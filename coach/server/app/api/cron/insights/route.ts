// Monday coach notes (Vercel Cron, see vercel.json: hourly 10:00-21:00 UTC on Mondays). Each run writes notes
// for up to BATCH people who logged a meal in the last 7 days and don't have this week's note yet, so the work
// spreads over the day as the user base grows. Only people who agreed to the current AI wording (saved on the server) get one. A note that fails the safety screen is skipped, not saved.
import { q } from "@/lib/db.ts";
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { weeklyNote } from "@/lib/ai.ts";
import { getPrefs, mondayOf, weekData, prefsFor } from "@/lib/coach.ts";
import { CONSENT_VERSION, consentVersion } from "@/lib/consent.ts";
import { proPlanOn } from "@/lib/subscription.ts";

export const maxDuration = 300;
export const dynamic = "force-dynamic";
const BATCH = Number(process.env.INSIGHTS_BATCH || 150);

export const GET = handle(async () => {
  await requireAdmin("CRON_SECRET").catch(() => requireAdmin());
  const week = mondayOf(new Date());
  const people = await q<{ id: string; pro: boolean }>(
    `select u.id, (u.subscription_status = 'active' or u.review_access) as pro from users u
      where u.ai_consent is true and u.ai_consent_version >= $3
        and exists (select 1 from meals m where m.user_id = u.id and m.day >= $1::date - 7 and m.day < $1::date)
        and not exists (select 1 from insights i where i.user_id = u.id and i.week_start = $1::date)
      order by u.id limit $2`, [week, BATCH, CONSENT_VERSION]);
  let made = 0, skipped = 0, failed = 0, next = 0;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < people.length && Date.now() - t0 < 240_000) {
      const p = people[next++];
      try {
        // Asked again right before sending: someone may have turned AI off since the list was made.
        if (((await consentVersion(p.id)) ?? 0) < CONSENT_VERSION) { skipped++; continue; }
        const note = await weeklyNote(await weekData(p.id, week), prefsFor(await getPrefs(p.id), p.pro || !proPlanOn()), p.id);
        if (!note) { skipped++; continue; }
        await q("insert into insights (user_id, week_start, body) values ($1,$2,$3) on conflict (user_id, week_start) do nothing", [p.id, week, JSON.stringify(note)]);
        made++;
      } catch (e) { failed++; console.error("[insights] failed", (e as Error).message); }
    }
  }));
  const out = { week, eligible: people.length, made, skipped, failed };
  console.log("[insights]", JSON.stringify(out));
  return out;
});
