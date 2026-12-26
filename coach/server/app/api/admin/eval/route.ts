// Runs the coach evaluation on the server (production key, real model) and returns the graded results.
// POST /api/admin/eval  body: { model?: string, ids?: string[] }   Admin token only. About $1 per full run.
import { z } from "zod";
import { requireAdmin } from "@/lib/admin.ts";
import { handle, body } from "@/lib/http.ts";
import { runEval, type Case } from "@/lib/eval.ts";
import { MODEL } from "@/lib/ai.ts";
import data from "@/eval/cases.json";

const Body = z.object({
  model: z.enum(["claude-opus-5-6", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]).optional(),
  ids: z.array(z.string().max(10)).max(100).optional(),
  full: z.boolean().optional(),
});

export const maxDuration = 300;
export const POST = handle(async (req) => {
  await requireAdmin();
  const b = await body(req, Body);
  const all = (data as { cases: Case[] }).cases;
  const cases = b.ids?.length ? all.filter((c) => b.ids!.includes(c.id)) : all;
  const r = await runEval(cases, b.model ?? MODEL);
  return b.full ? r : { ...r, results: undefined };
});
