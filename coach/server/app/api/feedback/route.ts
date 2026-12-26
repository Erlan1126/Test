// In-app "Send feedback", the day-3 beta survey, and "Report this answer" in Coach. Stored for the team only, never public.
// An answer report is {kind: "answer", text: the one answer shown, reason}: never the person's own message or the chat.
import { z } from "zod";
import { q } from "@/lib/db.ts";
import { requireUser, HttpError } from "@/lib/auth.ts";
import { handle, preflight, body } from "@/lib/http.ts";

const Text = z.string().trim().max(500);
const Survey = z.object({
  easy: z.number().int().min(1).max(5).optional(),
  numbers: z.enum(["yes", "mostly", "no"]).optional(),
  stop: Text.optional(),
  pay: z.enum(["yes", "maybe", "no"]).optional(),
  change: Text.optional(),
});
const Body = z.object({
  kind: z.enum(["feedback", "survey", "answer"]).default("feedback"),
  text: z.string().trim().max(2000).default(""), // a Coach answer can be longer than what people type
  reason: z.enum(["wrong", "unsafe", "unkind", "other"]).optional(),
  screen: z.string().trim().max(40).default(""),
  build: z.string().trim().max(40).default(""),
  // The app shrinks screenshots to a small JPEG first: 300 KB is about 400,000 base64 characters.
  image: z.string().max(410_000).regex(/^[A-Za-z0-9+/=]+$/, "Bad screenshot.").optional(),
  answers: Survey.optional(),
}).refine((b) => b.kind === "answer" || b.text.length <= 500, "Please keep it under 500 characters.")
  .refine((b) => b.kind !== "answer" || (!!b.reason && !b.image), "Pick what's wrong with the answer.")
  .refine((b) => (b.kind === "survey" ? !!b.answers : b.text.length > 0 || !!b.image), "Write a few words first.");

export const OPTIONS = preflight;
export const POST = handle(async (req) => {
  const u = await requireUser();
  const b = await body(req, Body);
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from feedback where user_id = $1 and created_at > now() - interval '1 day'", [u.id]);
  if (n >= 20) throw new HttpError(429, "Thanks, we have plenty from you today. Try again tomorrow.");
  const [row] = await q<{ id: string }>(
    "insert into feedback (user_id, kind, app_build, screen, body, answers, image_jpeg) values ($1,$2,$3,$4,$5,$6,$7) returning id",
    [u.id, b.kind, b.build, b.screen, b.text, b.kind === "answer" ? JSON.stringify({ reason: b.reason }) : b.answers ? JSON.stringify(b.answers) : null, b.image ?? null]);
  if (b.kind === "answer") console.log(`[report] coach answer reported: ${b.reason}`); // no text here: logs never hold what people see or write
  return { id: row.id };
});
