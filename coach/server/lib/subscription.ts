// Who may use the AI: App Store subscribers (incl. the free-trial week, which the App Store runs),
// plus a few free checks for brand-new users so they see it work before the paywall.
// Subscriptions are read from RevenueCat, which handles App Store receipts for us.
import { q } from "./db.ts";
import type { CurrentUser } from "./auth.ts";

export const ENTITLEMENT = "pro";
const RECHECK_MS = 10 * 60 * 1000;

export const subscriptionsEnabled = () => Boolean(process.env.REVENUECAT_SECRET_KEY);

/** Pure: is a RevenueCat entitlement active right now? */
export function entitlementActive(subscriber: unknown, now = Date.now()): boolean {
  const ent = (subscriber as { subscriber?: { entitlements?: Record<string, { expires_date: string | null }> } })?.subscriber?.entitlements?.[ENTITLEMENT];
  if (!ent) return false;
  return ent.expires_date === null || Date.parse(ent.expires_date) > now;
}

async function fetchActive(userId: string): Promise<boolean> {
  // REVENUECAT_API_URL is only set by the QA gate (coach/qa), which points it at a local stand-in.
  const base = process.env.REVENUECAT_API_URL || "https://api.revenuecat.com";
  const res = await fetch(`${base}/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${process.env.REVENUECAT_SECRET_KEY}` },
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  return entitlementActive(await res.json());
}

/** Refreshes the cached status when it is stale (or when force is set, e.g. right after a purchase). */
export async function isSubscribed(u: CurrentUser, force = false): Promise<boolean> {
  if (!subscriptionsEnabled()) return true;
  const fresh = u.subscriptionCheckedAt && Date.now() - u.subscriptionCheckedAt.getTime() < RECHECK_MS;
  if (fresh && !force) return u.subscriptionStatus === "active";
  let active = u.subscriptionStatus === "active";
  try { active = await fetchActive(u.id); } catch (e) { console.error(e); return active; }
  await q("update users set subscription_status = $2, subscription_checked_at = now() where id = $1", [u.id, active ? "active" : "none"]);
  return active;
}

export type Access = { subscribed: boolean; freeChecksLeft: number; allowed: boolean };

export async function access(u: CurrentUser, force = false): Promise<Access> {
  const subscribed = await isSubscribed(u, force);
  return { subscribed, freeChecksLeft: u.freeChecksLeft, allowed: subscribed || u.freeChecksLeft > 0 };
}

/** Call after an AI request succeeds for a user who is not subscribed. */
export async function useFreeCheck(u: CurrentUser) {
  await q("update users set free_checks_left = greatest(free_checks_left - 1, 0) where id = $1", [u.id]);
}
