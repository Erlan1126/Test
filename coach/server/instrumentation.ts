// Sentry for the server (errors and traces; console logs are not sent). Off unless env SENTRY_DSN is set. No PII: bodies, cookies,
// auth headers, query strings, error messages and user ids are stripped before anything leaves (lib/sentry-scrub.ts).
import * as Sentry from "@sentry/nextjs";
import { scrubEvent, scrubSpan } from "./lib/sentry-scrub.ts";

export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV || "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    // Nothing about people or their content: no user, cookies, query strings, bodies; headers only these two.
    dataCollection: { userInfo: false, cookies: false, urlQueryParams: false, httpBodies: [],
      httpHeaders: { request: { allow: ["user-agent", "content-type"] }, response: { allow: ["content-type"] } },
      // AI prompts and replies, SQL parameters and local variables can hold meals and health numbers: never sent.
      genAI: { inputs: false, outputs: false }, databaseQueryData: false, queues: false, stackFrameVariables: false },
    tracesSampleRate: Number(process.env.SENTRY_TRACES_RATE || 0),
    beforeSend: (e) => scrubEvent(e),
    // This version streams timings one by one and ignores beforeSendTransaction.
    beforeSendSpan: (s) => scrubSpan(s),
  });
}
export const onRequestError = Sentry.captureRequestError;
