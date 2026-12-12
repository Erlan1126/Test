// Coach memory: what the person tells the coach about themselves (likes, foods to avoid, a short note).
// GET returns it, PUT replaces it. Used in every meal idea and weekly note.
import { requireUser } from "@/lib/auth.ts";
import { getPrefs, savePrefs, PrefsInput } from "@/lib/coach.ts";
import { handle, preflight, body } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async () => {
  const u = await requireUser();
  return (await getPrefs(u.id)) ?? { likes: [], avoid: [], notes: "" };
});
export const PUT = handle(async (req) => {
  const u = await requireUser();
  await savePrefs(u.id, await body(req, PrefsInput));
  return (await getPrefs(u.id))!;
});
