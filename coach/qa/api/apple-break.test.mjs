// Sign in with Apple on an account made by email. Email sign-up never checks the address, so whoever made the
// account may not be its owner. QA's attempts to break it. Local QA server; Apple's signature comes from the stand-in (harness/apple-keys.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const OLD = "made by someone 1", DAY = new Date().toISOString().slice(0, 10), run = Date.now().toString(36);
let n = 0;
async function call(path, { body, token } = {}) {
  const res = await fetch(BASE + path, { method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.71.${n % 250}.${(n++ * 7) % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const signup = async (email) => { const r = await call("/auth/signup", { body: { email, password: OLD, name: "" } }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const login = (email, password) => call("/auth/login", { body: { email, password } });
const me = async (token) => (await call("/me", { token })).status;
async function apple(sub, email, more = {}) {
  const { token } = await (await fetch(`${STUB}/__apple/token`, { method: "POST", body: JSON.stringify({ sub: `${sub}-${run}`, email, email_verified: "true", ...more }) })).json();
  return call("/auth/apple", { body: { identityToken: token } });
}
async function reset(email, password) {
  assert.equal((await call("/auth/reset-request", { body: { email } })).status, 200);
  const m = (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((x) => (x.to || []).includes(email)).pop();
  return call("/auth/reset", { body: { email, code: /\b(\d{6})\b/.exec(m.subject)[1], password } });
}


import pg from "pg";
import { DATABASE_URL } from "../harness/server.mjs";
const db = async (sql, args) => { const c = new pg.Client({ connectionString: DATABASE_URL }); await c.connect(); try { return (await c.query(sql, args)).rows; } finally { await c.end(); } };

test("two links at once (a double tap): one account, nobody left inside, no crash", async () => {
  const codes = [];
  for (let i = 0; i < 12; i++) {
    const email = `twice${i}-${run}@example.com`, other = await signup(email);
    const r = await Promise.all([apple(`twice${i}`, email), apple(`twice${i}`, email)]);
    codes.push(r.map((x) => x.status).join("+"));
    assert.equal(await me(other.token), 401, "first phone out");
    assert.equal((await login(email, OLD)).status, 401);
    const good = r.filter((x) => x.status === 200); assert.ok(good.length >= 1);
    for (const g of good) { assert.equal(g.data.userId, other.userId); assert.equal(await me(g.data.token), 200, "a winner is signed in"); }
  }
  console.log("double tap answers", codes.join(" "));
  assert.ok(codes.every((c) => c === "200+200"), "a double tap must not show an error: " + codes.join(" "));
});

test("two first sign-ins at once with a new Apple account: no crash", async () => {
  const codes = [];
  for (let i = 0; i < 8; i++) { const r = await Promise.all([0, 1].map(() => apple(`new${i}`, `new${i}-${run}@example.com`))); codes.push(r.map((x) => x.status).join("+")); }
  console.log("new account answers", codes.join(" "));
  assert.ok(codes.every((c) => c === "200+200"), codes.join(" "));
});

test("a login in the same moment as the link never survives it", async () => {
  let survived = 0, logins = 0;
  for (let i = 0; i < 40; i++) {
    const email = `race${i}-${run}@example.com`; await signup(email);
    const tries = Array.from({ length: 8 }, (_, k) => new Promise((ok) => setTimeout(() => login(email, OLD).then(ok), k * 12)));
    const link = apple(`race${i}`, email);
    const got = (await Promise.all([link, ...tries])).slice(1).filter((x) => x.status === 200);
    logins += got.length;
    for (const g of got) if (await me(g.data.token) === 200) survived++;
  }
  console.log(`logins that got in during the link: ${logins}, still inside after it: ${survived}`);
  assert.equal(survived, 0);
});

test("a reset code asked for before the link and used after it still works, and only for the inbox", async () => {
  const email = `late-${run}@example.com`, other = await signup(email);
  assert.equal((await call("/auth/reset-request", { body: { email } })).status, 200);
  const a = await apple("late", email); assert.equal(a.status, 200);
  const m = (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((x) => (x.to || []).includes(email)).pop();
  const r = await call("/auth/reset", { body: { email, code: /\b(\d{6})\b/.exec(m.subject)[1], password: "owner's own pass 4" } });
  assert.equal(r.status, 200); assert.equal(await me(other.token), 401); assert.equal((await login(email, OLD)).status, 401);
});

test("wrong codes never count as the owner's", async () => {
  const email = `wrong-${run}@example.com`, other = await signup(email);
  await call("/auth/reset-request", { body: { email } });
  for (const code of ["000000", "111111", "222222"]) await call("/auth/reset", { body: { email, code, password: "guessing it 1" } });
  assert.equal((await apple("wrong", email)).status, 200);
  assert.equal(await me(other.token), 401); assert.equal((await login(email, OLD)).status, 401);
});

test("an account that already has Apple: another Apple account with the same email gets a clear answer and changes nothing", async () => {
  const email = `has-${run}@example.com`; await signup(email);
  const a = await apple("has-a", email); assert.equal(a.status, 200);
  const b = await apple("has-b", email);
  assert.equal(await me(a.data.token), 200, "the first stays in");
  console.log("second Apple account, same email:", b.status, JSON.stringify(b.data).slice(0, 120));
  assert.notEqual(b.status, 200); assert.ok(b.status < 500, `answered ${b.status}`);
  assert.equal((await apple("has-a", email)).data.userId, a.data.userId, "the account stays with the first Apple account");
});

test("the first person's yes to AI doesn't speak for the owner", async () => {
  const email = `yes-${run}@example.com`, other = await signup(email);
  const c = await call("/consent", { token: other.token, body: { ai: true, version: 2 } }); assert.equal(c.status, 200, JSON.stringify(c.data));
  const a = await apple("yes", email); assert.equal(a.status, 200);
  const [u] = await db("select ai_consent from users where id = $1", [a.data.userId]);
  assert.equal(u.ai_consent, null, `AI answer after the link: ${u.ai_consent}`);
});

test("after the link the server itself refuses the AI until the owner agrees, with the answer the app knows", async () => {
  const email = `gate-${run}@example.com`, other = await signup(email);
  await call("/consent", { token: other.token, body: { ai: true, version: 2 } });
  await db("update users set review_access = true where id = $1", [other.userId]); // Pro, so only the AI answer can stop it
  const ask = (token) => call("/coach", { token, body: { message: "What can I have for lunch?", messages: [{ role: "user", content: "What can I have for lunch?" }], day: DAY } });
  await fetch(`${STUB}/__ai/reset`, { method: "POST" });
  const a = await apple("gate", email), r = await ask(a.data.token);
  console.log("AI after the link:", r.status, JSON.stringify(r.data).slice(0, 160));
  assert.equal(r.data.code, "ai_consent"); assert.equal((await (await fetch(`${STUB}/__ai/requests`)).json()).length, 0, "nothing reached the AI");
  assert.equal((await call("/consent", { token: a.data.token, body: { ai: true, version: 2 } })).status, 200);
  assert.equal((await ask(a.data.token)).status, 200, "works once the owner agrees");
});

test("someone who confirmed their email keeps their AI answer when they add Apple, a yes and a no", async () => {
  for (const ai of [true, false]) {
    const email = `keep-${ai}-${run}@example.com`; await signup(email); const own = await reset(email, "owner's own pass 5");
    await call("/consent", { token: own.data.token, body: { ai, version: 2 } });
    const a = await apple(`keep-${ai}`, email); const [u] = await db("select ai_consent, ai_consent_version from users where id = $1", [a.data.userId]);
    assert.equal(u.ai_consent, ai); assert.equal(await me(own.data.token), 200);
  }
});

test("a login with the old password in the same moment as a reset never survives it, and gets the normal answer", async () => {
  let survived = 0, logins = 0; const answers = {};
  for (let i = 0; i < 30; i++) {
    const email = `rr${i}-${run}@example.com`; await signup(email);
    await call("/auth/reset-request", { body: { email } });
    const m = (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((x) => (x.to || []).includes(email)).pop();
    const tries = Array.from({ length: 8 }, (_, k) => new Promise((ok) => setTimeout(() => login(email, OLD).then(ok), k * 12)));
    const [r, ...got] = await Promise.all([call("/auth/reset", { body: { email, code: /\b(\d{6})\b/.exec(m.subject)[1], password: "owner's own pass 6" } }), ...tries]);
    assert.equal(r.status, 200); assert.equal(await me(r.data.token), 200, "the owner stays in");
    for (const g of got) { answers[g.status] = (answers[g.status] || 0) + 1; if (g.status === 200) { logins++; if (await me(g.data.token) === 200) survived++; } }
  }
  console.log(`reset: logins that got in ${logins}, still inside ${survived}, answers ${JSON.stringify(answers)}`);
  assert.equal(survived, 0); assert.deepEqual(Object.keys(answers).filter((x) => !["200", "401"].includes(x)), []);
});

test("ordinary sign-up, login on two phones and log out still work", async () => {
  const email = `plain-${run}@example.com`, a = await signup(email), b = await login(email, OLD), c = await login(email, OLD);
  for (const x of [a.token, b.data.token, c.data.token]) assert.equal(await me(x), 200);
  assert.equal((await login(email, "not the password")).status, 401);
});
