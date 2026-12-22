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
