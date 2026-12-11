import { z } from "zod";
import { q } from "@/lib/db.ts";
import { verifyPassword, sha256, DUMMY_HASH } from "@/lib/crypto.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email."), password: z.string().min(1) });

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const { email, password } = await body(req, Body);
  // Password guessing: 10 tries per email and 30 per network every 15 minutes.
  const wait = "Too many tries. Please wait 15 minutes and try again.";
  await limit(`login:${sha256(email).slice(0, 24)}`, 10, 900, wait);
  const ip = ipKey(req);
  if (ip) await limit(`login-ip:${ip}`, 30, 900, wait);
  const [u] = await q<{ id: string; password_hash: string }>("select id, password_hash from users where email = $1", [email]);
  // Check a dummy hash when there's no such account, so the answer takes as long either way.
  const ok = verifyPassword(password, u?.password_hash ?? DUMMY_HASH) && !!u;
  if (!ok) throw new HttpError(401, "Email or password is wrong.");
  // Old sessions of this person that have run out are no use to anyone.
  await q("delete from sessions where user_id = $1 and expires_at < now()", [u.id]);
  return { token: await startSession(u.id), userId: u.id };
});
