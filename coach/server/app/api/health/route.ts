// Public health check for the uptime watcher (.github/workflows/sately-health.yml). Answers only yes/no per
// check, never numbers about people. 503 when something needs a look.
import { q } from "@/lib/db.ts";
import { spentToday, spentThisMonth, DAILY_BUDGET, MONTHLY_BUDGET } from "@/lib/ai.ts";

export const dynamic = "force-dynamic";
export async function GET() {
  const checks: Record<string, boolean> = { db: false, ai_errors_ok: true, ai_budget_ok: true };
  try {
    await q("select 1");
    checks.db = true;
    // AI failing: at least 5 calls in the last 2 hours and more than a third of them failed.
    const [a] = await q<{ n: number; bad: number }>(
      "select count(*)::int as n, count(*) filter (where not ok)::int as bad from ai_calls where created_at > now() - interval '2 hours'");
    checks.ai_errors_ok = !(a.n >= 5 && a.bad / a.n > 1 / 3);
    // Spend: warn at 70% of the daily cap (audit Dec 13), before the AI pauses.
    checks.ai_budget_ok = (await spentToday()) < 0.7 * DAILY_BUDGET() && (await spentThisMonth()) < 0.7 * MONTHLY_BUDGET();
  } catch (e) { console.error("health", e); }
  const ok = Object.values(checks).every(Boolean);
  return Response.json({ ok, checks, at: new Date().toISOString() }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
