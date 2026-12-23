import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { withCheck } from "@/lib/checks.ts";
import { mealIdeasFull } from "@/lib/ai.ts";
import { ideaSources } from "@/lib/sources.ts";
import { requireAiConsent } from "@/lib/consent.ts";
import { todaysPlan, getPrefs, prefsFor } from "@/lib/coach.ts";
import { hasProFeatures } from "@/lib/subscription.ts";
import { Day, dayTotals } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ day: Day, note: z.string().trim().max(300).optional() });

export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  await requireAiConsent(u.id);
  const meals = await q<{ protein_g: number; fiber_g: number; calories: number }>("select protein_g, fiber_g, calories from meals where user_id=$1 and day=$2", [u.id, b.day]);
  const logs = await q<{ kind: string; label: string; amount: number }>("select kind, label, amount from logs where user_id=$1 and day=$2", [u.id, b.day]);
  const t = dayTotals(meals, logs);
  const [plan, saved, pro] = await Promise.all([todaysPlan(u.id, b.day, t.symptoms), getPrefs(u.id), hasProFeatures(u)]);
  const prefs = prefsFor(saved, pro);
  const r = await withCheck(u, () => mealIdeasFull({ proteinLeft: u.proteinGoal - t.protein_g, fiberLeft: u.fiberGoal - t.fiber_g, symptoms: t.symptoms, note: b.note, plan, prefs }, u.id));
  return { ideas: r.ideas, safety_note: r.safety_note, plan, sources: ideaSources(r, b.note) };
});
