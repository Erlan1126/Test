// POST /api/admin/review-account {password?}: creates or resets the App Review account (lib/review.ts).
// Locked with REVIEW_SETUP_TOKEN, a token only the release workflow holds (not the full admin token);
// without it this answers 404. Returns {email, created, from, to, meals, logs}; never echoes the password.
import { z } from "zod";
import { requireAdmin } from "@/lib/admin.ts";
import { handle, body } from "@/lib/http.ts";
import { HttpError } from "@/lib/errors.ts";
import { resetReviewAccount } from "@/lib/review.ts";

const Body = z.object({ password: z.string().min(16, "Password too short.").max(128).optional() });

export const dynamic = "force-dynamic";
export const POST = handle(async (req) => {
  await requireAdmin("REVIEW_SETUP_TOKEN").catch(() => requireAdmin());
  const b = await body(req, Body);
  const r = await resetReviewAccount(b.password ?? null);
  if (!r) throw new HttpError(400, "No review account yet: send a password to create it.");
  console.log("[review] account reset", { created: r.created, from: r.from, to: r.to, meals: r.meals, logs: r.logs });
  return r;
});
