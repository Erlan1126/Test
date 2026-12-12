import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body, isId } from "@/lib/http.ts";

const Edit = z.object({
  name: z.string().trim().min(1).max(80),
  protein_g: z.number().min(0).max(300), fiber_g: z.number().min(0).max(100), calories: z.number().int().min(0).max(5000),
});

export const OPTIONS = preflight;
// Users can correct the AI's numbers.
export const PUT = handle(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new HttpError(404, "Meal not found.");
  const b = await body(req, Edit);
  const rows = await q("update meals set name=$3, protein_g=$4, fiber_g=$5, calories=$6 where id = $1 and user_id = $2 returning id", [id, u.id, b.name, b.protein_g, b.fiber_g, b.calories]);
  if (!rows.length) throw new HttpError(404, "Meal not found.");
});
export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new HttpError(404, "Meal not found.");
  const rows = await q("delete from meals where id = $1 and user_id = $2 returning id", [id, u.id]);
  if (!rows.length) throw new HttpError(404, "Meal not found.");
});
