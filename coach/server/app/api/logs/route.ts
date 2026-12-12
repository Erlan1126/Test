import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { LogInput, LOG_SOURCES } from "@/lib/nutrition.ts";
import { z } from "zod";
import { HttpError } from "@/lib/errors.ts";
import { handle, preflight, body, clientId } from "@/lib/http.ts";

// Where a log came from: Apple Health, a guided in-app timer, or marked by hand (the default for older builds).
const Source = z.enum(LOG_SOURCES);

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const raw = await req.clone().json().catch(() => ({}));
  const b = await body(req, LogInput);
  const cid = clientId(raw?.client_id);
  const src = Source.safeParse(raw?.source ?? "manual");
  if (!src.success) throw new HttpError(400, "Bad source.");
  // Same client_id again (a retry whose first answer was lost): return the row already saved.
  const [row] = await q<{ id: string }>(
    `insert into logs (user_id, day, kind, label, amount, client_id, source) values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (user_id, client_id) where client_id is not null do update set client_id = excluded.client_id returning id`,
    [u.id, b.day, b.kind, b.label, b.amount, cid, src.data]);
  return { id: row.id };
});
