// Team scoreboard feed (Vercel Cron every 6 hours, see vercel.json). Logs exactly one line, `[scoreboard] {json}`,
// which the live dashboard reads from production runtime logs. Aggregates only.
import { requireAdmin } from "@/lib/admin.ts";
import { handle } from "@/lib/http.ts";
import { scoreboard } from "@/lib/scoreboard.ts";
import { refreshActiveSubscriptions } from "@/lib/subscription.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = handle(async () => {
  await requireAdmin("CRON_SECRET").catch(() => requireAdmin());
  // Trials that ended or turned into paid plans since those people last opened the app.
  const refreshed = await refreshActiveSubscriptions();
  if (refreshed.failed) console.error("scoreboard: subscription refresh", refreshed);
  const s = await scoreboard();
  console.log("[scoreboard] " + JSON.stringify(s));
  return s;
});
