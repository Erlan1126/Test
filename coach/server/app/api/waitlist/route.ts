// The landing page waitlist. The page posts a plain HTML form here (no JS), and we answer with a redirect back to
// the page: /?joined=1 on success, /?err=email|busy|down otherwise. A JSON body gets a JSON answer instead.
// We keep the email (lower-cased), which form it came from, and when. No IP is stored; the rate limit uses a hash.
import { z } from "zod";
import { q } from "@/lib/db.ts";
import { limit, ipKey } from "@/lib/limits.ts";
import { HttpError } from "@/lib/errors.ts";

export const dynamic = "force-dynamic";

const Email = z.string().trim().toLowerCase().max(254).email();
const SOURCES = new Set(["hero", "footer", "ig", "tiktok", "fb", "youtube"]);

async function read(req: Request): Promise<{ email: string; source: string; company: string; json: boolean }> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return { email: String(b.email ?? ""), source: String(b.source ?? ""), company: String(b.company ?? ""), json: true };
  }
  const f = await req.formData().catch(() => null);
  return { email: String(f?.get("email") ?? ""), source: String(f?.get("source") ?? ""), company: String(f?.get("company") ?? ""), json: false };
}

function answer(req: Request, json: boolean, result: "joined" | "already" | "email" | "busy" | "down") {
  if (json) {
    const ok = result === "joined" || result === "already";
    const status = ok ? 200 : result === "email" ? 400 : result === "busy" ? 429 : 500;
    return Response.json(ok ? { ok: true, already: result === "already" } : { error: result }, { status });
  }
  const to = new URL("/", req.url);
  if (result === "joined") to.searchParams.set("joined", "1");
  else if (result === "already") to.searchParams.set("joined", "2");
  else to.searchParams.set("err", result);
  to.hash = "join";
  return Response.redirect(to, 303);
}

export async function POST(req: Request) {
  let json = false;
  try {
    const b = await read(req);
    json = b.json;
    // A filled honeypot means a bot: pretend it worked and store nothing.
    if (b.company.trim()) return answer(req, json, "joined");
    const email = Email.safeParse(b.email);
    if (!email.success) return answer(req, json, "email");
    const ip = ipKey(req);
    if (ip) await limit(`waitlist:${ip}`, 10, 3600, "busy");
    const source = SOURCES.has(b.source) ? b.source : "other";
    // Joining twice is fine: the first sign-up date and source are kept.
    const added = await q("insert into waitlist (email, source) values ($1, $2) on conflict (email) do nothing returning id", [email.data, source]);
    return answer(req, json, added.length ? "joined" : "already");
  } catch (e) {
    if (e instanceof HttpError && e.status === 429) return answer(req, json, "busy");
    console.error(e);
    return answer(req, json, "down");
  }
}

// Someone opening /api/waitlist in a browser just goes to the page.
export function GET(req: Request) {
  return Response.redirect(new URL("/#join", req.url), 303);
}
