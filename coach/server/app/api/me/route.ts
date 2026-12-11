import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser } from "@/lib/auth.ts";
import { access } from "@/lib/subscription.ts";
import { MEDICATIONS } from "@/lib/nutrition.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Body = z.object({
  name: z.string().trim().max(60),
  medication: z.enum(MEDICATIONS),
  proteinGoal: z.number().int().min(20).max(300),
  fiberGoal: z.number().int().min(5).max(80),
  waterGoal: z.number().int().min(16).max(200),
});

export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  // ?refresh=1 right after a purchase so the new subscription shows at once.
  const a = await access(u, new URL(req.url).searchParams.get("refresh") === "1");
  // The last few shots drive the shot-week strip and the injection-site rotation.
  const shots = await q<{ day: string; label: string }>(
    "select to_char(day, 'YYYY-MM-DD') as day, label from logs where user_id = $1 and kind = 'shot' order by day desc, created_at desc limit 4", [u.id]);
  return { id: u.id, email: u.email, name: u.name, medication: u.medication, proteinGoal: u.proteinGoal, fiberGoal: u.fiberGoal, waterGoal: u.waterGoal, access: a, shots };
});
export const PUT = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  await q("update users set name = $2, medication = $3, protein_goal = $4, fiber_goal = $5, water_goal = $6 where id = $1",
    [u.id, b.name, b.medication, b.proteinGoal, b.fiberGoal, b.waterGoal]);
});
