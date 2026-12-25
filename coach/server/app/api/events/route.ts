// Product analytics: the phone sends small batches of named steps (opened the app, saw the paywall, ...).
// First party only: no ad ids, no IP addresses, no health values. Signed in or not (anon_id covers the
// steps before signup). Unknown event names are dropped, so nothing unplanned gets collected.
import { z } from "zod";
import { q } from "@/lib/db.ts";
import { currentUser } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { EVENT_NAMES } from "@/lib/events.ts";
import { forward } from "@/lib/posthog.ts";

const Prop = z.union([z.string().max(40), z.number(), z.boolean()]);
const Body = z.object({
  anon_id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Bad id."),
  build: z.string().trim().max(40).default(""),
  // "Share usage stats" in You, AI and privacy, off until the person turns it on. Only an app that starts it off sends
  // optedIn, so steps from older builds, where it started on without asking, are not kept or sent to PostHog either.
  share: z.boolean().default(true),
  optedIn: z.boolean().default(false),
  events: z.array(z.object({
    name: z.string().max(40),
    props: z.record(z.string().max(30), Prop).optional(),
  })).min(1).max(25),
});

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const b = await body(req, Body);
  const u = await currentUser().catch(() => null);
  await limit(`events:${u?.id ?? b.anon_id}`, 600, 86400, "Too many events.");
  const ip = ipKey(req);
  if (ip) await limit(`events-ip:${ip}`, 3000, 86400, "Too many events.");
  if (!b.share || !b.optedIn) return { saved: 0 };
  const known = new Set<string>(EVENT_NAMES);
  const kept = b.events.filter((e) => known.has(e.name)).map((e) => ({
    name: e.name, props: e.props && Object.keys(e.props).length ? Object.fromEntries(Object.entries(e.props).slice(0, 8)) : null }));
  const rows = kept.map((e) => [b.anon_id, u?.id ?? null, e.name, e.props ? JSON.stringify(e.props) : null, b.build]);
  if (!rows.length) return { saved: 0 };
  const values = rows.map((_, i) => `($${i * 5 + 1},$${i * 5 + 2},$${i * 5 + 3},$${i * 5 + 4},$${i * 5 + 5})`).join(",");
  await q(`insert into events (anon_id, user_id, name, props, app_build) values ${values}`, rows.flat());
  await forward(kept, { userId: u?.id ?? null, anonId: b.anon_id, build: b.build });
  return { saved: rows.length };
});
