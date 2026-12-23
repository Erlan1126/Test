// The person's AI consent, saved on the server. POST {ai: true|false}; GET returns it. Turning it off stops
// meal checks, ideas, the Coach and the Monday note for this account.
import { z } from "zod";
import { requireUser } from "@/lib/auth.ts";
import { aiOk, consentVersion, setAiConsent } from "@/lib/consent.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({ ai: z.boolean(), version: z.number().int().min(1).max(99).optional() }) // version: the wording agreed to (lib/consent.ts);

export const OPTIONS = preflight;
export const GET = handle(async () => {
  const u = await requireUser();
  return { aiOk: await aiOk(u.id), version: await consentVersion(u.id) };
});
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  const ok = await setAiConsent(u.id, b.ai, b.version);
  return { aiOk: ok, version: await consentVersion(u.id) };
});
