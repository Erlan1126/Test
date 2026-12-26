import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { handle, preflight, isId } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new HttpError(404, "Not found.");
  const rows = await q("delete from logs where id = $1 and user_id = $2 returning id", [id, u.id]);
  if (!rows.length) throw new HttpError(404, "Not found.");
});
