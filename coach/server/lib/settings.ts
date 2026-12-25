// Settings that follow the person to a new phone: dose schedule, units, reminders, usual foods, milestone dates and goal days.
// Never sent to the AI, free for everyone, deleted with the account. Chat, photos and Health data stay on the phone.
import { z } from "zod";
import { q } from "./db.ts";

const flag = z.boolean().optional();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00.").optional();
const count = (max: number) => z.number().finite().min(0).max(max).transform(Math.round);
const nums = { protein_g: count(1000), fiber_g: count(1000), calories: count(20000) };
const Usual = z.object({
  name: z.string().trim().min(1).max(80), ...nums, n: count(100000), last: count(1e14),
  first: count(1e14).optional(), at: count(1e14).optional(), fav: flag, off: flag, was: z.object(nums).optional(),
});
export const MAX_USUALS = 60;
/** The app's own key for a usual food (bookKey in app/www/lib.js). */
const bookKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
type UsualFood = z.infer<typeof Usual>;
const touched = (u: UsualFood) => u.at ?? u.last;
/** One damaged entry is dropped instead of blocking every other setting. Pinned foods, then the newest, are kept. */
const Book = z.record(z.string(), z.unknown()).transform((raw) => {
  const foods = Object.values(raw).map((v) => Usual.safeParse(v)).flatMap((r) => (r.success ? [r.data] : []));
  foods.sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || touched(b) - touched(a));
  return Object.fromEntries(foods.slice(0, MAX_USUALS).map((f) => [bookKey(f.name), f]));
});

const isDay = (d: unknown): d is string => {
  if (typeof d !== "string" || !/^20\d\d-\d\d-\d\d$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};
export const MAX_GOAL_DAYS = 1000;
/** Milestone id to the day it was reached. A damaged entry is dropped, so it never blocks the other settings. */
const Earned = z.record(z.string(), z.unknown()).transform((raw) => Object.fromEntries(
  Object.entries(raw).filter((e): e is [string, string] => /^[a-z0-9][a-z0-9-]{0,39}$/.test(e[0]) && isDay(e[1])).slice(0, 100)));
/** The days the protein goal was reached: each once, in order, the newest kept when there are too many. */
const GoalDays = z.array(z.unknown()).max(20000).transform((raw) => [...new Set(raw.filter(isDay))].sort().slice(-MAX_GOAL_DAYS));

const Values = {
  schedule: z.union([
    z.object({ weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).transform((d) => [...new Set(d)].sort()) }),
    z.object({ every: z.number().int().min(1).max(28) }),
  ]),
  measure: z.object({ w: z.enum(["lb", "kg"]).optional(), v: z.enum(["oz", "ml"]).optional() }),
  glass: z.union([z.literal(8), z.literal(12), z.literal(16), z.literal(20)]),
  reminders: z.object({ dose: flag, protein: flag, weigh: flag, eve: flag, after: flag, month: flag }),
  reminderTimes: z.object({ dose: time, protein: time, weigh: time, eve: time }),
  keepRange: z.object({ low: z.number().min(70).max(700), high: z.number().min(70).max(700) }).refine((r) => r.low < r.high, "The range needs a lower and a higher weight."),
  book: Book,
  earned: Earned,
  goalDays: GoalDays,
  /** The answer to "Share how you use the app?", so a new phone does not ask again. Never set: not asked yet. */
  usageShare: z.boolean(),
};
/** Every key is optional and replaced whole; null clears it. Keys this server doesn't know are ignored. */
export const SettingsInput = z.object({
  rev: z.number().int().min(0),
  set: z.object({
    schedule: Values.schedule.nullable().optional(), measure: Values.measure.nullable().optional(), glass: Values.glass.nullable().optional(),
    reminders: Values.reminders.nullable().optional(), reminderTimes: Values.reminderTimes.nullable().optional(),
    keepRange: Values.keepRange.nullable().optional(), book: Values.book.nullable().optional(),
    earned: Values.earned.nullable().optional(), goalDays: Values.goalDays.nullable().optional(), usageShare: Values.usageShare.nullable().optional(),
  }),
});
export type SettingsChange = z.infer<typeof SettingsInput>;
export type Saved = { rev: number; settings: Record<string, unknown> };

export async function getSettings(userId: string): Promise<Saved> {
  const [r] = await q<Saved>("select rev, data as settings from user_settings where user_id = $1", [userId]);
  return r ?? { rev: 0, settings: {} };
}

/** Saves on top of `rev` in one statement, so two phones can't overwrite each other. null: another phone saved first. */
export async function saveSettings(userId: string, { rev, set }: SettingsChange): Promise<Saved | null> {
  const entries = Object.entries(set).filter(([, v]) => v !== undefined);
  const values = JSON.stringify(Object.fromEntries(entries.filter(([, v]) => v !== null)));
  const cleared = entries.filter(([, v]) => v === null).map(([k]) => k);
  const [r] = rev === 0
    ? await q<Saved>("insert into user_settings (user_id, rev, data) values ($1, 1, $2::jsonb) on conflict (user_id) do nothing returning rev, data as settings", [userId, values])
    : await q<Saved>("update user_settings set data = (data - $4::text[]) || $3::jsonb, rev = rev + 1, updated_at = now() where user_id = $1 and rev = $2 returning rev, data as settings",
      [userId, rev, values, cleared]);
  return r ?? null;
}
