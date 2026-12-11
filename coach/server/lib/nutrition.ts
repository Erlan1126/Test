// Pure helpers. No I/O, so they are easy to test.
import { z } from "zod";

export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bad date.").refine((s) => !Number.isNaN(Date.parse(s + "T00:00:00Z")), "Bad date.");

export const SYMPTOMS = ["nausea", "constipation", "diarrhea", "heartburn", "fatigue", "headache", "no appetite", "food noise"] as const;
export const MEDICATIONS = ["Ozempic", "Wegovy", "Mounjaro", "Zepbound", "Compounded semaglutide", "Compounded tirzepatide", "Other", ""] as const;

export const LogInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("water"), day: Day, amount: z.number().min(1).max(64), label: z.literal("").default("") }),
  z.object({ kind: z.literal("shot"), day: Day, amount: z.literal(0).default(0), label: z.string().trim().max(60).default("") }),
  z.object({ kind: z.literal("symptom"), day: Day, amount: z.number().int().min(1).max(3), label: z.enum(SYMPTOMS) }),
]);
export type LogInput = z.infer<typeof LogInput>;

export type Meal = { protein_g: number; fiber_g: number; calories: number };
export type Log = { kind: string; label: string; amount: number };

const r1 = (n: number) => Math.round(n * 10) / 10;

export function dayTotals(meals: Meal[], logs: Log[]) {
  return {
    protein_g: r1(meals.reduce((s, m) => s + Number(m.protein_g), 0)),
    fiber_g: r1(meals.reduce((s, m) => s + Number(m.fiber_g), 0)),
    calories: Math.round(meals.reduce((s, m) => s + Number(m.calories), 0)),
    water_oz: r1(logs.filter((l) => l.kind === "water").reduce((s, l) => s + Number(l.amount), 0)),
    shot: logs.some((l) => l.kind === "shot"),
    symptoms: worstSymptoms(logs),
  };
}

/** Highest rating per symptom for the day. */
export function worstSymptoms(logs: Log[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of logs) if (l.kind === "symptom") out[l.label] = Math.max(out[l.label] ?? 0, Number(l.amount));
  return out;
}

/** 0..1 progress toward a goal, capped. */
export const progress = (value: number, goal: number) => (goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0);

/** Every date from..to inclusive (YYYY-MM-DD). */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(to + "T00:00:00Z");
  for (let t = Date.parse(from + "T00:00:00Z"); t <= end && out.length < 400; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
