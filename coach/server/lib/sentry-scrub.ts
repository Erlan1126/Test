// What may reach Sentry from the server: the kind of error, its stack, the route and status. Never the error's own message
// (Postgres and JSON errors quote what the person typed; the full message stays in our server log), never request or response
// bodies (meals, photos, coach chats, health numbers), cookies, auth headers, query strings, or who the user is.
// Pure, so the unit test can check it.
type Ev = { request?: { data?: unknown; cookies?: unknown; headers?: Record<string, string>; query_string?: unknown; url?: string };
  user?: unknown; extra?: Record<string, unknown>; breadcrumbs?: { category?: string; data?: unknown; message?: string }[];
  message?: unknown; logentry?: unknown; transaction?: string; contexts?: Record<string, Record<string, unknown> | undefined>;
  exception?: { values?: { value?: string }[] } };
const noQuery = (s: string) => s.split("?")[0];
const KEEP_HEADERS = new Set(["user-agent", "content-type", "content-length"]);
export function scrubEvent<T extends Ev>(e: T): T {
  if (e.request) {
    delete e.request.data; delete e.request.cookies; delete e.request.query_string;
    if (e.request.url) e.request.url = noQuery(e.request.url);
    if (e.request.headers) e.request.headers = Object.fromEntries(Object.entries(e.request.headers).filter(([k]) => KEEP_HEADERS.has(k.toLowerCase())));
  }
  delete e.user; delete e.extra; delete e.message; delete e.logentry;
  for (const x of e.exception?.values ?? []) x.value = "(message kept in our server log)";
  if (e.transaction) e.transaction = noQuery(e.transaction);
  const next = e.contexts?.nextjs;
  if (typeof next?.request_path === "string") next.request_path = noQuery(next.request_path);
  // Console lines can repeat an error's message. Other breadcrumbs keep only what happened (e.g. "fetch api.anthropic.com 200"), not their payloads.
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map((b) => ({ ...b, data: undefined, message: b.category === "console" ? undefined : b.message?.slice(0, 120) }));
  return e;
}

/** Request timings (off while SENTRY_TRACES_RATE is 0): food search words sit in the address, so everything after "?" goes. */
export function scrubSpan<T extends { name: string; attributes?: Record<string, unknown> }>(span: T): T {
  span.name = noQuery(span.name);
  for (const [k, a] of Object.entries(span.attributes ?? {})) {
    if (/query|fragment/i.test(k)) delete span.attributes![k];
    else if (typeof a === "string") span.attributes![k] = noQuery(a);
    else if (a && typeof a === "object" && typeof (a as { value?: unknown }).value === "string") (a as { value: string }).value = noQuery((a as { value: string }).value);
  }
  return span;
}
