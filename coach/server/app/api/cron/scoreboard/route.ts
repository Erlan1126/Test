// Team scoreboard feed (Vercel Cron every 6 hours, see vercel.json). Logs exactly one line, `[scoreboard] {json}`,
// which the live dashboard reads from production runtime logs. Aggregates only.
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { scoreboard } from "@/lib/scoreboard.ts";

export const dynamic = "force-dynamic";
export const GET = handle(async () => {
  await requireAdmin("CRON_SECRET").catch(() => requireAdmin());
  const s = await scoreboard();
  console.log("[scoreboard] " + JSON.stringify(s));
  return s;
});
