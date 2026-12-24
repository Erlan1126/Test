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
