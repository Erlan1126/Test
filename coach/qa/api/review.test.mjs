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
  // Nobody says yes to the AI for the reviewer: the app has to ask first.
  assert.equal(me.aiConsent, null);
  assert.equal((await call("/coach", { token, body: { message: "What should I have for dinner?", day: made.data.to, plan: 2, history: [] } })).data.code, "ai_consent");
  await call("/consent", { token, body: { ai: true } });
  const chat = await call("/coach", { token, body: { message: "What should I have for dinner?", day: made.data.to, plan: 2, history: [] } });
  assert.equal(chat.status, 200, JSON.stringify(chat.data));
  assert.ok(chat.data.reply);

  // Refreshing the sample days without a password keeps the sign-in: Google Play uses the same one.
  assert.equal((await call("/admin/review-account", { token: ADMIN, body: {} })).status, 200);
  assert.equal((await call("/auth/login", { body: { email: made.data.email, password } })).status, 200);
  assert.equal((await call("/me", { token })).data.aiConsent, true, "the nightly refresh keeps a yes");
  await call("/consent", { token, body: { ai: false } });
  await call("/admin/review-account", { token: ADMIN, body: {} });
  assert.equal((await call("/me", { token })).data.aiConsent, false, "and a no");
  assert.equal((await call("/admin/review-account", { token: "x".repeat(29), body: {} })).status, 404);
});
