// Apple requires in-app account deletion. Deletes the user and everything they logged.
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";
import { noteDeletion } from "@/lib/deletion.ts";

export const OPTIONS = preflight;
export const DELETE = handle(async () => {
  const u = await requireUser();
  // AI request records keep only cost and timing, but the privacy page promises everything goes: delete them too.
  await q("delete from ai_calls where user_id = $1", [u.id]);
  await q("delete from users where id = $1", [u.id]);
  await noteDeletion(u.id);
});
