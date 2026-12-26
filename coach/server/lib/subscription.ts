// Who may use the AI: App Store subscribers (incl. the free-trial week, which the App Store runs),
// plus a few free checks for brand-new users so they see it work before the paywall.
// Subscriptions are read from RevenueCat, which handles App Store receipts for us.
import { q } from "./db.ts";
import type { CurrentUser } from "./auth.ts";

export const ENTITLEMENT = "pro";
const RECHECK_MS = 10 * 60 * 1000;
export const RC_TIMEOUT_MS = 5000;

export const subscriptionsEnabled = () => Boolean(process.env.REVENUECAT_SECRET_KEY);

/** Pure: is a RevenueCat entitlement active right now? */
export function entitlementActive(subscriber: unknown, now = Date.now()): boolean {
  const ent = (subscriber as { subscriber?: { entitlements?: Record<string, { expires_date: string | null }> } })?.subscriber?.entitlements?.[ENTITLEMENT];
  if (!ent) return false;
  return ent.expires_date === null || Date.parse(ent.expires_date) > now;
}

/** How someone has Pro. Only for our own numbers (lib/scoreboard.ts): every kind gets the same access. */
export type ProKind = "paid" | "trial" | "test" | "gift";
type RcSubscription = { purchase_date?: string; expires_date?: string | null; unsubscribe_detected_at?: string | null; period_type?: string; store?: string; is_sandbox?: boolean; ownership_type?: string; refunded_at?: string | null };
type RcSubscriber = { subscriber?: {
  entitlements?: Record<string, { expires_date: string | null; product_identifier?: string; product_plan_identifier?: string | null }>;
  subscriptions?: Record<string, RcSubscription>;
} };

/**
 * Pure: what kind of Pro is active, and until when. `kind` is null when Pro is off, or when RevenueCat's answer
 * doesn't say (counted as unknown, never as paying).
 *  test  = sandbox purchase (TestFlight, App Review) or RevenueCat's test store
 *  gift  = Pro without paying for it: granted in RevenueCat, family shared, or refunded
 *  trial = free trial
 *  paid  = everything the store bills: normal, intro price, prepaid (Google Play)
 */
export function proKind(answer: unknown, now = Date.now()): { kind: ProKind | null; expiresAt: string | null } {
  if (!entitlementActive(answer, now)) return { kind: null, expiresAt: null };
  const s = (answer as RcSubscriber).subscriber!;
  const ent = s.entitlements![ENTITLEMENT];
  const expiresAt = ent.expires_date;
  const id = ent.product_identifier ?? "";
  if (id.startsWith("rc_promo_")) return { kind: "gift", expiresAt };
  // Google Play products can be keyed "product:base-plan", with the plan in its own field on the entitlement.
  const sub = s.subscriptions?.[id] ?? s.subscriptions?.[`${id}:${ent.product_plan_identifier}`];
  if (!sub) return { kind: null, expiresAt };
  if (sub.is_sandbox || sub.store === "test_store") return { kind: "test", expiresAt };
  if (sub.store === "promotional" || sub.ownership_type === "FAMILY_SHARED" || sub.refunded_at) return { kind: "gift", expiresAt };
  if (sub.period_type === "trial") return { kind: "trial", expiresAt };
  if (["normal", "intro", "prepaid"].includes(sub.period_type ?? "")) return { kind: "paid", expiresAt };
  return { kind: null, expiresAt };
}

export type StoreHistory = { trialAt: string | null; paidAt: string | null; canceledAt: string | null; refundedAt: string | null; endsAt: string | null };
/**
 * Pure: what the store says about this person's own purchases, active or over. Null when there are none that count
 * (sandbox, granted and family-shared plans never do). RevenueCat shows only the latest period of each product, so
 * the first trial and first payment are kept in our table once seen (saveStatus).
 */
export function storeHistory(answer: unknown): StoreHistory | null {
  const subs = Object.values((answer as RcSubscriber)?.subscriber?.subscriptions ?? {})
    .filter((s) => s && !s.is_sandbox && !["test_store", "promotional"].includes(s.store ?? "") && s.ownership_type !== "FAMILY_SHARED");
  if (!subs.length) return null;
  const at = (d?: string | null) => (d ? Date.parse(d) : 0);
  const first = (types: string[]) => subs.filter((s) => types.includes(s.period_type ?? "") && s.purchase_date)
    .sort((a, b) => at(a.purchase_date) - at(b.purchase_date))[0]?.purchase_date ?? null;
  // Someone who moved from monthly to yearly has both: only the plan that runs longest says if they cancelled.
  const latest = subs.reduce((a, b) => (at(b.expires_date) > at(a.expires_date) ? b : a));
  return {
    trialAt: first(["trial"]), paidAt: first(["normal", "intro", "prepaid"]),
    canceledAt: latest.unsubscribe_detected_at ?? null,
    refundedAt: subs.map((s) => s.refunded_at ?? null).sort((a, b) => at(b) - at(a))[0],
    endsAt: latest.expires_date ?? null,
  };
}

