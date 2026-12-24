// Server API suite. Runs against the local QA server (harness/server.mjs) with the stand-in AI and
// RevenueCat (harness/stubs.mjs). Never against production: the URL must be local.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");

const PW = "correct horse 42";
// The local QA database, for checks the API can't show (what was stored, what was deleted). Local only.
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("API tests only read a local database.");
const DAY = "2026-12-14";
let n = 0;
const mail = () => `api-${Date.now().toString(36)}-${n++}@example.com`;
async function call(path, { method, body, token, origin } = {}) {
  const res = await fetch(BASE + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(origin ? { origin } : {}) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}
async function user() {
  const email = mail();
  const r = await call("/auth/signup", { body: { email, password: PW, name: "Api" } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  await call("/consent", { body: { ai: true }, token: r.data.token }); // 1.0: AI routes need consent (launch audit L33)
  return { email, token: r.data.token, id: r.data.userId };
}
const stub = (p, body) => fetch(STUB + p, { method: "POST", body: JSON.stringify(body || {}) });

test("signup, duplicate email, login, wrong password, logout", async () => {
  const u = await user();
  assert.equal((await call("/auth/signup", { body: { email: u.email.toUpperCase(), password: PW } })).status, 409, "same email in capitals is the same account");
  assert.equal((await call("/auth/login", { body: { email: u.email, password: "nope nope" } })).status, 401);
  const ok = await call("/auth/login", { body: { email: ` ${u.email} `, password: PW } });
  assert.equal(ok.status, 200);
  assert.equal((await call("/auth/logout", { body: {}, token: ok.data.token })).status, 200);
  assert.equal((await call("/me", { token: ok.data.token })).status, 401, "a logged-out token stops working");
  assert.equal((await call("/me", { token: u.token })).status, 200, "other sessions keep working");
});

test("every private route needs a login", async () => {
  const routes = [["GET", `/me`], ["PUT", "/me"], ["GET", `/day?day=${DAY}`], ["POST", "/meals"], ["POST", "/logs"], ["POST", "/ideas"],
    ["GET", `/summary?from=${DAY}&to=${DAY}`], ["DELETE", "/account"], ["DELETE", "/meals/00000000-0000-0000-0000-000000000000"], ["DELETE", "/logs/00000000-0000-0000-0000-000000000000"], ["POST", "/feedback"]];
  for (const [method, path] of routes) {
    const r = await call(path, { method, body: method === "GET" || method === "DELETE" ? undefined : {}, token: undefined });
    assert.equal(r.status, 401, `${method} ${path} without a login gave ${r.status}`);
    const bad = await call(path, { method, body: method === "GET" || method === "DELETE" ? undefined : {}, token: "forged-token" });
    assert.equal(bad.status, 401, `${method} ${path} with a forged token gave ${bad.status}`);
  }
});

test("bad input gets a clear 400, never a 500", async () => {
  const u = await user();
  const cases = [
    ["POST", "/logs", { day: DAY, kind: "water", amount: -5 }], ["POST", "/logs", { day: "2026-13-45", kind: "water", amount: 8 }],
    ["POST", "/logs", { day: DAY, kind: "rocket", amount: 1 }], ["POST", "/logs", "not json"], ["POST", "/logs", { day: DAY, kind: "symptom", label: "nausea", amount: 9 }],
    ["POST", "/meals", { day: DAY }], ["POST", "/meals", { day: DAY, text: "x".repeat(600) }], ["POST", "/meals", { day: DAY, image: "<script>" }],
    ["POST", "/meals", { day: DAY, quick: { name: "", protein_g: 1, fiber_g: 1, calories: 1 } }], ["POST", "/meals", { day: DAY, quick: { name: "Bar", protein_g: 9999, fiber_g: 1, calories: 1 } }],
    ["PUT", "/me", { name: "A", medication: "Aspirin", proteinGoal: 100, fiberGoal: 25, waterGoal: 64 }], ["PUT", "/me", { name: "A", medication: "Zepbound", proteinGoal: 5000, fiberGoal: 25, waterGoal: 64 }],
    ["GET", "/day?day=yesterday"], ["GET", `/summary?from=${DAY}&to=2026-01-01`], ["GET", "/summary?from=2026-01-01&to=2026-12-31"],
    ["POST", "/ideas", { day: "nope" }],
  ];
  for (const [method, path, body] of cases) {
    const r = await call(path, { method, body, token: u.token });
    assert.equal(r.status, 400, `${method} ${path} ${JSON.stringify(body)?.slice(0, 60)} gave ${r.status}: ${JSON.stringify(r.data)}`);
    assert.ok(typeof r.data.error === "string" && r.data.error.length > 3 && !/zod|invalid_type|stack|sql/i.test(r.data.error), `error message is human: ${r.data.error}`);
  }
});

test("ids that aren't real ids give 404, never a 500", async () => {
  const u = await user();
  for (const p of ["/meals/not-a-uuid", "/logs/not-a-uuid", "/meals/1", "/logs/%27%3B%20drop%20table%20users"]) {
    const r = await call(p, { method: "DELETE", token: u.token });
    assert.equal(r.status, 404, `DELETE ${p} gave ${r.status}`);
  }
  const r = await call("/meals/not-a-uuid", { method: "PUT", token: u.token, body: { name: "X", protein_g: 1, fiber_g: 1, calories: 1 } });
  assert.equal(r.status, 404, `PUT /meals/not-a-uuid gave ${r.status}`);
});

test("one person can never read, change or delete another person's data", async () => {
  const a = await user(), b = await user();
  const meal = await call("/meals", { token: a.token, body: { day: DAY, quick: { name: "A's yogurt", protein_g: 20, fiber_g: 0, calories: 150 } } });
  const log = await call("/logs", { token: a.token, body: { day: DAY, kind: "water", amount: 8 } });
  assert.equal(meal.status, 200); assert.equal(log.status, 200);
  assert.equal((await call(`/meals/${meal.data.id}`, { method: "DELETE", token: b.token })).status, 404);
  assert.equal((await call(`/meals/${meal.data.id}`, { method: "PUT", token: b.token, body: { name: "hacked", protein_g: 0, fiber_g: 0, calories: 0 } })).status, 404);
  assert.equal((await call(`/logs/${log.data.id}`, { method: "DELETE", token: b.token })).status, 404);
  const bDay = await call(`/day?day=${DAY}`, { token: b.token });
  assert.equal(bDay.data.meals.length, 0); assert.equal(bDay.data.logs.length, 0);
  const aDay = await call(`/day?day=${DAY}`, { token: a.token });
  assert.equal(aDay.data.meals[0].name, "A's yogurt");
  assert.equal(aDay.data.totals.water_oz, 8);
});

test("logging round trip: meals, logs, edits, totals, summary", async () => {
  const u = await user();
  assert.equal((await call("/me", { method: "PUT", token: u.token, body: { name: "Api", medication: "Zepbound", proteinGoal: 110, fiberGoal: 25, waterGoal: 64, goalWeight: 170, medStatus: "on" } })).status, 200);
  const t = await call("/meals", { token: u.token, body: { day: DAY, text: "two eggs and toast" } });
  assert.equal(t.status, 200); assert.equal(t.data.protein_g, 31);
  const p = await call("/meals", { token: u.token, body: { day: DAY, image: "aGVsbG8=" } });
  assert.equal(p.status, 200); assert.match(p.data.name, /salmon/i);
  assert.equal((await call(`/meals/${t.data.id}`, { method: "PUT", token: u.token, body: { name: "Eggs", protein_g: 20, fiber_g: 1, calories: 300 } })).status, 200);
  await call("/logs", { token: u.token, body: { day: DAY, kind: "water", amount: 8 } });
  await call("/logs", { token: u.token, body: { day: DAY, kind: "shot", label: "5 mg · Left belly", amount: 0 } });
  await call("/logs", { token: u.token, body: { day: DAY, kind: "symptom", label: "nausea", amount: 2 } });
  const d = await call(`/day?day=${DAY}`, { token: u.token });
  assert.equal(d.data.totals.protein_g, 58); assert.equal(d.data.totals.water_oz, 8); assert.equal(d.data.totals.shot, true);
  assert.equal(d.data.goals.protein, 110);
  const s = await call(`/summary?from=2026-12-01&to=${DAY}`, { token: u.token });
  assert.equal(s.status, 200); assert.equal(s.data.days.length, 14);
  assert.deepEqual(s.data.days.at(-1).shots, ["5 mg · Left belly"]);
  const me = await call("/me", { token: u.token });
  assert.equal(me.data.goalWeight, 170); assert.equal(me.data.shots[0].day, DAY);
});

test("a meal renamed to a different food takes a new tip and source; today's app leaves both alone", async () => {
  const u = await user();
  const m = await call("/meals", { token: u.token, body: { day: DAY, quick: { name: "Chocolate", protein_g: 3, fiber_g: 1, calories: 235, tip: "Old tip" }, source: "text" } });
  const put = async (extra) => { const r = await call(`/meals/${m.data.id}`, { method: "PUT", token: u.token, body: { name: "Broccoli", protein_g: 4, fiber_g: 5, calories: 55, ...extra } }); if (r.status !== 200) return r.status; const x = (await call(`/day?day=${DAY}`, { token: u.token })).data.meals[0]; return [x.tip, x.source]; };
  assert.deepEqual(await put({}), ["Old tip", "text"], "no new fields: both stay");
  assert.deepEqual(await put({ tip: "Alone" }), ["Old tip", "text"], "a tip needs its source");
  assert.deepEqual(await put({ tip: "New tip", source: "text" }), ["New tip", "text"]);
  assert.deepEqual(await put({ tip: "New tip", source: "search" }), ["", "search"], "only an AI estimate has a tip");
  assert.deepEqual(await put({ source: "text" }), ["", "text"], "a new estimate without a tip clears the old one");
  assert.equal(await put({ source: "made-up" }), 400);
  assert.equal(await put({ tip: "x".repeat(401), source: "text" }), 400);
});

test("not food: refused with 422 and no free check used", async () => {
  const u = await user();
  const r = await call("/meals", { token: u.token, body: { day: DAY, text: "my left shoe" } });
  assert.equal(r.status, 422);
  assert.equal((await call("/me", { token: u.token })).data.access.freeChecksLeft, 3);
});

test("3 free checks, then 402; a subscriber is never blocked", async () => {
  const u = await user();
  for (let i = 0; i < 3; i++) assert.equal((await call("/meals", { token: u.token, body: { day: DAY, text: `bowl ${i}` } })).status, 200);
  assert.equal((await call("/meals", { token: u.token, body: { day: DAY, text: "one more" } })).status, 402);
  assert.equal((await call("/ideas", { token: u.token, body: { day: DAY } })).status, 402);
  // Free logging still works without checks.
  assert.equal((await call("/meals", { token: u.token, body: { day: DAY, quick: { name: "Bar", protein_g: 20, fiber_g: 3, calories: 200 } } })).status, 200);
  await stub("/__rc/subscribe", { id: u.id });
  const me = await call("/me?refresh=1", { token: u.token });
  assert.equal(me.data.access.subscribed, true);
  assert.equal((await call("/meals", { token: u.token, body: { day: DAY, text: "after paying" } })).status, 200);
});

test("free checks can't be overspent by tapping twice at once (Codex audit 8)", async () => {
  const u = await user();
  for (let i = 0; i < 2; i++) await call("/meals", { token: u.token, body: { day: DAY, text: `bowl ${i}` } });
  await stub("/__ai/config", { delayMs: 800 });
  try {
    const results = await Promise.all([1, 2, 3].map((i) => call("/meals", { token: u.token, body: { day: DAY, text: `same time ${i}` } })));
    const ok = results.filter((r) => r.status === 200).length;
    assert.equal(ok, 1, `with 1 free check left, ${ok} of 3 simultaneous checks went through`);
  } finally { await stub("/__ai/config", { delayMs: 0 }); }
});

test("what the AI receives: only the meal and today's numbers, never the email, name or doses", async () => {
  const u = await user();
  await call("/me", { method: "PUT", token: u.token, body: { name: "Zelda", medication: "Zepbound", proteinGoal: 100, fiberGoal: 25, waterGoal: 64 } });
  await call("/logs", { token: u.token, body: { day: DAY, kind: "shot", label: "7.5 mg · Right thigh", amount: 0 } });
  await call("/logs", { token: u.token, body: { day: DAY, kind: "weight", amount: 201 } });
  await stub("/__ai/reset");
  await call("/meals", { token: u.token, body: { day: DAY, text: "tuna sandwich" } });
  await call("/ideas", { token: u.token, body: { day: DAY } });
  // Only what was sent: the stand-in also notes the time in milliseconds, and those digits can hold "201".
  const sent = JSON.stringify((await (await fetch(`${STUB}/__ai/requests`)).json()).map((r) => r.body));
  for (const secret of [u.email, "Zelda", "7.5 mg", "Right thigh", "201"]) assert.ok(!sent.includes(secret), `the AI was sent "${secret}"`);
});

test("CORS: the iPhone app is allowed, other websites are not", async () => {
  const app = await call("/me", { method: "OPTIONS", origin: "capacitor://localhost" });
  assert.equal(app.headers.get("access-control-allow-origin"), "capacitor://localhost");
  const evil = await call("/me", { method: "OPTIONS", origin: "https://evil.example" });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
});

test("delete account removes the person and everything they logged", async () => {
  const u = await user();
  await call("/logs", { token: u.token, body: { day: DAY, kind: "water", amount: 8 } });
  assert.equal((await call("/account", { method: "DELETE", token: u.token })).status, 200);
  assert.equal((await call("/me", { token: u.token })).status, 401);
  assert.equal((await call("/auth/login", { body: { email: u.email, password: PW } })).status, 401);
  const again = await call("/auth/signup", { body: { email: u.email, password: PW } });
  assert.equal(again.status, 200, "the email can be used again");
  assert.equal((await call(`/day?day=${DAY}`, { token: again.data.token })).data.logs.length, 0, "old data is gone");
});

test("beta feedback and the day-3 survey: stored, checked, limited to 20 a day, private to the person", async () => {
  const u = await user();
  const bad = [
    {}, { kind: "feedback", text: "   " }, { kind: "survey" }, { kind: "survey", answers: { easy: 9 } }, { kind: "survey", answers: { pay: "sure" } },
    { kind: "feedback", text: "x".repeat(501) }, { kind: "feedback", text: "hi", image: "<script>" }, { kind: "feedback", text: "hi", image: "A".repeat(410_001) }, { kind: "spam", text: "hi" },
  ];
  for (const b of bad) {
    const r = await call("/feedback", { token: u.token, body: b });
    assert.equal(r.status, 400, `${JSON.stringify(b).slice(0, 80)} gave ${r.status}`);
    assert.ok(r.data.error && !/zod|stack|sql/i.test(r.data.error), `human message, got ${JSON.stringify(r.data)}`);
  }
  const fb = await call("/feedback", { token: u.token, body: { kind: "feedback", text: "The water button is tiny", screen: "today", build: "2612111200", image: "/9j/4AAQ" } });
  assert.equal(fb.status, 200, JSON.stringify(fb.data));
  assert.match(fb.data.id, /^[0-9a-f-]{36}$/);
  const sv = await call("/feedback", { token: u.token, body: { kind: "survey", answers: { easy: 4, numbers: "mostly", pay: "maybe", change: "Bigger text" } } });
  assert.equal(sv.status, 200, JSON.stringify(sv.data));
  // 2 sent; 18 more are fine, the 21st in a day is refused kindly, and another person is not affected.
  for (let i = 0; i < 18; i++) assert.equal((await call("/feedback", { token: u.token, body: { text: `note ${i}` } })).status, 200);
  const over = await call("/feedback", { token: u.token, body: { text: "one more" } });
  assert.equal(over.status, 429);
  assert.match(over.data.error || "", /tomorrow/i);
  const other = await user();
  assert.equal((await call("/feedback", { token: other.token, body: { text: "hello" } })).status, 200, "the limit is per person");
  // Nothing can read feedback back through the API, and it goes with the account.
  assert.notEqual((await call("/feedback", { method: "GET", token: u.token })).status, 200);
  if (DB) {
    const pg = (await import("pg")).default;
    const c = new pg.Client({ connectionString: DB }); await c.connect();
    try {
      const count = async (id) => (await c.query("select count(*)::int as n from feedback where user_id = $1", [id])).rows[0].n;
      assert.equal(await count(u.id), 20);
      const row = (await c.query("select kind, screen, app_build, answers from feedback where user_id = $1 and kind = 'survey'", [u.id])).rows[0];
      assert.deepEqual(row.answers, { easy: 4, numbers: "mostly", pay: "maybe", change: "Bigger text" });
      assert.equal((await call("/account", { method: "DELETE", token: u.token })).status, 200);
      assert.equal(await count(u.id), 0, "feedback is deleted with the account");
    } finally { await c.end(); }
  }
});

test("reporting a Coach answer: a long answer and a reason are kept, anything else is refused", async () => {
  const u = await user(), text = "Aim for about 30 g of protein at breakfast. ".repeat(20);
  const send = (body) => call("/feedback", { token: u.token, body: { kind: "answer", screen: "coach", build: "1", ...body } });
  const ok = await send({ text, reason: "unsafe" });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  for (const [why, b] of Object.entries({ "no reason": { text }, "unknown reason": { text, reason: "boring" }, "no answer": { text: " ", reason: "wrong" },
    "too long": { text: "x".repeat(2001), reason: "wrong" }, "a picture": { text, reason: "wrong", image: "/9j/4AAQ" } }))
    assert.equal((await send(b)).status, 400, why);
  assert.equal((await call("/feedback", { token: u.token, body: { text } })).status, 400, "ordinary feedback stays at 500 characters");
});

test("public pages load: privacy, terms, support, delete account", async () => {
  for (const p of ["/privacy", "/terms", "/support", "/delete-account"]) {
    const r = await fetch(BASE.replace(/\/api$/, "") + p);
    assert.equal(r.status, 200, `${p} gave ${r.status}`);
  }
});
