import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { withCheck } from "@/lib/checks.ts";
import { mealIdeas } from "@/lib/ai.ts";
import { Day, dayTotals } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ day: Day, note: z.string().trim().max(300).optional() });

export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  const meals = await q<{ protein_g: number; fiber_g: number; calories: number }>("select protein_g, fiber_g, calories from meals where user_id=$1 and day=$2", [u.id, b.day]);
  const logs = await q<{ kind: string; label: string; amount: number }>("select kind, label, amount from logs where user_id=$1 and day=$2", [u.id, b.day]);
  const t = dayTotals(meals, logs);
  const ideas = await withCheck(u, () => mealIdeas({ proteinLeft: u.proteinGoal - t.protein_g, fiberLeft: u.fiberGoal - t.fiber_g, symptoms: t.symptoms, note: b.note }, u.id));
  return { ideas };
});
