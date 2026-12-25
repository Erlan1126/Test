// The team's numbers: signup funnel, D1/D7 retention, paywall conversion, AI use and cost. Admin token only.
// GET /api/admin/metrics?days=30
import { q } from "@/lib/db.ts";
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { firstMeal24h, proCounts } from "@/lib/people.ts";

export const dynamic = "force-dynamic";
export const GET = handle(async (req) => {
  await requireAdmin();
  const days = Math.min(180, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const since = `now() - interval '${days} days'`;

  // Funnel by phone (anon_id): how many reached each step at least once in the window.
  const funnelSteps = ["app_open", "welcome_view", "signup_view", "signup_done", "setup_done", "paywall_view", "purchase_start", "purchase_done"];
  const funnelRows = await q<{ name: string; phones: number }>(
    `select name, count(distinct anon_id)::int as phones from events where created_at > ${since} and name = any($1) group by name`, [funnelSteps]);
  const funnel = funnelSteps.map((s) => ({ step: s, phones: funnelRows.find((r) => r.name === s)?.phones ?? 0 }));

  // Accounts and setup, from the users table (works even for builds without analytics).
  const [acc] = await q<{ signups: number; set_up: number }>(
    `select count(*)::int as signups, count(*) filter (where medication <> '')::int as set_up
       from users where created_at > ${since}`);

  // Pro right now, among people who signed up in the window: paying, on trial, test or gifted, unknown.
  const pro = await proCounts(`created_at > ${since}`);
  const meal = await firstMeal24h(days);

  // Retention: a person is active on a day if they logged anything themselves (not Apple Health) or opened the app (event) that day.
  // D1 = active the day after signup, D7 = active on day 7, among people whose day 1 / day 7 has passed.
  const [ret] = await q<{ d1_base: number; d1: number; d7_base: number; d7: number }>(
    `with act as (
       select user_id, created_at::date as d from meals union select user_id, created_at::date from logs where source <> 'health'
       union select user_id, created_at::date from events where user_id is not null
     ), u as (select id, created_at::date as d0 from users where created_at > ${since})
     select count(*) filter (where u.d0 <= current_date - 1)::int as d1_base,
            count(*) filter (where u.d0 <= current_date - 1 and exists (select 1 from act where act.user_id = u.id and act.d = u.d0 + 1))::int as d1,
            count(*) filter (where u.d0 <= current_date - 7)::int as d7_base,
            count(*) filter (where u.d0 <= current_date - 7 and exists (select 1 from act where act.user_id = u.id and act.d = u.d0 + 7))::int as d7
       from u`);
  const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : null);

  // Paywall: people who saw it, started a purchase, finished one (trial or paid), by plan.
  const [pw] = await q<{ saw: number; started: number; bought: number; trials: number }>(
    `select count(distinct anon_id) filter (where name = 'paywall_view')::int as saw,
            count(distinct anon_id) filter (where name = 'purchase_start')::int as started,
            count(distinct anon_id) filter (where name = 'purchase_done')::int as bought,
            count(distinct anon_id) filter (where name = 'purchase_done' and props->>'trial' = 'true')::int as trials
       from events where created_at > ${since}`);
  const plans = await q<{ plan: string; n: number }>(
    `select coalesce(props->>'plan', '?') as plan, count(*)::int as n from events where name = 'purchase_done' and created_at > ${since} group by 1`);

  // AI: calls, failures, cost and speed per day and kind.
  const ai = await q(
    `select created_at::date::text as day, kind, model, count(*)::int as calls, count(*) filter (where not ok)::int as failed,
            round(sum(cost_usd)::numeric, 3)::float as usd, round(avg(ms))::int as avg_ms,
            percentile_disc(0.9) within group (order by ms) as p90_ms
       from ai_calls where created_at > ${since} group by 1, 2, 3 order by 1 desc, 2`);
  const [aiTot] = await q<{ usd: number; users: number }>(
    `select coalesce(round(sum(cost_usd)::numeric, 2), 0)::float as usd, count(distinct user_id)::int as users from ai_calls where created_at > ${since}`);

  const evals = await q(
    `select distinct on (model) model, created_at, cases, passed, safety::float, accuracy::float, errors, p50_ms, p90_ms, usd::float, failed
       from eval_runs order by model, created_at desc`);

  return {
    window_days: days,
    accounts: { ...acc, ...pro },
    funnel,
    first_meal_24h: { ...meal, pct: pct(meal.logged, meal.people) },
    retention: { d1: pct(ret.d1, ret.d1_base), d1_people: ret.d1_base, d7: pct(ret.d7, ret.d7_base), d7_people: ret.d7_base },
    paywall: { ...pw, start_rate: pct(pw.started, pw.saw), conversion: pct(pw.bought, pw.saw), plans },
    ai: { total_usd: aiTot.usd, people: aiTot.users, usd_per_person: aiTot.users ? Math.round((100 * aiTot.usd) / aiTot.users) / 100 : 0, by_day: ai },
    coach_eval_latest: evals,
  };
});
