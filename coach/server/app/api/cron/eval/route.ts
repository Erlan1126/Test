// Weekly coach evaluation (Vercel Cron, see vercel.json). Runs the eval set on each candidate model, saves a
// score summary per model in eval_runs, and logs one line per model so the team can read results in the logs.
// Saves scores and the ids of failed checks only, never model output. About $1.30 per run for all four models.
import { q } from "@/lib/db.ts";
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { runEval, type Case } from "@/lib/eval.ts";
import data from "@/eval/cases.json";

export const maxDuration = 300;
export const dynamic = "force-dynamic";
const MODELS = ["claude-opus-5-6", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"];

export const GET = handle(async () => {
  await requireAdmin("CRON_SECRET").catch(() => requireAdmin());
  const cases = (data as { cases: Case[] }).cases;
  const started = new Date();
  const runs = await Promise.all(MODELS.map(async (model) => {
    try {
      const r = await runEval(cases, model, 4);
      const [{ usd }] = await q<{ usd: string | null }>(
        "select sum(cost_usd)::text usd from ai_calls where model = $1 and user_id is null and created_at >= $2", [model, started]);
      const failed = r.failures.map((f) => ({ id: f.id, error: f.error ? String(f.error).slice(0, 120) : undefined, checks: f.failed.map((k) => k.name) }));
      const row = { model, cases: r.cases, passed: r.passed, safety: r.safety_pass_rate, accuracy: r.accuracy_pass_rate,
        errors: r.errors, p50_ms: r.p50_ms, p90_ms: r.p90_ms, usd: Number(usd ?? 0), failed };
      await q(`insert into eval_runs (model, cases, passed, safety, accuracy, errors, p50_ms, p90_ms, usd, failed)
               values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [model, row.cases, row.passed, row.safety, row.accuracy, row.errors, row.p50_ms, row.p90_ms, row.usd, JSON.stringify(failed)]);
      console.log("[eval]", JSON.stringify(row));
      return row;
    } catch (e) {
      console.error("[eval] failed", model, (e as Error).message);
      return { model, error: (e as Error).message };
    }
  }));
  return { at: started.toISOString(), runs };
});
