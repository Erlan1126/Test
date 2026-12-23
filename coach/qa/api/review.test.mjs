// Apple's reviewer signs in with our review account. In 1.1.0 every AI feature is Pro, so if this account were not
// Pro, the reviewer would see only locked screens. Local server only, with a made-up address and password.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("Local only.");
const ADMIN = "qa-admin-token-not-a-real-one";
async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

test("App Review account: signs in, is Pro, has sample days, and the Coach answers a 1.1.0 app", async () => {
  const password = `qa-${randomUUID()}`;
  const made = await call("/admin/review-account", { token: ADMIN, body: { password } });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  assert.ok(made.data.meals >= 30 && made.data.logs >= 20);
  assert.doesNotMatch(JSON.stringify(made.data), new RegExp(password), "the password never comes back");
  const inn = await call("/auth/login", { body: { email: made.data.email, password } });
  assert.equal(inn.status, 200, JSON.stringify(inn.data));
  const token = inn.data.token;
  const me = (await call("/me", { token })).data;
  assert.equal(me.access.subscribed, true);
  // App Review 5.1.2(i): nobody says yes for the reviewer. The app has to ask, and nothing reaches the AI before that.
  const ask = () => call("/coach", { token, body: { message: "What should I have for dinner?", day: made.data.to, plan: 2, history: [] } });
  const aiCount = async () => (await (await fetch("http://127.0.0.1:4010/__ai/requests")).json()).length;
  assert.equal(me.aiConsent, null, "a new review account has not answered yet");
  const before = await aiCount();
  assert.equal((await ask()).data.code, "ai_consent");
  assert.equal(await aiCount(), before, "nothing was sent before the yes");
  assert.equal((await call("/consent", { token, body: { ai: true, version: 2 } })).data.version, 2);
  const chat = await ask();
  assert.equal(chat.status, 200, JSON.stringify(chat.data));
  assert.ok(chat.data.reply);

  // Refreshing the sample days without a password keeps the sign-in: Google Play uses the same one.
  assert.equal((await call("/admin/review-account", { token: ADMIN, body: {} })).status, 200);
  assert.equal((await call("/auth/login", { body: { email: made.data.email, password } })).status, 200);
  // The nightly refresh keeps the reviewer's own answer, a yes and a no.
  assert.equal((await call("/me", { token })).data.aiConsentVersion, 2, "a yes survives the refresh");
  await call("/consent", { token, body: { ai: false } });
  assert.equal((await call("/admin/review-account", { token: ADMIN, body: {} })).status, 200);
  assert.equal((await call("/me", { token })).data.aiConsent, false, "a no survives the refresh");
  assert.equal((await ask()).data.code, "ai_consent");
  // Before a submission the answer can be cleared without a new password: same sign-in, no answer.
  const again = await call("/admin/review-account", { token: ADMIN, body: { ask_ai_again: true } });
  assert.equal(again.status, 200); assert.equal(again.data.askAiAgain, true, "it says so, or the release script stops");
  const cleared = (await call("/me", { token })).data;
  assert.equal(cleared.aiConsent, null, "the answer is cleared and the same sign-in still works");
  assert.equal(cleared.aiConsentVersion ?? null, null);
  assert.equal((await ask()).data.code, "ai_consent");
  // A new password starts unanswered again too.
  assert.equal((await call("/admin/review-account", { token: ADMIN, body: { password: `qa-${randomUUID()}` } })).status, 200);
  assert.equal((await call("/me", { token: (await call("/auth/login", { body: { email: made.data.email, password } })).data.token ?? token })).data.aiConsent ?? null, null);
  assert.equal((await call("/admin/review-account", { token: "x".repeat(29), body: {} })).status, 404);
});
