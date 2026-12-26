import * as Sentry from "@sentry/nextjs";
// CORS + JSON helpers. The iPhone app (Capacitor) calls this API from capacitor://localhost.
import { HttpError } from "./auth.ts";

const ALLOWED = new Set(["capacitor://localhost", "http://localhost", "https://localhost", "ionic://localhost", "http://localhost:5173"]);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  if (!ALLOWED.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export const preflight = (req: Request) => new Response(null, { status: 204, headers: cors(req) });

/** Postgres' own error number (e.g. 22P02): the report has no message, and the number says what kind it was. */
const dbCode = (e: unknown) => { const c = (e as { code?: unknown } | null)?.code; return typeof c === "string" && /^[0-9A-Z]{5}$/.test(c) ? { db: c } : {}; };

/** Wraps a route: adds CORS headers, turns thrown errors into JSON. */
export function handle(fn: (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    const headers = cors(req);
    try {
      const data = await fn(req, ctx);
      if (data instanceof Response) { for (const [k, v] of Object.entries(headers)) data.headers.set(k, v); return data; }
      return Response.json(data ?? { ok: true }, { headers });
    } catch (e) {
      // Sentry (a no-op unless SENTRY_DSN is set): every crash, plus our own 502-504s (AI or lookup down), by route.
      const route = new URL(req.url).pathname.replace(/[0-9a-f-]{36}/gi, "[id]");
      if (!(e instanceof HttpError) || (e.status >= 502 && e.code !== "food_lookup_off"))
        Sentry.captureException(e, { level: e instanceof HttpError ? "warning" : "error", tags: { route, code: e instanceof HttpError ? e.code ?? String(e.status) : "500", ...dbCode(e) } });
      if (e instanceof HttpError) return Response.json(e.code ? { error: e.message, code: e.code } : { error: e.message }, { status: e.status, headers });
      console.error(e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers });
    }
  };
}

export async function body<T>(req: Request, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }): Promise<T> {
  const raw = await req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Check what you entered.");
  return parsed.data;
}

/** Database ids are uuids. Anything else can't exist, so answer 404 instead of letting Postgres fail the cast (500). */
export const isId = (id: unknown): id is string =>
  typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** The phone's id for an item it may send more than once (offline retries). */
export const clientId = (v: unknown): string | null =>
  typeof v === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(v) ? v : null;
