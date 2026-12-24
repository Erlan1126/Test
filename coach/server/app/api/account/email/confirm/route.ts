// POST /api/account/email/confirm {code}: the code from the new inbox changes the email. Returns {email}. This phone stays
// signed in, every other one is signed out. 400 code_invalid, 409 email_taken.
import { z } from "zod";
import { requireUser } from "@/lib/auth.ts";
import { confirmEmailChange } from "@/lib/account.ts";
import { limit } from "@/lib/limits.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email.") });

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const { code } = await body(req, Body);
  await limit(`email-confirm:${u.id}`, 20, 900, "Too many tries. Please wait 15 minutes and try again.");
  return confirmEmailChange(u, code);
});
