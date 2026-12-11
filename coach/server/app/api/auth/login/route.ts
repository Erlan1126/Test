import { z } from "zod";
import { q } from "@/lib/db.ts";
import { verifyPassword } from "@/lib/crypto.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email."), password: z.string().min(1) });

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const { email, password } = await body(req, Body);
  const [u] = await q<{ id: string; password_hash: string }>("select id, password_hash from users where email = $1", [email]);
  if (!u || !verifyPassword(password, u.password_hash)) throw new HttpError(401, "Email or password is wrong.");
  return { token: await startSession(u.id), userId: u.id };
});
