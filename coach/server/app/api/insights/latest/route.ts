// The person's latest Monday coach note. GET returns it (or null); POST marks it seen.
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async () => {
  const u = await requireUser();
  const [r] = await q<{ id: string; week_start: string; body: unknown; seen: boolean }>(
    `select id::text, to_char(week_start, 'YYYY-MM-DD') as week_start, body, seen_at is not null as seen
       from insights where user_id = $1 order by week_start desc limit 1`, [u.id]);
  return { insight: r ? { id: r.id, week_start: r.week_start, seen: r.seen, ...(r.body as object) } : null };
});
export const POST = handle(async () => {
  const u = await requireUser();
  await q(`update insights set seen_at = now() where user_id = $1 and seen_at is null
             and week_start = (select max(week_start) from insights where user_id = $1)`, [u.id]);
});
