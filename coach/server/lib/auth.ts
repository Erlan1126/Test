// Bearer-token sessions: the app keeps the token on the phone and sends it on every request.
import { headers } from "next/headers";
import { q } from "./db.ts";
import { newToken, sha256 } from "./crypto.ts";
import { HttpError } from "./errors.ts";

const SESSION_DAYS = 180;

export type CurrentUser = {
  id: string; email: string; name: string; medication: string;
  proteinGoal: number; fiberGoal: number; waterGoal: number;
  subscriptionStatus: string; subscriptionCheckedAt: Date | null; freeChecksLeft: number;
  /** Free-week checks used so far; null for accounts made before the free week (they keep freeChecksLeft). */
  weekChecksUsed: number | null; createdAt: Date;
  /** The App Review account only (lib/review.ts): Pro without a purchase. */
  reviewAccess?: boolean;
};

/** With `checked` (a password login), the session is only made while that is still the account's email and password. The row lock
 *  waits for a change that is under way, so a login in the same moment as an Apple link, a reset or an email change can't outlive it. */
export async function startSession(userId: string, checked?: { hash: string; email: string }): Promise<string> {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  if (!checked) await q("insert into sessions (id, user_id, expires_at) values ($1, $2, $3)", [sha256(token), userId, expires]);
  else {
    const made = await q("insert into sessions (id, user_id, expires_at) select $1, u.id, $3 from (select id from users where id = $2 and password_hash = $4 and email = $5 for share) u returning id", [sha256(token), userId, expires, checked.hash, checked.email]);
    if (!made.length) throw new HttpError(401, "Email or password is wrong.");
  }
  return token;
}

async function bearer(): Promise<string | null> {
  const h = (await headers()).get("authorization") ?? "";
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(h);
  return m ? m[1] : null;
}

/** Signs out every phone except the one asking, which keeps its token. */
export async function endOtherSessions(userId: string) {
  await q("delete from sessions where user_id = $1 and id <> $2", [userId, sha256((await bearer()) ?? "")]);
}

export async function endSession() {
  const token = await bearer();
  if (token) await q("delete from sessions where id = $1", [sha256(token)]);
}

type Row = { id: string; email: string; name: string; medication: string; protein_goal: number; fiber_goal: number; water_goal: number; subscription_status: string; subscription_checked_at: Date | null; free_checks_left: number; week_checks_used: number | null; created_at: Date; review_access: boolean };

export async function currentUser(): Promise<CurrentUser | null> {
  const token = await bearer();
  if (!token) return null;
  const rows = await q<Row>(
    `select u.id, u.email, u.name, u.medication, u.protein_goal, u.fiber_goal, u.water_goal,
            u.subscription_status, u.subscription_checked_at, u.free_checks_left, u.week_checks_used, u.created_at, u.review_access
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id, email: r.email, name: r.name, medication: r.medication,
    proteinGoal: r.protein_goal, fiberGoal: r.fiber_goal, waterGoal: r.water_goal,
    subscriptionStatus: r.subscription_status,
    subscriptionCheckedAt: r.subscription_checked_at ? new Date(r.subscription_checked_at) : null,
    freeChecksLeft: r.free_checks_left,
    weekChecksUsed: r.week_checks_used,
    createdAt: new Date(r.created_at),
    reviewAccess: r.review_access === true,
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Please log in again.");
  return u;
}

export { HttpError } from "./errors.ts";
