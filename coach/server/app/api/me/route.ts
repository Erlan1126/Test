import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { access } from "@/lib/subscription.ts";
import { MEDICATIONS, MED_STATUS } from "@/lib/nutrition.ts";
import { isPlaceholder } from "@/lib/account.ts";
import { handle, preflight, body } from "@/lib/http.ts";
import { aiOk, consentState, consentVersion } from "@/lib/consent.ts";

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
  const extra = await q<{ goal_weight: number | null; med_status: string; password: boolean | null; apple: boolean; google: boolean }>(
    `select goal_weight::float as goal_weight, med_status, coalesce(password_set, case when apple_sub is null and google_sub is null then true end) as password,
            apple_sub is not null as apple, google_sub is not null as google from users where id = $1`, [u.id]);
  // The first day with anything logged, over the whole account, so the day count survives a new phone. Side effects
  // and waist alone don't count, as in the app. A pill is saved as a shot.
  const [first] = await q<{ day: string | null }>(
    `select to_char(least((select min(day) from meals where user_id = $1 and protein_g > 0),
       (select min(day) from logs where user_id = $1 and kind in ('water', 'shot', 'strength', 'weight'))), 'YYYY-MM-DD') as day`, [u.id]);
  // One weigh-in per day: the latest weight, the latest waist (inches) if any, and every row's id so a day can be
  // fixed or deleted whole (Codex C6). Older apps read only day and lb.
  const weights = await q<{ day: string; lb: number; waist_in: number | null; ids: string[] }>(
    `select to_char(w.day, 'YYYY-MM-DD') as day, w.lb, x.waist_in, w.ids || coalesce(x.ids, '{}') as ids
       from (select day, (array_agg(amount::float order by created_at desc))[1] as lb, array_agg(id::text) as ids
               from logs where user_id = $1 and kind = 'weight' group by day) w
       left join (select day, (array_agg(amount::float order by created_at desc))[1] as waist_in, array_agg(id::text) as ids
               from logs where user_id = $1 and kind = 'waist' group by day) x on x.day = w.day
      order by w.day desc limit 400`, [u.id]);
  // How this person gets in, for the account screens. password null = can't tell (made with Apple linked, before we kept
  // track). email false = Apple or Google gave us no address, so the one we hold is a placeholder.
  const signIn = { password: extra[0]?.password ?? null, apple: !!extra[0]?.apple, google: !!extra[0]?.google, email: !isPlaceholder(u.email) };
  return { id: u.id, signIn, email: u.email, name: u.name, medication: u.medication, proteinGoal: u.proteinGoal, fiberGoal: u.fiberGoal, waterGoal: u.waterGoal,
    goalWeight: extra[0]?.goal_weight ?? null, medStatus: extra[0]?.med_status ?? "on", access: a, shots, weights, firstDay: first?.day ?? null, aiOk: await aiOk(u.id), aiConsent: await consentState(u.id), aiConsentVersion: await consentVersion(u.id) };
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
