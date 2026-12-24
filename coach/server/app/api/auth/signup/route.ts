import { z } from "zod";
import { q } from "@/lib/db.ts";
import { newUserFreeChecks, newUserWeekChecks } from "@/lib/subscription.ts";
import { hashPassword } from "@/lib/crypto.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";
import { limit, ipKey } from "@/lib/limits.ts";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
  name: z.string().trim().max(60).default(""),
  plan: z.number().int().min(1).max(99).optional(),
});

const TAKEN = "That email already has an account. Log in instead.";

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  // Each new account gets free AI checks, so mass signups would be a way to use the AI for free.
  const ip = ipKey(req);
  if (ip) await limit(`signup:${ip}`, 10, 3600, "Too many new accounts from this network. Please try again in an hour.");
  const { email, password, name, plan } = await body(req, Body);
  const taken = await q("select 1 from users where email = $1", [email]);
  if (taken.length) throw new HttpError(409, TAKEN);
  const [u] = await q<{ id: string }>("insert into users (email, password_hash, name, week_checks_used, free_checks_left, password_set) values ($1, $2, $3, $4, $5, true) on conflict (email) do nothing returning id", [email, await hashPassword(password), name, newUserWeekChecks(plan), newUserFreeChecks(plan)]);
  if (!u) throw new HttpError(409, TAKEN); // two taps at once: the other one made the account
  return { token: await startSession(u.id), userId: u.id };
});
