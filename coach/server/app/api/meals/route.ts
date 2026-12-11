import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { access, useFreeCheck } from "@/lib/subscription.ts";
import { analyzeMeal } from "@/lib/ai.ts";
import { Day } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  day: Day,
  // The app shrinks photos to ~1024px JPEG first; 1.5 MB of base64 is plenty.
  image: z.string().max(1_500_000).regex(/^[A-Za-z0-9+/=]+$/, "Bad photo.").optional(),
  text: z.string().trim().max(500).optional(),
  // One-tap foods with known label values: no AI, and no free check used.
  quick: z.object({ name: z.string().trim().min(1).max(80), protein_g: z.number().min(0).max(300), fiber_g: z.number().min(0).max(100), calories: z.number().int().min(0).max(5000) }).optional(),
}).refine((b) => b.image || b.text || b.quick, "Add a photo or describe the meal.");

export const maxDuration = 60;
export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  if (b.quick) {
    const k = b.quick;
    const [row] = await q<{ id: string }>(
      "insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source) values ($1,$2,$3,$4,$5,$6,'','quick') returning id",
      [u.id, b.day, k.name, k.protein_g, k.fiber_g, k.calories]);
    return { id: row.id, ...k, tip: "" };
  }
  const a = await access(u);
  if (!a.allowed) throw new HttpError(402, "Your free checks are used up. Start your free week to keep going.");
  const m = await analyzeMeal({ imageJpegBase64: b.image, text: b.text });
  if (!m.is_food) throw new HttpError(422, "That doesn't look like food. Try another photo or type what you ate.");
  if (!a.subscribed) await useFreeCheck(u);
  const [row] = await q<{ id: string }>(
    "insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id",
    [u.id, b.day, m.name, m.protein_g, m.fiber_g, m.calories, m.tip, b.image ? "photo" : "text"]);
  return { id: row.id, name: m.name, protein_g: m.protein_g, fiber_g: m.fiber_g, calories: m.calories, tip: m.tip, gentle: m.gentle, gentle_note: m.gentle_note };
});
