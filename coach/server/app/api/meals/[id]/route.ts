import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body, isId } from "@/lib/http.ts";

// Only an AI estimate comes with a tip. Any other source clears it.
const WITH_TIP = ["text", "photo", "library"];
const Edit = z.object({
  name: z.string().trim().min(1).max(80),
  protein_g: z.number().min(0).max(300), fiber_g: z.number().min(0).max(100), calories: z.number().int().min(0).max(5000),
  // Items 32 + 33, optional so the apps already in people's hands keep working. Left out = unchanged; null = clear.
  carbs_g: z.number().min(0).max(500).nullable().optional(), fat_g: z.number().min(0).max(300).nullable().optional(), sugar_g: z.number().min(0).max(300).nullable().optional(),
  // Big update, row 33: a meal renamed to a different food takes that food's numbers, so the old tip and source go too.
  // Left out = unchanged. The other sources are for Undo, which puts the old food back as it was.
  tip: z.string().trim().max(400).optional(),
  source: z.enum(["quick", "usual", "barcode", "entered", "label", "search", "text", "photo", "library", "coach"]).optional(),
  // When they ate it, as an ISO time. It must stay within two days of the meal's date: the time moves, not the day.
  at: z.string().datetime({ offset: true }).optional(),
});

export const OPTIONS = preflight;
// Users can correct the AI's numbers.
export const PUT = handle(async (req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new HttpError(404, "Meal not found.");
  const b = await body(req, Edit);
  const sets = ["name=$3", "protein_g=$4", "fiber_g=$5", "calories=$6"];
  const args: unknown[] = [id, u.id, b.name, b.protein_g, b.fiber_g, b.calories];
  const add = (col: string, v: unknown) => { args.push(v); sets.push(`${col}=$${args.length}`); };
  for (const k of ["carbs_g", "fat_g", "sugar_g"] as const) if (b[k] !== undefined) add(k, b[k]);
  if (b.source) { add("source", b.source); add("tip", WITH_TIP.includes(b.source) ? b.tip ?? "" : ""); }
  else if (b.tip === "") add("tip", "");
  let near = "";
  if (b.at) { add("eaten_at", b.at); near = ` and abs(extract(epoch from ($${args.length}::timestamptz - day::timestamp))) < 172800`; }
  const rows = await q(`update meals set ${sets.join(", ")} where id = $1 and user_id = $2${near} returning id`, args);
  if (!rows.length) throw new HttpError(404, "Meal not found.");
});
export const DELETE = handle(async (_req, ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  if (!isId(id)) throw new HttpError(404, "Meal not found.");
  const rows = await q("delete from meals where id = $1 and user_id = $2 returning id", [id, u.id]);
  if (!rows.length) throw new HttpError(404, "Meal not found.");
});
