// POST /api/admin/review-account {password?, ask_ai_again?}: creates or resets the App Review account (lib/review.ts).
// ask_ai_again: true clears its AI answer and keeps the password and sign-ins (Google Play uses the same password).
// Who may call it: the release workflow, by sending a short-lived App Store Connect API token it signed with
// Sately's ASC key (lib/asc.ts, Apple checks it; no new shared secret), or the team with ADMIN_TOKEN or
// REVIEW_SETUP_TOKEN. Anyone else gets 404. Returns {email, created, from, to, meals, logs}; never the password.
import { z } from "zod";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/admin.ts";
import { holdsAscKey } from "@/lib/asc.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { handle, body } from "@/lib/http.ts";
import { HttpError } from "@/lib/errors.ts";
import { resetReviewAccount } from "@/lib/review.ts";

const Body = z.object({ password: z.string().min(16, "Password too short.").max(128).optional(), ask_ai_again: z.boolean().optional() });

export const dynamic = "force-dynamic";
export const POST = handle(async (req) => {
  const ip = ipKey(req);
  if (ip) await limit(`review:${ip}`, 20, 3600, "Too many tries.");
  const token = ((await headers()).get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!(await holdsAscKey(token).catch(() => false))) {
    await requireAdmin("REVIEW_SETUP_TOKEN").catch(() => requireAdmin());
  }
  const b = await body(req, Body);
  const r = await resetReviewAccount(b.password ?? null, undefined, b.ask_ai_again);
  if (!r) throw new HttpError(400, "No review account yet: send a password to create it.");
  console.log("[review] account reset", { created: r.created, from: r.from, to: r.to, meals: r.meals, logs: r.logs });
  return { ...r, askAiAgain: !!b.ask_ai_again }; // the release script checks this: an older server ignores the ask
});
