// POST /api/account/password {current, password}: changes the password. This phone stays signed in, every other one is signed
// out. 403 wrong_password. People who never had a password use the reset code instead (/api/auth/reset-request).
import { z } from "zod";
import { requireUser } from "@/lib/auth.ts";
import { changePassword } from "@/lib/account.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ current: z.string().min(1, "Enter your current password.").max(200), password: z.string().min(8, "Use at least 8 characters.").max(200) });

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  await changePassword(u, b.current, b.password);
});
