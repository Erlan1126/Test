// Shot-aware coaching (pure, no I/O). Appetite and nausea are usually worst in the first days after a weekly
// GLP-1 shot and on days the person reports feeling queasy or rough. On those days the protein target stays
// the same (muscle still needs it) but the plan changes shape: smaller, softer, more frequent, protein first.

export type Phase = "gentle" | "post_shot" | "steady";
export type CoachPlan = { phase: Phase; label: string; note: string; meals_per_day: number; max_protein_per_meal: number };

const SICK = ["nausea", "no appetite", "fatigue", "heartburn", "diarrhea"];

/** Whole days from the last shot to `today` (both YYYY-MM-DD), or null with no shot logged. */
export function daysSince(lastShot: string | null | undefined, today: string): number | null {
  if (!lastShot) return null;
  const d = Math.round((Date.parse(today + "T00:00:00Z") - Date.parse(lastShot + "T00:00:00Z")) / 864e5);
  return d >= 0 ? d : null;
}

/** Which plan fits today, from days since the last shot and today's worst symptom ratings (1 mild to 3 bad). */
export function coachPlan(ctx: { daysSinceShot: number | null; symptoms: Record<string, number>; pill?: boolean }): CoachPlan {
  const sick = SICK.some((k) => (ctx.symptoms[k] ?? 0) >= 1);
  if (sick) return { phase: "gentle", label: "Gentle day",
    note: "Small, soft, protein-first bites every 2 to 3 hours. Sip water between meals, not with them.",
    meals_per_day: 6, max_protein_per_meal: 20 };
  if (!ctx.pill && ctx.daysSinceShot != null && ctx.daysSinceShot <= 2) return { phase: "post_shot", label: "Shot days",
    note: "Appetite is often lowest now. Spread protein over smaller meals and keep them light.",
    meals_per_day: 5, max_protein_per_meal: 25 };
  return { phase: "steady", label: "Steady day",
    note: "A good day to hit protein with regular meals and add fiber.",
    meals_per_day: 3, max_protein_per_meal: 40 };
}

/** Clamps an AI meal estimate to what is physically possible and keeps the protein range ordered. */
export function saneMeal(m: { protein_g: number; fiber_g: number; calories: number; protein_low?: number; protein_high?: number }) {
  const n = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
  const protein = n(m.protein_g, 300), fiber = n(m.fiber_g, 100);
  // Protein and fiber carry calories (4 and 2 per gram): the total can't be lower than that.
  const calories = Math.max(n(m.calories, 5000), protein * 4 + fiber * 2);
  let lo = n(m.protein_low ?? protein, 300), hi = n(m.protein_high ?? protein, 300);
  if (lo > hi) [lo, hi] = [hi, lo];
  lo = Math.min(lo, protein); hi = Math.max(hi, protein);
  return { protein_g: protein, fiber_g: fiber, calories, protein_low: lo, protein_high: hi };
}

/** Pure: the weekday name of a YYYY-MM-DD day ("Wednesday"), the same on any server time zone. The AI is always
 * given this name: left to work it out from a bare date, it called Wednesday Dec 16 "Tuesday". */
export function weekdayName(day: string): string {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}
