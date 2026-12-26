// Goodserving 6.9: password reset by email (audit #6). Local QA server; the reset email goes to the stand-in
// Resend on the stub (/__mail/inbox), so the real code can be read here and nothing leaves the machine.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const PW = "correct horse 42";
let n = 0;
async function call(path, { method, body, token, ip } = {}) {
  const res = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(ip ? { "x-forwarded-for": ip } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const ipFor = () => `10.69.${n % 250}.${(n++ * 7) % 250}`;
async function user() {
  const email = `reset-${Date.now().toString(36)}-${n++}@example.com`;
  const r = await call("/auth/signup", { body: { email, password: PW, name: "Rae" }, ip: ipFor() });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return { email, token: r.data.token };
}
const inbox = async (to) => (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((m) => (m.to || []).includes(to));
const codeOf = (m) => /\b(\d{6})\b/.exec(m.subject)?.[1];

test("reset: the code arrives by email, sets a new password, signs out the old session and signs this phone in", async () => {
  const u = await user();
  const r = await call("/auth/reset-request", { body: { email: u.email.toUpperCase() }, ip: ipFor() });
  assert.equal(r.status, 200); assert.deepEqual(r.data, { ok: true });
  const mails = await inbox(u.email);
  assert.equal(mails.length, 1, "one email to that address");
  const m = mails[0];
  assert.match(m.from, /hello@erlanandco\.com/);
  const code = codeOf(m);
  assert.match(code, /^\d{6}$/);
  assert.ok(m.text.includes(code) && m.html.includes(code), "code is in the body");
  assert.match(m.text, /ignore this email/i);
  assert.doesNotMatch(JSON.stringify(m), /correct horse|password_hash/i, "no password in the email");

  const ok = await call("/auth/reset", { body: { email: u.email, code, password: "new horse 4242" }, ip: ipFor() });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.ok(ok.data.token);
  assert.equal((await call("/me", { token: u.token })).status, 401, "old session is signed out");
  assert.equal((await call("/me", { token: ok.data.token })).status, 200, "new session works");
  assert.equal((await call("/auth/login", { body: { email: u.email, password: PW }, ip: ipFor() })).status, 401, "old password stops working");
  assert.equal((await call("/auth/login", { body: { email: u.email, password: "new horse 4242" }, ip: ipFor() })).status, 200);
  // A used code never works twice.
  const again = await call("/auth/reset", { body: { email: u.email, code, password: "third horse 4242" }, ip: ipFor() });
  assert.equal(again.status, 400); assert.equal(again.data.code, "reset_invalid");
});

test("reset: an unknown email gets the same answer and no email; bad input is a clear 400", async () => {
  const ghost = `nobody-${Date.now().toString(36)}@example.com`;
  const r = await call("/auth/reset-request", { body: { email: ghost }, ip: ipFor() });
  assert.equal(r.status, 200); assert.deepEqual(r.data, { ok: true });
  assert.equal((await inbox(ghost)).length, 0);
  assert.equal((await call("/auth/reset-request", { body: { email: "not-an-email" }, ip: ipFor() })).status, 400);
  const u = await user();
  for (const body of [{ email: u.email, code: "12345", password: "long enough 1" }, { email: u.email, code: "123456", password: "short" }, { email: u.email, code: "abcdef", password: "long enough 1" }]) {
    const b = await call("/auth/reset", { body, ip: ipFor() });
    assert.equal(b.status, 400, JSON.stringify(body));
  }
  // No code was asked for: any code is refused the same way.
  const none = await call("/auth/reset", { body: { email: u.email, code: "000000", password: "long enough 1" }, ip: ipFor() });
  assert.equal(none.status, 400); assert.equal(none.data.code, "reset_invalid");
});

test("reset: a wrong code 5 times kills the code; only the newest code works; 3 requests an hour", async () => {
  const u = await user();
  await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() });
  const first = codeOf((await inbox(u.email)).at(-1));
  await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() });
  const second = codeOf((await inbox(u.email)).at(-1));
  if (first !== second) {
    const old = await call("/auth/reset", { body: { email: u.email, code: first, password: "new horse 4242" }, ip: ipFor() });
    assert.equal(old.status, 400, "an older code stops working once a new one is sent");
  }
  const wrong = second === "999999" ? "999998" : "999999";
  for (let i = 0; i < 5; i++) {
    const w = await call("/auth/reset", { body: { email: u.email, code: wrong, password: "new horse 4242" }, ip: ipFor() });
    assert.equal(w.status, 400);
  }
  const dead = await call("/auth/reset", { body: { email: u.email, code: second, password: "new horse 4242" }, ip: ipFor() });
  assert.equal(dead.status, 400, "after 5 wrong tries even the right code is refused");
  assert.equal((await call("/auth/login", { body: { email: u.email, password: PW }, ip: ipFor() })).status, 200, "password unchanged");
  // Third request in the hour still answers; the fourth is rate limited.
  assert.equal((await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() })).status, 200);
  const fourth = await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() });
  assert.equal(fourth.status, 429);
  assert.match(fourth.data.error || JSON.stringify(fourth.data), /wait/i);
});

test("reset: two taps at once with the right code sign in once", async () => {
  const u = await user();
  await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() });
  const code = codeOf((await inbox(u.email)).at(-1));
  const both = await Promise.all([1, 2].map(() => call("/auth/reset", { body: { email: u.email, code, password: "new horse 4242" }, ip: ipFor() })));
  assert.deepEqual(both.map((b) => b.status).sort(), [200, 400]);
});

test("reset: deleting the account removes its reset codes too", async () => {
  const u = await user();
  await call("/auth/reset-request", { body: { email: u.email }, ip: ipFor() });
  const code = codeOf((await inbox(u.email)).at(-1));
  assert.equal((await call("/account", { method: "DELETE", token: u.token })).status, 200);
  const r = await call("/auth/reset", { body: { email: u.email, code, password: "new horse 4242" }, ip: ipFor() });
  assert.equal(r.status, 400);
});
