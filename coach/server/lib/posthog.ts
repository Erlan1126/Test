// Product funnels in PostHog, fed only from /api/events: the same named steps we already keep (setup steps,
// first meal, paywall view, purchase, opens), with their small allowlisted props. No PostHog code runs in the
// app, so nothing else can leave: no screens, no taps, no meal or health content, no device ids, no IP.
// Off unless env POSTHOG_KEY is set; for a person who turned off "Share usage stats", /api/events drops the steps before this.
export const POSTHOG_TIMEOUT_MS = 2000;
type Ev = { name: string; props?: Record<string, string | number | boolean> | null };

/** Pure: our events -> one PostHog batch. Signed-in people use their account id, linked to the pre-signup anon id. */
export function toBatch(events: Ev[], who: { userId: string | null; anonId: string; build: string }, now = new Date()) {
  return events.map((e, i) => ({
    event: e.name,
    distinct_id: who.userId ?? `anon:${who.anonId}`,
    timestamp: new Date(now.getTime() + i).toISOString(),
    properties: {
      ...(e.props ?? {}),
      app_build: who.build || undefined,
      ...(who.userId ? { $anon_distinct_id: `anon:${who.anonId}` } : { $process_person_profile: false }),
      $geoip_disable: true,
      $lib: "sately-server",
    },
  }));
}

export async function forward(events: Ev[], who: { userId: string | null; anonId: string; build: string }) {
  const key = process.env.POSTHOG_KEY;
  if (!key || !events.length) return;
  const host = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
  try {
    const res = await fetch(`${host}/batch/`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: key, batch: toBatch(events, who) }),
      signal: AbortSignal.timeout(POSTHOG_TIMEOUT_MS),
    });
    if (!res.ok) console.error("posthog", res.status);
  } catch (e) { console.error("posthog failed", (e as Error).name); } // analytics never breaks the app
}
