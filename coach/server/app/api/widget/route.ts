// Small read-only summary for the home-screen widget: today's protein and water against goals, and the
// last and next dose. Cheap to call; the widget refreshes it every 15 minutes or so.
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { Day } from "@/lib/nutrition.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  const d = Day.safeParse(new URL(req.url).searchParams.get("day"));
  if (!d.success) throw new HttpError(400, "Bad date.");
  const [r] = await q<{ protein: number; water: number; last_shot: string | null; every: number }>(
    `select coalesce((select sum(protein_g) from meals where user_id = $1 and day = $2), 0)::float as protein,
            coalesce((select sum(amount) from logs where user_id = $1 and day = $2 and kind = 'water'), 0)::float as water,
            (select to_char(max(day), 'YYYY-MM-DD') from logs where user_id = $1 and kind = 'shot' and day <= $2) as last_shot,
            (select dose_every_days from users where id = $1) as every`, [u.id, d.data]);
  const next = r.last_shot ? new Date(Date.parse(r.last_shot + "T00:00:00Z") + r.every * 864e5).toISOString().slice(0, 10) : null;
  return new Response(JSON.stringify({
    day: d.data, protein_g: Math.round(r.protein), protein_goal: u.proteinGoal, water_oz: Math.round(r.water), water_goal: u.waterGoal,
    last_shot: r.last_shot, next_shot: next,
  }), { headers: { "content-type": "application/json", "cache-control": "private, max-age=300" } });
});
