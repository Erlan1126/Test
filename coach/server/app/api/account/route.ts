// Apple requires in-app account deletion. Deletes the user and everything they logged.
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const DELETE = handle(async () => {
  const u = await requireUser();
  await q("delete from users where id = $1", [u.id]);
});
