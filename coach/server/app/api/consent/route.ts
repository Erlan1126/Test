// The person's AI consent, saved on the server. POST {ai: true|false}; GET returns it. Turning it off stops
// meal checks, ideas, the Coach and the Monday note for this account.
import { z } from "zod";
import { requireUser } from "@/lib/auth.ts";
import { aiOk, setAiConsent } from "@/lib/consent.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ ai: z.boolean() });

export const OPTIONS = preflight;
export const GET = handle(async () => {
  const u = await requireUser();
  return { aiOk: await aiOk(u.id) };
});
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  return { aiOk: await setAiConsent(u.id, b.ai) };
});
