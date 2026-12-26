// Per-day totals for a date range: the history screen and the "show my doctor" summary.
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { Day, dayTotals, daysBetween } from "@/lib/nutrition.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  const p = new URL(req.url).searchParams;
  const from = Day.safeParse(p.get("from")), to = Day.safeParse(p.get("to"));
  if (!from.success || !to.success || from.data > to.data) throw new HttpError(400, "Bad dates.");
  const days = daysBetween(from.data, to.data);
  if (days.length > 92) throw new HttpError(400, "Pick 3 months or less.");
  const meals = await q<{ day: string; protein_g: number; fiber_g: number; calories: number }>(
    "select to_char(day,'YYYY-MM-DD') as day, protein_g::float as protein_g, fiber_g::float as fiber_g, calories from meals where user_id=$1 and day between $2 and $3", [u.id, from.data, to.data]);
  const logs = await q<{ day: string; kind: string; label: string; amount: number }>(
    "select to_char(day,'YYYY-MM-DD') as day, kind, label, amount::float as amount from logs where user_id=$1 and day between $2 and $3", [u.id, from.data, to.data]);
  return {
    goals: { protein: u.proteinGoal, fiber: u.fiberGoal, water: u.waterGoal },
    days: days.map((d) => ({ day: d, ...dayTotals(meals.filter((m) => m.day === d), logs.filter((l) => l.day === d)), shots: logs.filter((l) => l.day === d && l.kind === "shot").map((l) => l.label) })),
  };
});
