// Server side of the Sately 6 coach: today's shot-aware plan, coach memory, and the data for the weekly note.
import { z } from "zod";
import { q } from "./db.ts";
import { coachPlan, daysSince, type CoachPlan, weekdayName } from "./plan.ts";
import type { Prefs } from "./ai.ts";
import { sourcesFor } from "./sources.ts";

const PILLS = new Set(["Wegovy pill", "Foundayo", "Rybelsus"]);

/** Today's plan from the last shot on or before `day` and the day's symptom ratings. */
export async function todaysPlan(userId: string, day: string, symptoms: Record<string, number>): Promise<CoachPlan> {
  const [r] = await q<{ last: string | null; medication: string }>(
    `select (select to_char(max(day), 'YYYY-MM-DD') from logs where user_id = $1 and kind = 'shot' and day <= $2) as last,
            (select medication from users where id = $1) as medication`, [userId, day]);
  return coachPlan({ daysSinceShot: daysSince(r?.last, day), symptoms, pill: PILLS.has(r?.medication ?? "") });
}

const Item = z.string().trim().min(1).max(40);
export const PrefsInput = z.object({
  likes: z.array(Item).max(12).default([]),
  avoid: z.array(Item).max(12).default([]),
  notes: z.string().trim().max(300).default(""),
});

export async function getPrefs(userId: string): Promise<Prefs | null> {
  const [r] = await q<Prefs>("select likes, avoid, notes from coach_prefs where user_id = $1", [userId]);
  return r ?? null;
}

export async function savePrefs(userId: string, p: z.infer<typeof PrefsInput>) {
  const uniq = (a: string[]) => [...new Map(a.map((s) => [s.toLowerCase(), s])).values()];
  await q(`insert into coach_prefs (user_id, likes, avoid, notes, updated_at) values ($1,$2,$3,$4, now())
           on conflict (user_id) do update set likes = excluded.likes, avoid = excluded.avoid, notes = excluded.notes, updated_at = now()`,
    [userId, uniq(p.likes), uniq(p.avoid), p.notes]);
}

/** The memory the AI may use. Free plan: only foods to avoid (allergies and intolerances are a safety matter,
 * so they are always kept and always respected). Pro: everything. */
export function prefsFor(p: Prefs | null, pro: boolean): Prefs | null {
  if (!p) return null;
  return pro ? p : { likes: [], avoid: p.avoid, notes: "" };
}

/**
 * Pure: may someone on the free plan save `next` over `old`? Free can always add or remove foods to avoid,
 * and remove anything; adding likes or writing a new note needs Pro. Nothing saved is ever locked away.
 */
export function freePrefsChangeOk(old: Prefs | null, next: { likes: string[]; avoid: string[]; notes: string }): boolean {
  const had = new Set((old?.likes ?? []).map((s) => s.trim().toLowerCase()));
  const likesOk = next.likes.every((s) => had.has(s.trim().toLowerCase()));
  const notesOk = next.notes.trim() === "" || next.notes.trim() === (old?.notes ?? "").trim();
  return likesOk && notesOk;
}

/** Pure: the Monday note as the plan allows. Free: the headline only, locked. */
export function noteFor(body: Record<string, unknown>, pro: boolean): Record<string, unknown> {
  if (pro) return { ...body, locked: false, sources: sourcesFor(...["headline", "win", "watch", "focus"].map((k) => String(body[k] ?? ""))) };
  return { headline: body.headline ?? "", locked: true };
}

/** Monday (UTC) of the week that contains `d`, as YYYY-MM-DD. */
export function mondayOf(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/** Pure: the 7 days before `weekStart`, empty, each with its weekday name. */
export function emptyWeek(weekStart: string): Record<string, Record<string, unknown>> {
  const from = Date.parse(weekStart + "T00:00:00Z") - 7 * 864e5;
  return Object.fromEntries(Array.from({ length: 7 }, (_, i) => {
    const d = new Date(from + i * 864e5).toISOString().slice(0, 10);
    return [d, { weekday: weekdayName(d), meals: 0, protein_g: 0, fiber_g: 0 }];
  }));
}

/** The person's last 7 days, summed per day: only numbers and labels the coach needs, no free text. Two things never
 * go to the AI: weight (an imported Apple Health weight looks like a typed one in older rows), and anything that came
 * from Apple Health. Imports before the source was saved carry the Health app's name as their label. */
export async function weekData(userId: string, weekStart: string) {
  const from = new Date(Date.parse(weekStart + "T00:00:00Z") - 7 * 864e5).toISOString().slice(0, 10);
  const [goals] = await q<{ protein_goal: number; fiber_goal: number; water_goal: number; medication: string }>(
    "select protein_goal, fiber_goal, water_goal, medication from users where id = $1", [userId]);
  const meals = await q<{ day: string; meals: number; protein: number; fiber: number }>(
    `select to_char(day, 'YYYY-MM-DD') as day, count(*)::int as meals, round(sum(protein_g))::int as protein, round(sum(fiber_g))::int as fiber
       from meals where user_id = $1 and day >= $2 and day < $3 group by day order by day`, [userId, from, weekStart]);
  const logs = await q<{ day: string; kind: string; label: string; amount: number; source: string }>(
    `select to_char(day, 'YYYY-MM-DD') as day, kind, label, amount::float as amount, source
       from logs where user_id = $1 and day >= $2 and day < $3 and kind in ('water', 'shot', 'strength', 'symptom')
        and source <> 'health' and label not in ('Apple Health', 'Health Connect') order by day, created_at`, [userId, from, weekStart]);
  const days = emptyWeek(weekStart);
  for (const m of meals) Object.assign(days[m.day] ??= {}, { meals: m.meals, protein_g: m.protein, fiber_g: m.fiber });
  for (const l of logs) {
    const d = (days[l.day] ??= {});
    if (l.kind === "water") d.water_oz = Number(d.water_oz ?? 0) + l.amount;
    else if (l.kind === "shot") d.shot = true;
    else if (l.kind === "strength") d[l.source === "manual" ? "strength_marked" : "strength_done"] = Number(d[l.source === "manual" ? "strength_marked" : "strength_done"] ?? 0) + 1;
    else if (l.kind === "symptom") (d.side_effects = (d.side_effects as Record<string, number>) ?? {})[l.label] = l.amount;
  }
  const logged = Object.values(days).filter((d) => Number(d.meals) > 0).length;
  return { goals: { protein_g: goals?.protein_goal, fiber_g: goals?.fiber_goal, water_oz: goals?.water_goal }, medication: goals?.medication ?? "", days_with_meals: logged, days };
}
