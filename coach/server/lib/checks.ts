import { HttpError, type CurrentUser } from "./auth.ts";
import { BRAND } from "./brand.ts";
import { access, reserveFreeCheck, refundFreeCheck, type Access } from "./subscription.ts";
import { limit } from "./limits.ts";

// Fair use: far above what a real person logs in a day (about 6 meals and a few idea requests), low enough
// that a stolen token or a script can't drain the AI budget.
const AI_PER_DAY = () => Number(process.env.AI_CALLS_PER_USER_DAY || 60);

const NO_CHECKS = `This is part of ${BRAND} Pro. Food search, barcodes and your saved meals stay free.`;
// Free week: say when the next free check comes, so the paywall isn't the only way forward.
export const noChecksMessage = (a: Access) =>
  a.freePlan !== "week" ? NO_CHECKS
  : a.freeWeekEnds && Date.now() < Date.parse(a.freeWeekEnds) - 86_400_000
    ? "That's today's free AI check. You get another tomorrow, or go Pro for photo estimates every day."
    : "Your free week of AI checks is over. Go Pro for photo estimates every day. Logging by hand stays free.";
/**
 * Runs an AI call for a user: subscribers always, others only with a reserved free check, which is
 * refunded if `fn` throws. `keep(result)` false also refunds (for example, a photo that isn't food).
 */
export async function withCheck<T>(u: CurrentUser, fn: () => Promise<T>, keep: (r: T) => boolean = () => true): Promise<T> {
  await limit(`ai:${u.id}`, AI_PER_DAY(), 86400, "You've used your AI coach a lot today. It resets tomorrow, and you can still log meals by hand.", "ai_daily_cap");
  const a = await access(u);
  if (a.subscribed) return fn();
  if (!(await reserveFreeCheck(u))) throw new HttpError(402, noChecksMessage(a));
  let r: T;
  try { r = await fn(); } catch (e) { await refundFreeCheck(u); throw e; }
  if (!keep(r)) await refundFreeCheck(u);
  return r;
}
