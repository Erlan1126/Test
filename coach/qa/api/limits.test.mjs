// AI spending limits (server/lib/ai.ts): people who don't pay have their own monthly and daily limit, people who pay
// never push them over it and are never paused. The harness runs with $25 a day, $144 a month free, $500 for everyone.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
const d = new Date(); const DAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let n = 0;

async function call(path, { body, token } = {}) {
  const res = await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function sql(text, params) { const c = new pg.Client({ connectionString: DB }); await c.connect(); try { return (await c.query(text, params)).rows; } finally { await c.end(); } }
async function user({ pays = false } = {}) {
  const r = await call("/auth/signup", { body: { email: `lim-${Date.now().toString(36)}-${n++}@example.com`, password: "correct horse 42", name: "Lim" } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const u = { token: r.data.token, id: r.data.userId };
  await call("/consent", { body: { ai: true }, token: u.token });
  if (pays) {
    await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: u.id }) });
    await call("/me?refresh=1", { token: u.token });
  }
  return u;
}
const chat = (u) => call("/coach", { body: { day: DAY, message: "what should I eat next?", history: [] }, token: u.token });
/** Adds spend as if it had been made: `paying` true, false, or null (a call from before the column existed). */
const spent = (usd, paying, when = "month") => sql(
  `insert into ai_calls (kind, model, cost_usd, paying, created_at)
   values ('limit-test', 'test', $1, $2, case when $3 = 'month' then date_trunc('month', now() at time zone 'utc') at time zone 'utc' else now() end)`, [usd, paying, when]);
const budgetOk = async () => (await call("/health")).data.checks.ai_budget_ok;
afterEach(() => sql("delete from ai_calls where kind = 'limit-test'"));

test("every AI call is saved as made for a paying person or not", async () => {
  const free = await user(), payer = await user({ pays: true });
  assert.equal((await chat(free)).status, 200);
  assert.equal((await chat(payer)).status, 200);
  const paid = async (u) => (await sql("select paying from ai_calls where user_id = $1", [u.id])).map((r) => r.paying);
  assert.deepEqual(await paid(free), [false]);
  assert.deepEqual(await paid(payer), [true]);
});

test("a lot of spend by paying people doesn't pause free use", async () => {
  await spent(390, true);
  await spent(40, true, "today"); // $430 in total, past the $400 where free use ends
  assert.equal((await chat(await user())).status, 503, "the last 20% of the month is kept for people who pay");
  await sql("delete from ai_calls where kind = 'limit-test' and cost_usd = 390");
  assert.equal((await chat(await user())).status, 200, "$40 today by paying people doesn't use up the free day");
  await spent(300, true);
  assert.equal((await chat(await user())).status, 200, "$340 this month by paying people leaves free use on");
});

test("free use pauses at its own $144 a month, and paying people carry on", async () => {
  await spent(100, false); await spent(44, null);
  const r = await chat(await user());
  assert.equal(r.status, 503);
  assert.match(r.data.error, /short break/);
  assert.equal((await chat(await user({ pays: true }))).status, 200);
});

test("free use pauses at $25 in a day, and paying people carry on", async () => {
  await spent(25, false, "today");
  assert.equal((await chat(await user())).status, 503);
  assert.equal((await chat(await user({ pays: true }))).status, 200);
});

test("paying people carry on past every limit", async () => {
  await spent(200, false); await spent(400, true);
  assert.equal((await chat(await user({ pays: true }))).status, 200);
});

test("the health check warns before the free limit and before the total", async () => {
  assert.equal(await budgetOk(), true);
  await spent(101, false);
  assert.equal(await budgetOk(), false, "70% of $144 free");
  await sql("delete from ai_calls where kind = 'limit-test'");
  await spent(340, true);
  assert.equal(await budgetOk(), true);
  await spent(11, true);
  assert.equal(await budgetOk(), false, "70% of $500 for everyone");
});

test("a shared network (a phone company, an office) lets many new people in; only accounts that get free AI are held to 10", async () => {
  const net = `203.0.113.${1 + Math.floor(Math.random() * 250)}`;
  await sql("delete from rate_limits where key like 'signup%'");
  const join = (plan) => fetch(`${BASE}/auth/signup`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": net },
    body: JSON.stringify({ email: `net-${Date.now().toString(36)}-${n++}@example.com`, password: "correct horse 42", ...(plan ? { plan } : {}) }) }).then((r) => r.status);
  for (let i = 0; i < 40; i++) assert.equal(await join(2), 200, `new person ${i + 1} on the same network`);
  for (let i = 0; i < 10; i++) assert.equal(await join(), 200, "the old app, with free checks");
  assert.equal(await join(), 429, "the 11th account with free checks waits");
  assert.equal(await join(1), 429);
  assert.equal(await join(2), 200, "and doesn't block the new app");
  await sql("update rate_limits set hits = 200 where key like 'signup-paid:%'");
  assert.equal(await join(2), 429, "there is still a ceiling");
  await sql("delete from rate_limits where key like 'signup%'");
});

test("a shared network can log in as often as it likes; 30 wrong passwords still close it", async () => {
  const net = `198.51.100.${1 + Math.floor(Math.random() * 250)}`, email = (i) => `in-${run}-${i}@example.com`, run = Date.now().toString(36);
  const login = (i, password) => fetch(`${BASE}/auth/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": net }, body: JSON.stringify({ email: email(i), password }) }).then((r) => r.status);
  for (let i = 0; i < 8; i++) assert.equal((await call("/auth/signup", { body: { email: email(i), password: "correct horse 42", plan: 2 } })).status, 200);
  for (let i = 0; i < 40; i++) assert.equal(await login(i % 8, "correct horse 42"), 200, `login ${i + 1}`);
  for (let i = 0; i < 30; i++) assert.equal(await login(100 + i, "wrong horse 42"), 401, `wrong ${i + 1}`);
  assert.equal(await login(200, "wrong horse 42"), 429); assert.equal(await login(0, "correct horse 42"), 429);
});
