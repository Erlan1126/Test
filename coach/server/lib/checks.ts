import { HttpError, type CurrentUser } from "./auth.ts";
import { access, reserveFreeCheck, refundFreeCheck } from "./subscription.ts";

const NO_CHECKS = "Your free checks are used up. Start your free week to keep going.";
/**
 * Runs an AI call for a user: subscribers always, others only with a reserved free check, which is
 * refunded if `fn` throws. `keep(result)` false also refunds (for example, a photo that isn't food).
 */
export async function withCheck<T>(u: CurrentUser, fn: () => Promise<T>, keep: (r: T) => boolean = () => true): Promise<T> {
  const a = await access(u);
  if (a.subscribed) return fn();
  if (!(await reserveFreeCheck(u))) throw new HttpError(402, NO_CHECKS);
  let r: T;
  try { r = await fn(); } catch (e) { await refundFreeCheck(u); throw e; }
  if (!keep(r)) await refundFreeCheck(u);
  return r;
}
