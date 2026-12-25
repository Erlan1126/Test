import { z } from "zod";
import { q } from "@/lib/db.ts";
import { verifyPassword, sha256, dummyHash } from "@/lib/crypto.ts";
import { limit, forgive, ipKey } from "@/lib/limits.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email."), password: z.string().min(1) });

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const { email, password } = await body(req, Body);
  // Password guessing, every 15 minutes: 10 tries per email from one network, 30 per network, and 50 per
  // email overall. The per-email cap is high on purpose, so a stranger can't lock a real person out by
  // spamming wrong passwords for their address; the tight limit is per email AND network.
  const wait = "Too many tries. Please wait 15 minutes and try again.";
  const em = sha256(email).slice(0, 24), ip = ipKey(req);
  if (ip) {
    await limit(`login:${em}:${ip}`, 10, 900, wait);
    await limit(`login-ip:${ip}`, 30, 900, wait);
  }
  await limit(`login:${em}`, 50, 900, wait);
  const dummy = await dummyHash(); // for every login, so its first use never makes an unknown email slower
  const [u] = await q<{ id: string; password_hash: string }>("select id, password_hash from users where email = $1", [email]);
  // Check a dummy hash when there's no such account, so the answer takes as long either way.
  const ok = (await verifyPassword(password, u?.password_hash ?? dummy)) && !!u;
  if (!ok) throw new HttpError(401, "Email or password is wrong.");
  // Only wrong passwords count for the network: many people can share one address (a phone company, an office).
  if (ip) await forgive(`login-ip:${ip}`, 900);
  // Old sessions of this person that have run out are no use to anyone.
  await q("delete from sessions where user_id = $1 and expires_at < now()", [u.id]);
  return { token: await startSession(u.id, { hash: u.password_hash, email }), userId: u.id };
});
