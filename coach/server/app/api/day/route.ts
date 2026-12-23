import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { Day, dayTotals } from "@/lib/nutrition.ts";
import { backed, mealSources, sourcesFor } from "@/lib/sources.ts";
import { todaysPlan } from "@/lib/coach.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  const d = Day.safeParse(new URL(req.url).searchParams.get("day"));
  if (!d.success) throw new HttpError(400, "Bad date.");
  const meals = await q<{ id: string; name: string; protein_g: number; fiber_g: number; calories: number; tip: string; created_at: string }>(
    "select id, name, protein_g::float as protein_g, fiber_g::float as fiber_g, calories, carbs_g::float as carbs_g, fat_g::float as fat_g, sugar_g::float as sugar_g, tip, source, coalesce(eaten_at, created_at) as created_at from meals where user_id = $1 and day = $2 order by coalesce(eaten_at, created_at)", [u.id, d.data]);
  const logs = await q<{ id: string; kind: string; label: string; amount: number; source: string; created_at: string }>(
    "select id, kind, label, amount::float as amount, source, created_at from logs where user_id = $1 and day = $2 order by created_at", [u.id, d.data]);
  const totals = dayTotals(meals, logs);
  const plan = await todaysPlan(u.id, d.data, totals.symptoms);
  return { day: d.data, meals: meals.map((m) => ({ ...m, tip: backed(String(m.tip ?? "")), sources: mealSources(m) })), logs, totals, plan: { ...plan, sources: sourcesFor(plan.note) }, goals: { protein: u.proteinGoal, fiber: u.fiberGoal, water: u.waterGoal } };
});
