import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { access } from "@/lib/subscription.ts";
import { MEDICATIONS, MED_STATUS } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";
import { aiOk, consentState } from "@/lib/consent.ts";

const Body = z.object({
  name: z.string().trim().max(60),
  medication: z.enum(MEDICATIONS),
  proteinGoal: z.number().int().min(20).max(300),
  fiberGoal: z.number().int().min(5).max(80),
  waterGoal: z.number().int().min(16).max(200),
  goalWeight: z.number().min(70).max(700).nullable().optional(),
  medStatus: z.enum(MED_STATUS).optional(),
  doseEveryDays: z.number().int().min(1).max(31).optional(),
});

export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  // ?refresh=1 right after a purchase so the new subscription shows at once.
  const a = await access(u, new URL(req.url).searchParams.get("refresh") === "1");
  // The last shots drive the shot-week strip, the injection-site rotation and the dose steps in Progress.
  // id lets a shot be edited or deleted after its Undo has gone (Codex C3).
  const shots = await q<{ id: string; day: string; label: string }>(
    "select id, to_char(day, 'YYYY-MM-DD') as day, label from logs where user_id = $1 and kind = 'shot' order by day desc, created_at desc limit 60", [u.id]);
  const extra = await q<{ goal_weight: number | null; med_status: string }>("select goal_weight::float as goal_weight, med_status from users where id = $1", [u.id]);
  const weights = await q<{ day: string; lb: number }>(
    "select distinct on (day) to_char(day, 'YYYY-MM-DD') as day, amount::float as lb from logs where user_id = $1 and kind = 'weight' order by day desc, created_at desc limit 400", [u.id]);
  return { id: u.id, email: u.email, name: u.name, medication: u.medication, proteinGoal: u.proteinGoal, fiberGoal: u.fiberGoal, waterGoal: u.waterGoal,
    goalWeight: extra[0]?.goal_weight ?? null, medStatus: extra[0]?.med_status ?? "on", access: a, shots, weights, aiOk: await aiOk(u.id), aiConsent: await consentState(u.id) };
});
export const PUT = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  await q("update users set name = $2, medication = $3, protein_goal = $4, fiber_goal = $5, water_goal = $6 where id = $1",
    [u.id, b.name, b.medication, b.proteinGoal, b.fiberGoal, b.waterGoal]);
  if (b.goalWeight !== undefined) await q("update users set goal_weight = $2 where id = $1", [u.id, b.goalWeight]);
  if (b.medStatus) await q("update users set med_status = $2 where id = $1", [u.id, b.medStatus]);
  if (b.doseEveryDays) await q("update users set dose_every_days = $2 where id = $1", [u.id, b.doseEveryDays]);
});