async function fetchSubscriber(userId: string): Promise<unknown> {
  // REVENUECAT_API_URL is only set by the QA gate (coach/qa), which points it at a local stand-in.
  const base = process.env.REVENUECAT_API_URL || "https://api.revenuecat.com";
  const res = await fetch(`${base}/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${process.env.REVENUECAT_SECRET_KEY}` },
    // A slow RevenueCat must not stall every AI request: after 5 s isSubscribed() falls back to the cached status.
    signal: AbortSignal.timeout(RC_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  return res.json();
}

/** Whose status the scheduled refresh asks about again. Also checked when its answer is saved, see saveStatus. */
const DUE = `not review_access and (
  (subscription_status = 'active' and (subscription_checked_at is null or subscription_checked_at < now() - interval '5 hours'))
  or (subscription_status <> 'active' and sub_ends_at > now() - interval '120 days' and subscription_checked_at < now() - interval '20 hours'))`;

/**
 * `onlyIfDue` is for the scheduled refresh: when the person bought or opened the app while its question was on the
 * way, a newer answer is already saved, and this older one must not switch their Pro off.
 */
async function saveStatus(userId: string, answer: unknown, onlyIfDue = false): Promise<boolean> {
  const active = entitlementActive(answer);
  const { kind, expiresAt } = proKind(answer);
  const saved = await q(`update users set subscription_status = $2, subscription_kind = $3, subscription_expires_at = $4, subscription_checked_at = now()
                          where id = $1${onlyIfDue ? ` and ${DUE}` : ""} returning id`, [userId, active ? "active" : "none", kind, expiresAt]);
  if (!saved.length) return active;
  try { // our own numbers must never get in the way of someone's Pro
    const h = storeHistory(answer);
    if (h) await q(`update users set sub_trial_at = coalesce(sub_trial_at, $2), sub_paid_at = coalesce(sub_paid_at, $3), sub_canceled_at = $4,
                    sub_refunded_at = coalesce($5, sub_refunded_at), sub_ends_at = $6 where id = $1`, [userId, h.trialAt, h.paidAt, h.canceledAt, h.refundedAt, h.endsAt]);
  } catch (e) { console.error("store history", e); }
  return active;
}

/**
 * The status is otherwise only refreshed when someone opens the app, so a trial that ended or turned into a paid
 * plan would keep its old label. Runs before the scoreboard counts: re-asks about people marked active whose
 * status is over 5 hours old, oldest first. Whoever is left over is picked up by the next run.
 * People whose trial or plan ended are asked about once a day for 120 days: a late payment or a refund can still come.
 */
export async function refreshActiveSubscriptions(limit = 200, budgetMs = 40_000): Promise<{ checked: number; failed: number }> {
  const out = { checked: 0, failed: 0 };
  if (!subscriptionsEnabled()) return out;
  const due = await q<{ id: string }>(
    `select id from users where ${DUE}
      order by (subscription_status = 'active') desc, subscription_checked_at nulls first limit $1`, [limit]);
  const stopAt = Date.now() + budgetMs;
  for (let i = 0; i < due.length && Date.now() < stopAt; i += 10) {
    const done = await Promise.allSettled(due.slice(i, i + 10).map((u) => fetchSubscriber(u.id).then((a) => saveStatus(u.id, a, true))));
    for (const r of done) if (r.status === "fulfilled") out.checked++; else { out.failed++; console.error(r.reason); }
  }
  return out;
}

/** Refreshes the cached status when it is stale (or when force is set, e.g. right after a purchase). */
export async function isSubscribed(u: CurrentUser, force = false): Promise<boolean> {
  if (u.reviewAccess) return true; // the App Review account (lib/review.ts)
  if (!subscriptionsEnabled()) {
    // Local dev and the QA gate run without RevenueCat. Production never unlocks everyone because a key is missing.
    if (process.env.VERCEL_ENV === "production") { console.error("REVENUECAT_SECRET_KEY missing in production: treating as not subscribed"); return false; }
    return true;
  }
  const fresh = u.subscriptionCheckedAt && Date.now() - u.subscriptionCheckedAt.getTime() < RECHECK_MS;
  if (fresh && !force) return u.subscriptionStatus === "active";
  let answer: unknown;
  try { answer = await fetchSubscriber(u.id); } catch (e) { console.error(e); return u.subscriptionStatus === "active"; }
  return saveStatus(u.id, answer);
}

export type Access = {
  subscribed: boolean; freeChecksLeft: number; allowed: boolean;
  /** "week": 1 free AI check a day for the first FREE_WEEK_DAYS days. "lifetime": the old 3 checks for life. */
  freePlan: "week" | "lifetime"; freeWeekEnds: string | null;
};

// Free week (his "go", Dec 16). 1 check a day for the first 7 days after signup; a day not used carries
// over inside the week, so someone who skips Monday can do two on Tuesday. Nothing carries past day 7.
export const FREE_CHECKS_PER_DAY = 1;
export const FREE_WEEK_DAYS = 7;
export const freeWeekOn = () => process.env.FREE_WEEK_CHECKS === "1";
/** week_checks_used for a new account: 0 (free week) only while the flag is on, else NULL (lifetime checks). */
export const newUserWeekChecks = (plan?: number) => (freeWeekOn() && !aiIsPro(plan) ? 0 : null);
/**
 * Pro plan 2 (his "$12.99 and $79.99", Dec 21): from app 1.1.0 all AI is Pro. The new app says so with
 * `plan: 2` in the request body. App 1.0 sends nothing and keeps its 3 checks and 3 chats a day.
 */
export const aiIsPro = (plan?: number) => (plan ?? 1) >= 2;
/** Free AI checks for a new account: none when the app that made it is on plan 2, else the 3 from before. */
export const newUserFreeChecks = (plan?: number) => (aiIsPro(plan) ? 0 : 3);
const DAY_MS = 86_400_000;

/** Free-week checks earned so far (pure, for tests): day 1 gives 1, day 7 gives 7, after day 7 none are left. */
export function weekAllowance(createdAt: Date, now = new Date()): number {
  const days = Math.floor((now.getTime() - createdAt.getTime()) / DAY_MS);
  if (days < 0) return FREE_CHECKS_PER_DAY;
  if (days >= FREE_WEEK_DAYS) return 0;
  return (days + 1) * FREE_CHECKS_PER_DAY;
}
const onWeek = (u: CurrentUser) => freeWeekOn() && u.weekChecksUsed !== null;
export function freeChecksLeft(u: CurrentUser, now = new Date()): number {
  if (!onWeek(u)) return u.freeChecksLeft;
  return Math.max(0, weekAllowance(u.createdAt, now) - (u.weekChecksUsed ?? 0));
}

export async function access(u: CurrentUser, force = false): Promise<Access> {
  const subscribed = await isSubscribed(u, force);
  const left = freeChecksLeft(u);
  const week = onWeek(u);
  return {
    subscribed, freeChecksLeft: left, allowed: subscribed || left > 0,
    freePlan: week ? "week" : "lifetime",
    freeWeekEnds: week ? new Date(u.createdAt.getTime() + FREE_WEEK_DAYS * DAY_MS).toISOString() : null,
  };
}

/**
 * Reserve one free check before calling the AI. Atomic in Postgres, so requests sent at the same moment
 * can't spend more checks than are left. Returns false when none are left.
 */
export async function reserveFreeCheck(u: CurrentUser): Promise<boolean> {
  if (onWeek(u)) {
    const rows = await q(
      `update users set week_checks_used = week_checks_used + 1
        where id = $1 and week_checks_used is not null
          and now() < created_at + make_interval(days => $2)
          and week_checks_used < (floor(extract(epoch from now() - created_at) / 86400)::int + 1) * $3
        returning week_checks_used`, [u.id, FREE_WEEK_DAYS, FREE_CHECKS_PER_DAY]);
    return rows.length > 0;
  }
  const rows = await q("update users set free_checks_left = free_checks_left - 1 where id = $1 and free_checks_left > 0 returning free_checks_left", [u.id]);
  return rows.length > 0;
}
/** Give a reserved check back when the AI call failed or the photo wasn't food. */
export async function refundFreeCheck(u: CurrentUser) {
  if (onWeek(u)) await q("update users set week_checks_used = greatest(week_checks_used - 1, 0) where id = $1 and week_checks_used is not null", [u.id]);
  else await q("update users set free_checks_left = free_checks_left + 1 where id = $1", [u.id]);
}

/**
 * Free vs Pro plan (approved Dec 13, ships with app 6.9). Off until env PRO_PLAN=1, so older apps keep today's
 * behaviour: everyone gets the whole Monday note and full coach memory.
 */
export const proPlanOn = () => process.env.PRO_PLAN === "1";
/** True when the plan doesn't limit this person: the plan is off, or they have Pro. */
export async function hasProFeatures(u: CurrentUser): Promise<boolean> {
  return !proPlanOn() || (await isSubscribed(u));
}
