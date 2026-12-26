// Head counts shared by the scoreboard and /api/admin/metrics, so both give the same answer. Aggregates only.
import { q } from "./db.ts";

/** Real people: not Apple's review account and not our own test accounts. For `users`, or an alias of it. */
export const realPeople = (t = "users") => `(not ${t}.review_access and ${t}.email not ilike '%@erlanandco.com')`;

export type ProCounts = { paying: number; trialing: number; test_or_gift: number; unknown: number };
/**
 * Who has Pro right now, split so a free trial or a test purchase never counts as paying. `unknown` = marked
 * active, but the kind isn't known or the period is over and RevenueCat hasn't been asked since.
 * `where` is SQL written in our code, never input.
 */
export async function proCounts(where = "true"): Promise<ProCounts> {
  const [r] = await q<ProCounts>(
    `with a as (
       select case when subscription_expires_at < now() then null else subscription_kind end as kind
         from users where subscription_status = 'active' and ${realPeople()} and ${where})
     select count(*) filter (where kind = 'paid')::int as paying, count(*) filter (where kind = 'trial')::int as trialing,
            count(*) filter (where kind in ('test', 'gift'))::int as test_or_gift, count(*) filter (where kind is null)::int as unknown from a`);
  return r;
}

// Something the person logged themselves. Weights and workouts read from Apple Health arrive without them doing anything.
const LOGGED = `(select user_id, created_at from meals union all select user_id, created_at from logs where source <> 'health')`;
// A payer now: the store bills them and the period isn't over. Same rule as `paying` above.
const PAYING = `(u.subscription_status = 'active' and u.subscription_kind = 'paid' and coalesce(u.subscription_expires_at > now(), true))`;

export type PayerNumbers = {
  logging_7d: number; paid_ever: number; canceled: number; refunded: number;
  trials: number; trials_paid: number; trials_over: number; trials_canceled: number; ai_usd_30d: number; ai_months: number;
};
/**
 * Trials and payers from real store purchases (users.sub_*), all time. `logging_7d` = paying now, with a saved meal in
 * the last 7 days. `trials_over` = the trial ended and they never paid. `canceled` = paid at least once and auto-renew is
 * off now. `ai_months` = months paid for in the last 30 days, so someone who started 3 days ago counts as a tenth.
 */
export async function payerNumbers(): Promise<PayerNumbers> {
  const [r] = await q<PayerNumbers>(
    `select count(*) filter (where ${PAYING} and exists (select 1 from meals m where m.user_id = u.id and m.created_at > now() - interval '7 days'))::int as logging_7d,
            count(sub_paid_at)::int as paid_ever,
            count(*) filter (where sub_paid_at is not null and sub_canceled_at is not null)::int as canceled,
            count(*) filter (where sub_paid_at is not null and sub_refunded_at is not null)::int as refunded,
            count(sub_trial_at)::int as trials,
            count(*) filter (where sub_trial_at is not null and sub_paid_at is not null)::int as trials_paid,
            count(*) filter (where sub_trial_at is not null and sub_paid_at is null and sub_ends_at < now())::int as trials_over,
            count(*) filter (where sub_trial_at is not null and sub_paid_at is null and sub_canceled_at is not null)::int as trials_canceled,
            coalesce(sum((select sum(c.cost_usd) from ai_calls c where c.user_id = u.id and c.created_at > greatest(u.sub_paid_at, now() - interval '30 days'))) filter (where ${PAYING}), 0)::float as ai_usd_30d,
            coalesce(sum(least(30, extract(epoch from now() - u.sub_paid_at) / 86400) / 30) filter (where ${PAYING}), 0)::float as ai_months
       from users u where ${realPeople("u")}`);
  return r;
}

/**
 * Coming back, for people who signed up in the last 30 days. `h72` = logged something or opened the app 24 to 72 hours
 * after signing up; `h72_logged` and `d7_logged` (day 7) count only logging.
 */
export async function comeBack(): Promise<{ h72_people: number; h72: number; h72_logged: number; d7_people: number; d7_logged: number }> {
  const [r] = await q<{ h72_people: number; h72: number; h72_logged: number; d7_people: number; d7_logged: number }>(
    `with u as (select id, created_at as t from users where created_at > now() - interval '30 days' and ${realPeople()}),
          lg as (select u.id, bool_or(l.created_at >= u.t + interval '24 hours' and l.created_at < u.t + interval '72 hours') as h72,
                        bool_or(l.created_at::date = u.t::date + 7) as d7
                   from u join ${LOGGED} l on l.user_id = u.id group by u.id)
     select count(*) filter (where u.t <= now() - interval '72 hours')::int as h72_people,
            count(*) filter (where u.t <= now() - interval '72 hours' and (lg.h72 or exists (select 1 from events e where e.user_id = u.id
              and e.created_at >= u.t + interval '24 hours' and e.created_at < u.t + interval '72 hours')))::int as h72,
            count(*) filter (where u.t <= now() - interval '72 hours' and lg.h72)::int as h72_logged,
            count(*) filter (where u.t::date <= current_date - 8)::int as d7_people,
            count(*) filter (where u.t::date <= current_date - 8 and lg.d7)::int as d7_logged
       from u left join lg on lg.id = u.id`);
  return r;
}

/**
 * First meal within 24 hours of signing up, counted from saved meals (one per person, however it was logged) and
 * not from the meal_logged event. `people` = signed up in the window and their first 24 hours are over.
 */
export async function firstMeal24h(days: number): Promise<{ people: number; logged: number }> {
  const [r] = await q<{ people: number; logged: number }>(
    `select count(*)::int as people,
            count(*) filter (where exists (select 1 from meals m where m.user_id = u.id and m.created_at < u.created_at + interval '24 hours'))::int as logged
       from users u where ${realPeople("u")} and u.created_at > now() - make_interval(days => $1) and u.created_at <= now() - interval '24 hours'`, [days]);
  return r;
}
