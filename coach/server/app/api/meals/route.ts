import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { withCheck } from "@/lib/checks.ts";
import { analyzeMeal, readLabel } from "@/lib/ai.ts";
import { mealSources } from "@/lib/sources.ts";
import { requireAiConsent } from "@/lib/consent.ts";
import { Day } from "@/lib/nutrition.ts";
import { handle, preflight, body, clientId } from "@/lib/http.ts";

const Body = z.object({
  day: Day,
  // The app shrinks photos to ~1024px JPEG first; 1.5 MB of base64 is plenty.
  image: z.string().max(1_500_000).regex(/^[A-Za-z0-9+/=]+$/, "Bad photo.").optional(),
  text: z.string().trim().max(500).optional(),
  library: z.boolean().optional(),
  // "label": a photo of a Nutrition Facts panel. The numbers are read, not estimated, and nothing is saved:
  // the app shows them, the person picks servings, then saves with quick + source "label".
  kind: z.enum(["meal", "label"]).default("meal"),
  // One-tap foods with known label values: no AI, and no free check used.
  client_id: z.string().optional(),
  // A described meal can be estimated first and saved only when the person says so: the estimate comes back
  // with preview: true and nothing is saved. The check is taken for the estimate. The app then saves the
  // numbers it was given with quick + source "text". Older apps never send it.
  preview: z.boolean().optional(),
  quick: z.object({ name: z.string().trim().min(1).max(80), protein_g: z.number().min(0).max(300), fiber_g: z.number().min(0).max(100), calories: z.number().int().min(0).max(5000),
    // Optional extras (item 33). Left out = not given; older apps never send them.
    carbs_g: z.number().min(0).max(500).nullable().optional(), fat_g: z.number().min(0).max(300).nullable().optional(), sugar_g: z.number().min(0).max(300).nullable().optional(),
    // The AI's one-line tip, kept when an estimate shown as a preview is saved.
    tip: z.string().trim().max(400).optional() }).optional(),
  // Where a no-AI meal came from, shown in small grey on the meal (spec 16): one-tap food, a usual, barcode or typed numbers.
  source: z.enum(["quick", "usual", "barcode", "entered", "label", "search", "text"]).default("quick"),
}).refine((b) => b.image || b.text || b.quick, "Add a photo or describe the meal.");

export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  if (b.quick) {
    const k = b.quick;
    // Same client_id again (a retry whose first answer was lost): return the meal already saved.
    const [row] = await q<{ id: string }>(
      `insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source, client_id, carbs_g, fat_g, sugar_g) values ($1,$2,$3,$4,$5,$6,$12,$8,$7,$9,$10,$11)
       on conflict (user_id, client_id) where client_id is not null do update set client_id = excluded.client_id returning id`,
      [u.id, b.day, k.name, k.protein_g, k.fiber_g, k.calories, clientId(b.client_id), b.source, k.carbs_g ?? null, k.fat_g ?? null, k.sugar_g ?? null, b.source === "text" ? k.tip ?? "" : ""]);
    return { id: row.id, ...k, tip: b.source === "text" ? k.tip ?? "" : "", source: b.source };
  }
  await requireAiConsent(u.id);
  if (b.kind === "label") {
    if (!b.image) throw new HttpError(400, "Take a photo of the nutrition label.");
    const r = await withCheck(u, () => readLabel(b.image!, u.id), (x) => x.is_label);
    if (!r.is_label) throw new HttpError(422, "That doesn't look like a nutrition label. Try again with the whole panel in the photo.", "not_label");
    return { kind: "label", read_from: "label", ...r };
  }
  // Same client_id as a meal already saved (Try again after a lost answer): return that meal, with no second
  // AI call and no second free check (Codex C3).
  const cid = clientId(b.client_id);
  if (cid) {
    const [dup] = await q<{ id: string; name: string; protein_g: number; fiber_g: number; calories: number; tip: string; source: string }>(
      "select id, name, protein_g, fiber_g, calories, tip, source from meals where user_id = $1 and client_id = $2", [u.id, cid]);
    if (dup) return { id: dup.id, source: dup.source, name: dup.name, protein_g: Number(dup.protein_g), fiber_g: Number(dup.fiber_g), calories: Number(dup.calories), tip: dup.tip || "", sources: mealSources(dup) };
  }
  // An estimate already made for this id (the answer was lost and the app tried again): the same one comes
  // back, with no second AI call and no second free check.
  const wantsPreview = !!b.preview && !!b.text && !b.image;
  if (wantsPreview && cid) {
    const [old] = await q<{ data: Record<string, unknown> }>("select data from meal_previews where user_id = $1 and client_id = $2 and created_at > now() - interval '1 day'", [u.id, cid]);
    if (old) return { preview: true, source: "text", ...old.data, sources: mealSources(old.data, b.text) };
  }
  // A free check is reserved before the AI call and given back if it fails or the photo isn't food.
  const m = await withCheck(u, () => analyzeMeal({ imageJpegBase64: b.image, text: b.text }, u.id), (r) => r.is_food);
  if (!m.is_food) throw new HttpError(422, "That doesn't look like food. Try another photo or type what you ate.");
  const est = { name: m.name, protein_g: m.protein_g, fiber_g: m.fiber_g, calories: m.calories, tip: m.tip, gentle: m.gentle, gentle_note: m.gentle_note,
    protein_low: m.protein_low, protein_high: m.protein_high, confidence: m.confidence, question: m.question };
  if (wantsPreview) {
    if (cid) {
      await q("delete from meal_previews where user_id = $1 and created_at < now() - interval '1 day'", [u.id]);
      await q("insert into meal_previews (user_id, client_id, data) values ($1,$2,$3) on conflict (user_id, client_id) do update set data = excluded.data, created_at = now()", [u.id, cid, JSON.stringify(est)]);
    }
    return { preview: true, source: "text", ...est, sources: mealSources(est, b.text) };
  }
  const [row] = await q<{ id: string }>(
    `insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source, client_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     on conflict (user_id, client_id) where client_id is not null do update set client_id = excluded.client_id returning id`,
    [u.id, b.day, m.name, m.protein_g, m.fiber_g, m.calories, m.tip, b.image ? (b.library ? "library" : "photo") : "text", cid]);
  return { id: row.id, source: b.image ? (b.library ? "library" : "photo") : "text", ...est, sources: mealSources(est, b.text) };
});
