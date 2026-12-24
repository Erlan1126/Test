// POST /api/account/email {email, password} or {email, apple: {identityToken, nonce}} or {email, google: {...}}: sends a code
// to the new address (lib/account.ts). 200 is the same whether or not the address already has an account.
import { z } from "zod";
import { requireUser } from "@/lib/auth.ts";
import { askEmailChange } from "@/lib/account.ts";
import { ipKey } from "@/lib/limits.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const SignIn = z.object({ identityToken: z.string().min(20).max(5000), nonce: z.string().min(16).max(200) });
const Body = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email.").max(254, "Enter a valid email."),
  password: z.string().min(1).max(200).optional(), apple: SignIn.optional(), google: SignIn.optional(),
}).refine((b) => [b.password, b.apple, b.google].filter(Boolean).length === 1, "Enter your password.");

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const { email, ...proof } = await body(req, Body);
  await askEmailChange(u, email, proof, ipKey(req));
});
