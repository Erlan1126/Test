import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { LogInput } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, LogInput);
  const [row] = await q<{ id: string }>("insert into logs (user_id, day, kind, label, amount) values ($1,$2,$3,$4,$5) returning id", [u.id, b.day, b.kind, b.label, b.amount]);
  return { id: row.id };
});
