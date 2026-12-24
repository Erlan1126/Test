import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { hit, limit } from "@/lib/limits.ts";
import { access, aiIsPro, proPlanOn } from "@/lib/subscription.ts";
import { coachChat, CHAT_FALLBACK } from "@/lib/ai.ts";
import { todaysPlan, getPrefs, prefsFor } from "@/lib/coach.ts";
import { Day, dayTotals } from "@/lib/nutrition.ts";
import { fixedReply } from "@/lib/safety.ts";
import { safetySources } from "@/lib/sources.ts";
import { requireAiConsent } from "@/lib/consent.ts";
import { modelHistory } from "@/lib/ai.ts";
import { handle, preflight, body, clientId } from "@/lib/http.ts";

const Body = z.object({
  day: Day,
  message: z.string().trim().min(1, "Type a message.").max(600),
  history: z.array(z.object({ role: z.enum(["user", "coach"]), text: z.string().max(1200),
    // A coach answer that logged a meal says so, so the model sees its own past logs as logs.
    meal: z.object({ name: z.string().max(120), protein_g: z.number().min(0).max(1000), fiber_g: z.number().min(0).max(1000).default(0), calories: z.number().min(0).max(20000).default(0),
      undone: z.boolean().optional() }).nullish(), // true: the person removed it with Undo
  })).max(20).default([]),
  // Same id on a retry (the first answer was lost): a meal logged by that message isn't saved twice.
  client_id: z.string().optional(),
  plan: z.number().int().min(1).max(99).optional(), // 2 = app 1.1.0 and later: the coach is Pro (lib/subscription.ts)
});

// Per local day, set by Platform (Dec 13): Pro 20, free 3. Chats never use the free meal checks.
const PRO = () => Number(process.env.CHAT_PRO_PER_DAY || 20);
const FREE = () => Number(process.env.CHAT_FREE_PER_DAY || 3);

/** The person's local day may differ from UTC by up to a day either side; anything else is refused. */
function checkDay(day: string) {
  const diff = Math.abs(Date.parse(day + "T12:00:00Z") - Date.now());
  if (diff > 36 * 3600 * 1000) throw new HttpError(400, "Your phone's date looks off. Check it and try again.");
}

export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  checkDay(b.day);
  // Safety answers are fixed, cost nothing and never count against the daily chats.
  const fixed = fixedReply(b.message);
  if (fixed) return { reply: fixed.reply, action: "none", meal: null, safety: fixed.safety, sources: safetySources(fixed.safety) };
  // Checked before AI consent: someone without Pro is never asked to share data with an AI they can't use yet.
  const a = await access(u);
  if (aiIsPro(b.plan) && !a.subscribed) throw new HttpError(402, "Your AI coach is part of Pro.", "pro_only");
  await requireAiConsent(u.id);

  const cap = a.subscribed ? PRO() : FREE();
  const used = await hit(`chat:${u.id}:${b.day}`, 2 * 86400);
  if (used > cap) {
    throw new HttpError(429, a.subscribed ? "That's today's coach chats. You can still log meals any way you like. Chats come back at midnight."
      : "That's today's free coach chats. You can still log meals any way you like. Chats come back at midnight, or start Pro for more.", "chat_limit");
  }
  await limit(`ai:${u.id}`, Number(process.env.AI_CALLS_PER_USER_DAY || 60), 86400, "You've used your AI coach a lot today. It resets tomorrow, and you can still log meals by hand.", "ai_daily_cap");

  const meals = await q<{ name: string; protein_g: number; fiber_g: number; calories: number }>("select name, protein_g, fiber_g, calories from meals where user_id=$1 and day=$2 order by created_at", [u.id, b.day]);
  const logs = await q<{ kind: string; label: string; amount: number }>("select kind, label, amount from logs where user_id=$1 and day=$2", [u.id, b.day]);
  const t = dayTotals(meals, logs);
  const week = await q<{ day: string; protein_g: number; meals: number }>(
    `select to_char(day, 'YYYY-MM-DD') as day, round(sum(protein_g))::int as protein_g, count(*)::int as meals
       from meals where user_id = $1 and day > ($2::date - 7) and day < $2::date group by day order by day`, [u.id, b.day]);
  const [plan, prefs, [me]] = await Promise.all([todaysPlan(u.id, b.day, t.symptoms), getPrefs(u.id),
    q<{ name: string; medication: string }>("select name, medication from users where id = $1", [u.id])]);
  let r;
  try {
    r = await coachChat({ firstName: String(me?.name || "").trim().split(/\s+/)[0] || "", medication: me?.medication || "",
      proteinGoal: u.proteinGoal, fiberGoal: u.fiberGoal,
      today: { protein_g: t.protein_g, fiber_g: t.fiber_g, meals: meals.map((m) => `${m.name} (${Math.round(m.protein_g)} g)`) },
      day: b.day, plan, prefs: prefsFor(prefs, a.subscribed || !proPlanOn()), week }, modelHistory(b.history), b.message, u.id);
  } catch (e) {
    // A failed AI call doesn't use up one of today's chats.
    await q("update rate_limits set hits = greatest(hits - 1, 0) where key = $1", [`chat:${u.id}:${b.day}`]).catch(() => {});
    throw e;
  }
  let meal = null;
  if (r.action === "log" && r.meal) {
    const [row] = await q<{ id: string }>(
      `insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source, client_id) values ($1,$2,$3,$4,$5,$6,'','coach',$7)
       on conflict (user_id, client_id) where client_id is not null do update set client_id = excluded.client_id returning id`,
      [u.id, b.day, r.meal.name, r.meal.protein_g, r.meal.fiber_g, r.meal.calories, clientId(b.client_id)]);
    meal = { id: row.id, ...r.meal };
  }
  return { reply: r.reply || CHAT_FALLBACK, action: r.action, meal, sources: r.sources, left: Math.max(0, cap - used) };
});
