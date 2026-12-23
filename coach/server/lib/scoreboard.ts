// One flat line of headline numbers for the team scoreboard (aggregates only: no emails, ids or health values).
import { spend } from "./ai.ts";
import { q } from "./db.ts";
import { firstMeal24h, proCounts } from "./people.ts";

const STEPS = ["app_open", "welcome_view", "signup_done", "setup_done", "paywall_view", "purchase_start", "purchase_done"] as const;

export async function scoreboard() {
  const [acc] = await q<{ signups_total: number; set_up_total: number; signups_7d: number }>(
    `select count(*)::int as signups_total, count(*) filter (where medication <> '')::int as set_up_total,
            count(*) filter (where created_at > now() - interval '7 days')::int as signups_7d from users where not review_access`);
  const pro = await proCounts();
  const meal = await firstMeal24h(30);
  const [tr] = await q<{ n: number }>(
    `select count(distinct anon_id)::int as n from events where name = 'purchase_done' and props->>'trial' = 'true'`);
  const rows = await q<{ name: string; n: number }>(
    `select name, count(distinct anon_id)::int as n from events where created_at > now() - interval '30 days' and name = any($1) group by name`, [STEPS]);
  const funnel_30d = Object.fromEntries(STEPS.map((s) => [s, rows.find((r) => r.name === s)?.n ?? 0]));
  // Same retention rule as /api/admin/metrics: active = logged or opened the app; people who signed up in 30 days.
  const [ret] = await q<{ d1_base: number; d1: number; d7_base: number; d7: number }>(
    `with act as (
       select user_id, created_at::date as d from meals union select user_id, created_at::date from logs
       union select user_id, created_at::date from events where user_id is not null
     ), u as (select id, created_at::date as d0 from users where created_at > now() - interval '30 days' and not review_access)
     select count(*) filter (where u.d0 <= current_date - 1)::int as d1_base,
            count(*) filter (where u.d0 <= current_date - 1 and exists (select 1 from act where act.user_id = u.id and act.d = u.d0 + 1))::int as d1,
            count(*) filter (where u.d0 <= current_date - 7)::int as d7_base,
            count(*) filter (where u.d0 <= current_date - 7 and exists (select 1 from act where act.user_id = u.id and act.d = u.d0 + 7))::int as d7
       from u`);
  const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : null);
  const [ai] = await q<{ today: number; d7: number; d30: number; people: number }>(
    `select coalesce(round(sum(cost_usd) filter (where created_at >= current_date)::numeric, 2), 0)::float as today,
            coalesce(round(sum(cost_usd) filter (where created_at > now() - interval '7 days')::numeric, 2), 0)::float as d7,
            coalesce(round(sum(cost_usd)::numeric, 2), 0)::float as d30,
            count(distinct user_id)::int as people
       from ai_calls where created_at > now() - interval '30 days'`);
  const month = await spend(); // the same numbers the spending limits use (UTC month)
  const cents = (n: number) => Math.round(100 * n) / 100;
  // Landing page waitlist by the form it came from. Our own test addresses (@erlanandco.com) are left out.
  const wl = await q<{ source: string; n: number; n7: number }>(
    `select source, count(*)::int as n, count(*) filter (where created_at > now() - interval '7 days')::int as n7
       from waitlist where email not like '%@erlanandco.com' group by source`);
  const waitlist_by_source = Object.fromEntries(wl.map((r) => [r.source, r.n]));
  const sum = (k: "n" | "n7") => wl.reduce((t, r) => t + r[k], 0);
  return {
    at: new Date().toISOString(), ...acc,
    // paying_total is people the store bills. Trials, and test or gifted Pro, have their own numbers.
    paying_total: pro.paying, trialing_total: pro.trialing, test_or_gift_total: pro.test_or_gift, pro_unknown_total: pro.unknown,
    trials_total: tr.n,
    first_meal_24h_pct: pct(meal.logged, meal.people), first_meal_24h: meal.logged, first_meal_24h_people: meal.people,
    d1_pct: pct(ret.d1, ret.d1_base), d1_people: ret.d1_base, d7_pct: pct(ret.d7, ret.d7_base), d7_people: ret.d7_base,
    funnel_30d, ai_usd_today: ai.today, ai_usd_7d: ai.d7, ai_usd_30d: ai.d30, ai_people_30d: ai.people,
    ai_usd_per_person_30d: ai.people ? Math.round((100 * ai.d30) / ai.people) / 100 : null,
    ai_usd_month: cents(month.totalMonth), ai_usd_month_free: cents(month.freeMonth),
    waitlist_total: sum("n"), waitlist_7d: sum("n7"), waitlist_by_source,
  };
}
