// The person's own settings, so a new phone starts where the old one stopped (lib/settings.ts).
// GET -> { rev, settings }. PUT { rev, set } -> the new { rev, settings }, or 409 with the current ones when another
// phone saved first: the app merges and sends again. Apps from before this never call it.
import { requireUser } from "@/lib/auth.ts";
import { getSettings, saveSettings, SettingsInput } from "@/lib/settings.ts";
import { handle, preflight, body } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const GET = handle(async () => getSettings((await requireUser()).id));
export const PUT = handle(async (req) => {
  const u = await requireUser();
  const saved = await saveSettings(u.id, await body(req, SettingsInput));
  if (saved) return saved;
  return Response.json({ error: "Your settings changed on another phone.", code: "settings_changed", ...(await getSettings(u.id)) }, { status: 409 });
});
