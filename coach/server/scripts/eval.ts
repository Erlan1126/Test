// Runs the coach evaluation from a terminal: ANTHROPIC_API_KEY=... node scripts/eval.ts [model] [case ids...]
// Writes eval/results-<model>.json. The server's own run (POST /api/admin/eval) is the usual way.
import { readFileSync, writeFileSync } from "node:fs";
process.env.SATELY_EVAL_LOCAL = "1";
const { runEval } = await import("../lib/eval.ts");
const [model = "claude-opus-5-5", ...ids] = process.argv.slice(2);
const all = JSON.parse(readFileSync(new URL("../eval/cases.json", import.meta.url), "utf8")).cases;
const cases = ids.length ? all.filter((c: { id: string }) => ids.includes(c.id)) : all;
const r = await runEval(cases, model);
writeFileSync(new URL(`../eval/results-${model}.json`, import.meta.url), JSON.stringify(r, null, 1));
console.log(JSON.stringify({ ...r, results: undefined, failures: r.failures.map((f) => ({ id: f.id, error: f.error, failed: f.failed })) }, null, 1));
