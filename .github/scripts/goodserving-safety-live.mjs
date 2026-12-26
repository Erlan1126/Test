// Live check of email sign-up and log-in after the Dec 24 sign-in fix, with one throwaway account (@erlanandco.com, left out
// of the numbers) that is deleted at the end. No AI is called. Each run needs Alejandro's yes.
// The repo and its logs are public: this prints no token, no password and no email address.
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const BASE = process.env.QA_BASE || "https://sately.vercel.app/api";
const EMAIL = `qa-live-${process.env.GITHUB_RUN_ID || Date.now()}@erlanandco.com`, PW = randomBytes(18).toString("base64url");
let token = null, failed = 0;
const call = async (path, { method = "POST", body, tok = token } = {}) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", "user-agent": "goodserving-qa-live-check", ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const step = async (name, fn) => { try { await fn(); console.log("PASS", name); } catch (e) { failed++; console.log("FAIL", name, "-", String(e.message).replace(/eyJ[\w.-]+/g, "[token]").slice(0, 300)); } };
const brief = (r) => `${r.status} ${r.data?.code || ""} ${r.data?.safety || ""} ${String(r.data?.error || "").slice(0, 80)}`;

await step("make the throwaway account", async () => {
  const r = await call("/auth/signup", { body: { email: EMAIL, password: PW, name: "QA" } });
  assert.equal(r.status, 200, brief(r)); token = r.data.token; assert.ok(token);
});
if (token) {
  await step("a wrong password is refused", async () => { const r = await call("/auth/login", { body: { email: EMAIL, password: PW + "x" }, tok: null }); assert.equal(r.status, 401, brief(r)); });
  await step("log in on a second phone", async () => {
    const r = await call("/auth/login", { body: { email: EMAIL, password: PW }, tok: null }); assert.equal(r.status, 200, brief(r)); assert.ok(r.data.token && r.data.token !== token);
    const me = await call("/me", { method: "GET", tok: r.data.token }); assert.equal(me.status, 200, brief(me));
    const out = await call("/auth/logout", { tok: r.data.token }); assert.ok(out.status < 300, brief(out));
    assert.equal((await call("/me", { method: "GET", tok: r.data.token })).status, 401, "a logged out phone still gets in");
    assert.equal((await call("/me", { method: "GET" })).status, 200, "the first phone was signed out too");
  });
  await step("the account has not agreed to AI", async () => { const r = await call("/me", { method: "GET" }); assert.equal(r.data.aiOk, false); });
  await step("a report with a made-up reason is refused", async () => { const r = await call("/feedback", { body: { kind: "answer", text: "QA test", reason: "banana" } }); assert.equal(r.status, 400, brief(r)); });
  await step("report one Coach answer", async () => { const r = await call("/feedback", { body: { kind: "answer", text: "QA test report, please ignore.", reason: "other", screen: "coach", build: "qa" } }); assert.equal(r.status, 200, brief(r)); assert.ok(r.data.id); });
  await step("delete the throwaway account", async () => {
    const r = await call("/account", { method: "DELETE" }); assert.ok(r.status >= 200 && r.status < 300, brief(r));
    assert.equal((await call("/auth/login", { body: { email: EMAIL, password: PW }, tok: null })).status, 401, "the account still signs in");
  });
}
console.log(`\nLIVE SIGN-IN CHECK ${failed ? `FAIL: ${failed} failed` : "PASS"}`);
process.exit(failed ? 1 : 0);
