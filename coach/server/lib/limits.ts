// Fixed-window rate limits kept in Postgres, so they hold across every serverless instance.
import { q } from "./db.ts";
import { HttpError } from "./errors.ts";
import { sha256 } from "./crypto.ts";

/** Counts one hit for `key` in the current window. Returns how many hits this window has, including this one. */
export async function hit(key: string, windowSec: number): Promise<number> {
  const start = new Date(Math.floor(Date.now() / (windowSec * 1000)) * windowSec * 1000);
  const [r] = await q<{ hits: number }>(
    `insert into rate_limits (key, window_start, hits) values ($1, $2, 1)
     on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits`, [key, start]);
  // Housekeeping, about one call in fifty: old windows are useless.
  if (Math.random() < 0.02) await q("delete from rate_limits where window_start < now() - interval '2 days'");
  return r.hits;
}

/** Throws a 429 with `message` once `key` passes `max` hits in a window of `windowSec` seconds. */
export async function limit(key: string, max: number, windowSec: number, message: string, code?: string): Promise<void> {
  if ((await hit(key, windowSec)) > max) throw new HttpError(429, message, code);
}

/** Takes one hit back, for a try that turned out fine. */
export const forgive = (key: string, windowSec: number) =>
  q("update rate_limits set hits = hits - 1 where key = $1 and window_start = $2 and hits > 0", [key, new Date(Math.floor(Date.now() / (windowSec * 1000)) * windowSec * 1000)]);

/**
 * Trusts x-forwarded-for, which is only safe behind Vercel's edge (it overwrites the header with the real
 * client IP). Don't reuse this on a host where the caller can set that header themselves.
 * A short hash of the caller's IP as Vercel reports it, for per-network limits. The IP itself is never stored.
 * Null when there is no proxy header (local runs and the QA gate), and per-network limits are then skipped.
 */
export function ipKey(req: Request): string | null {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || (req.headers.get("x-real-ip") ?? "").trim();
  if (!ip || /^(127\.|::1$|::ffff:127\.)/.test(ip)) return null;
  return sha256(ip).slice(0, 24);
}

/**
 * New accounts from one network in an hour. A phone company puts hundreds of phones behind one address, so 10 turned
 * real people away on a busy day. The low number is only needed where a new account gets free AI (apps before plan 2).
 */
export async function limitNewAccounts(ip: string | null, noFreeAi: boolean): Promise<void> {
  if (ip) await limit(`${noFreeAi ? "signup-paid" : "signup"}:${ip}`, noFreeAi ? 200 : 10, 3600, "Too many new accounts from this network. Please try again in an hour.");
}
