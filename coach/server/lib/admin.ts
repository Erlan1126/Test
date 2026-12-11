// The team's own endpoints (metrics, coach evaluation, backups). Locked with a long random token kept in
// Vercel (ADMIN_TOKEN); without it they answer 404 as if they didn't exist.
import { headers } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { HttpError } from "./auth.ts";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function requireAdmin(envName = "ADMIN_TOKEN"): Promise<void> {
  const want = process.env[envName] ?? "";
  const got = ((await headers()).get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (want.length < 24 || !same(got, want)) throw new HttpError(404, "Not found.");
}
