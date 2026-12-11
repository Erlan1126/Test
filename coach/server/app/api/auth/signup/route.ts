import { z } from "zod";
import { q } from "@/lib/db.ts";
import { hashPassword } from "@/lib/crypto.ts";
import { startSession, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
  name: z.string().trim().max(60).default(""),
});

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const { email, password, name } = await body(req, Body);
  const taken = await q("select 1 from users where email = $1", [email]);
  if (taken.length) throw new HttpError(409, "That email already has an account. Log in instead.");
  const [u] = await q<{ id: string }>("insert into users (email, password_hash, name) values ($1, $2, $3) returning id", [email, hashPassword(password), name]);
  return { token: await startSession(u.id), userId: u.id };
});
