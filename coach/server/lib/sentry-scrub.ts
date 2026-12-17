// What may reach Sentry from the server: the error, its stack, the route and status. Never request or response
// bodies (meals, photos, coach chats, health numbers), cookies, auth headers, query strings, or who the user is.
// Pure, so the unit test can check it.
type Ev = { request?: { data?: unknown; cookies?: unknown; headers?: Record<string, string>; query_string?: unknown; url?: string };
  user?: unknown; extra?: Record<string, unknown>; breadcrumbs?: { data?: unknown; message?: string }[] };
const KEEP_HEADERS = new Set(["user-agent", "content-type", "content-length"]);
export function scrubEvent<T extends Ev>(e: T): T {
  if (e.request) {
    delete e.request.data; delete e.request.cookies; delete e.request.query_string;
    if (e.request.url) e.request.url = e.request.url.split("?")[0];
    if (e.request.headers) e.request.headers = Object.fromEntries(Object.entries(e.request.headers).filter(([k]) => KEEP_HEADERS.has(k.toLowerCase())));
  }
  delete e.user; delete e.extra;
  // Breadcrumbs keep only what happened (e.g. "fetch api.anthropic.com 200"), not their payloads.
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map((b) => ({ ...b, data: undefined, message: b.message?.slice(0, 120) }));
  return e;
}
