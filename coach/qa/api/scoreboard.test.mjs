// The team's numbers: a trial, test or gifted Pro never counts as paying, and "first meal within 24 hours" comes
// from saved meals. Counts are compared before and after, because other tests share this database.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
let n = 0;
const get = async (path, token) => { const r = await fetch(BASE + path, { headers: { authorization: `Bearer ${token}` } }); assert.equal(r.status, 200, path); return r.json(); };
const board = () => get("/cron/scoreboard", "qa-cron-secret-not-a-real-one");
const metrics = () => get("/admin/metrics?days=30", "qa-admin-token-not-a-real-one");
const rc = (path, body) => fetch(`${STUB}/__rc/${path}`, { method: "POST", body: JSON.stringify(body) });
async function user(domain = "example.com") {
  const r = await fetch(BASE + "/auth/signup", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: `sb-${Date.now().toString(36)}-${n++}@${domain}`, password: "correct horse 42", name: "Sol" }) });
  const d = await r.json(); assert.equal(r.status, 200, JSON.stringify(d));
  return { token: d.token, id: d.userId };
}
async function pro(sub, domain) {
  const u = await user(domain);
  await rc("subscribe", { id: u.id, ...sub });
  await get("/me?refresh=1", u.token); // what the app does right after a purchase
  return u;
}
async function sql(text, params) { const c = new pg.Client({ connectionString: DB }); await c.connect(); try { return (await c.query(text, params)).rows; } finally { await c.end(); } }
const diff = (a, b, keys) => Object.fromEntries(keys.map((k) => [k, b[k] - a[k]]));

test("paying, on trial, and test or gifted are counted apart; a trial that converts moves over by itself", async () => {
  const KEYS = ["paying_total", "trialing_total", "test_or_gift_total", "pro_unknown_total"];
  const before = await board(), mBefore = (await metrics()).accounts;
  await pro({});
  const trial = await pro({ period_type: "trial" });
  await pro({ is_sandbox: true });
  await pro({ store: "promotional" });
  const odd = await pro({ period_type: "something_new" });
  await pro({}, "erlanandco.com"); // our own test account: in none of the numbers
  assert.deepEqual(diff(before, await board(), KEYS), { paying_total: 1, trialing_total: 1, test_or_gift_total: 2, pro_unknown_total: 1 });
  assert.deepEqual(diff(mBefore, (await metrics()).accounts, ["paying", "trialing", "test_or_gift", "unknown"]), { paying: 1, trialing: 1, test_or_gift: 2, unknown: 1 });

  // Access is the same whatever the kind.
  const status = await sql("select subscription_status as s from users where id = any($1)", [[trial.id, odd.id]]);
  assert.deepEqual(status.map((r) => r.s), ["active", "active"]);

  // Days later neither has opened the app: one trial became a paid plan, the other plan ended.
  await rc("subscribe", { id: trial.id, period_type: "normal" });
  await rc("unsubscribe", { id: odd.id });
  await sql("update users set subscription_checked_at = now() - interval '2 days', subscription_expires_at = now() - interval '1 day' where id = any($1)", [[trial.id, odd.id]]);
  assert.deepEqual(diff(before, await board(), KEYS), { paying_total: 2, trialing_total: 0, test_or_gift_total: 2, pro_unknown_total: 0 });
});

test("first meal within 24 hours counts people from saved meals, once each, without test accounts", async () => {
  const pick = (b) => diff(before, b, ["first_meal_24h_people", "first_meal_24h"]);
  const before = await board();
  const meal = (u, hoursAfterSignup) => sql(
    "insert into meals (user_id, day, name, created_at) select id, current_date, 'Eggs', created_at + make_interval(hours => $2) from users where id = $1", [u.id, hoursAfterSignup]);
  const signedUp = (u, hoursAgo) => sql("update users set created_at = now() - make_interval(hours => $2) where id = $1", [u.id, hoursAgo]);
  const [soon, late, none, today, ours] = [await user(), await user(), await user(), await user(), await user("erlanandco.com")];
  for (const u of [soon, late, none, ours]) await signedUp(u, 72);
  await signedUp(today, 2);
  await meal(soon, 1); await meal(soon, 3); // two meals, one person
  await meal(late, 30);
  await meal(today, 1); // still inside the first 24 hours: not counted yet
  await meal(ours, 1);
  const after = await board();
  assert.deepEqual(pick(after), { first_meal_24h_people: 3, first_meal_24h: 1 });
  assert.equal(after.first_meal_24h_pct, Math.round((1000 * after.first_meal_24h) / after.first_meal_24h_people) / 10);
  const m = (await metrics()).first_meal_24h;
  assert.deepEqual([m.people, m.logged], [after.first_meal_24h_people, after.first_meal_24h]);
});
