// Settings that follow the person to a new phone (next big update). Local server and database only.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB) || !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("Settings test only runs locally.");
async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const email = `settings-${Date.now().toString(36)}@example.com`, password = "correct horse 42";
const put = (token, rev, set) => call("/settings", { method: "PUT", token, body: { rev, set } });
const yogurt = { name: "Greek yogurt", protein_g: 17, fiber_g: 0, calories: 100, n: 3, last: 1000, first: 900, fav: true };

test("a new phone gets the schedule, units, reminders and usuals back", async () => {
  const old = (await call("/auth/signup", { body: { email, password, name: "Settings" } })).data;
  assert.deepEqual((await call("/settings", { token: old.token })).data, { rev: 0, settings: {} });
  const set = { schedule: { weekdays: [1, 4] }, measure: { w: "kg", v: "ml" }, reminders: { dose: true, protein: false }, reminderTimes: { dose: "08:30" }, keepRange: { low: 150, high: 156 }, book: { "greek yogurt": yogurt } };
  const saved = await put(old.token, 0, set);
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.deepEqual(saved.data, { rev: 1, settings: set });
  const fresh = (await call("/auth/login", { body: { email, password } })).data;
  assert.deepEqual((await call("/settings", { token: fresh.token })).data, { rev: 1, settings: set });

  // Only the keys that were sent change; null clears one.
  const next = await put(fresh.token, 1, { glass: 16, keepRange: null });
  const { keepRange, ...rest } = set;
  assert.deepEqual(next.data, { rev: 2, settings: { ...rest, glass: 16 } });

  // The old phone still thinks it has rev 1: nothing is lost, it gets the current ones to merge.
  for (const rev of [0, 1]) {
    const late = await put(old.token, rev, { measure: { w: "lb" } });
    assert.equal(late.status, 409);
    assert.equal(late.data.code, "settings_changed");
    assert.equal(late.data.rev, 2);
    assert.deepEqual(late.data.settings, next.data.settings);
  }
});

test("the day count and milestones come back on a new phone", async () => {
  const { token } = (await call("/auth/login", { body: { email, password } })).data;
  const first = async () => (await call("/me", { token })).data.firstDay;
  assert.equal(await first(), null, "nothing logged yet");
  const log = async (kind, day, amount, label = "") => assert.equal((await call("/logs", { token, body: { kind, day, amount, label } })).status, 200, `${kind} ${day}`);
  await log("symptom", "2026-01-02", 1, "nausea"); await log("waist", "2026-01-03", 38);
  assert.equal(await first(), null, "a side effect or waist alone is no first day");
  await log("water", "2026-08-05", 8); assert.equal(await first(), "2026-08-05");
  await log("strength", "2026-07-04", 30); assert.equal(await first(), "2026-07-04");
  await log("weight", "2026-06-03", 200); assert.equal(await first(), "2026-06-03");
  await log("shot", "2026-05-02", 0); assert.equal(await first(), "2026-05-02", "far beyond the last 56 days");
  const meal = (name, day, protein_g) => call("/meals", { token, body: { day, quick: { name, protein_g, fiber_g: 0, calories: 50 } } });
  assert.equal((await meal("Black coffee", "2026-02-01", 0)).status, 200);
  assert.equal(await first(), "2026-05-02", "a meal with no protein is no first day");
  assert.equal((await meal("Eggs", "2026-03-01", 12)).status, 200);
  assert.equal(await first(), "2026-03-01");

  const { rev } = (await call("/settings", { token })).data;
  const goalDays = Array.from({ length: 1000 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10));
  const earned = { "first-meal": "2026-03-01" };
  assert.equal((await put(token, rev, { earned, goalDays })).status, 200, "the longest list fits");
  const back = (await call("/settings", { token: (await call("/auth/login", { body: { email, password } })).data.token })).data.settings;
  assert.deepEqual([back.earned, back.goalDays], [earned, goalDays]);
  assert.ok(back.schedule, "the other settings stay");
});

test("the answer to the usage question is kept with the account, and only yes or no is taken", async () => {
  const { token } = (await call("/auth/login", { body: { email, password } })).data;
  const read = async () => (await call("/settings", { token })).data;
  for (const usageShare of [true, false]) { assert.equal((await put(token, (await read()).rev, { usageShare })).status, 200); assert.equal((await read()).settings.usageShare, usageShare); }
  assert.equal((await put(token, (await read()).rev, { usageShare: "yes" })).status, 400);
});

test("two phones saving at the same moment: exactly one wins, the other is told", async () => {
  const { token } = (await call("/auth/login", { body: { email, password } })).data;
  const { rev } = (await call("/settings", { token })).data;
  const all = await Promise.all([8, 12, 16, 20].map((glass) => put(token, rev, { glass })));
  assert.deepEqual(all.map((r) => r.status).sort(), [200, 409, 409, 409]);
  assert.equal((await call("/settings", { token })).data.rev, rev + 1);
});

test("signed-out people get nothing, wrong values are refused, and deleting the account deletes them", async () => {
  assert.equal((await call("/settings")).status, 401);
  assert.equal((await put(undefined, 0, { glass: 8 })).status, 401);
  const { token, userId } = (await call("/auth/login", { body: { email, password } })).data;
  assert.equal((await put(token, 3, { schedule: { every: 90 } })).status, 400);
  assert.equal((await call("/account", { method: "DELETE", token })).status, 200);
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  try { assert.equal((await c.query("select count(*)::int as n from user_settings s left join users u on u.id = s.user_id where u.id is null or s.user_id::text = $1", [String(userId)])).rows[0].n, 0); } finally { await c.end(); }
});
