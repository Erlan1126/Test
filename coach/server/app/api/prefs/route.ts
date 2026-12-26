// Coach memory: what the person tells the coach about themselves (likes, foods to avoid, a short note).
// GET returns it, PUT replaces it. Pro (Free vs Pro plan, Dec 13): saving new likes or a note needs Pro (403 code
// "pro"); foods to avoid can always be saved, and anything can always be read or removed. The AI uses likes and
// notes only for Pro (lib/coach.ts prefsFor).
import { requireUser } from "@/lib/auth.ts";
import { BRAND } from "@/lib/brand.ts";
import { getPrefs, savePrefs, PrefsInput, freePrefsChangeOk } from "@/lib/coach.ts";
import { hasProFeatures } from "@/lib/subscription.ts";
import { HttpError } from "@/lib/errors.ts";
import { handle, preflight, body } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async () => {
  const u = await requireUser();
  return (await getPrefs(u.id)) ?? { likes: [], avoid: [], notes: "" };
});
export const PUT = handle(async (req) => {
  const u = await requireUser();
  const next = await body(req, PrefsInput);
  if (!freePrefsChangeOk(await getPrefs(u.id), next) && !(await hasProFeatures(u))) {
    throw new HttpError(403, `Saving what the coach remembers is part of ${BRAND} Pro. Foods to avoid are always saved.`, "pro");
  }
  await savePrefs(u.id, next);
  return (await getPrefs(u.id))!;
});
