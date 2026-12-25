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

test("trials that became paid, cancellations, refunds, payers who still log, and AI cost per payer", async () => {
  const KEYS = ["payers_logging_7d", "paid_ever_total", "payers_canceled_total", "payers_refunded_total", "store_trials_total", "trials_paid_total", "trials_over_total", "trials_canceled_total"];
  const before = await board();
  const meal = (u, daysAgo) => sql("insert into meals (user_id, day, name, created_at) values ($1, current_date, 'Eggs', now() - make_interval(days => $2))", [u.id, daysAgo]);
  const later = (u) => sql("update users set subscription_checked_at = now() - interval '2 days' where id = $1", [u.id]); // nobody opened the app since
  const [logs, quiet, converts, quits, refunds] = [await pro({}), await pro({}), await pro({ period_type: "trial" }), await pro({ period_type: "trial" }), await pro({})];
  await pro({ is_sandbox: true }); await pro({ store: "promotional" }); await pro({}, "erlanandco.com"); // count nowhere
  await meal(logs, 1); await meal(logs, 2); await meal(quiet, 9); await meal(converts, 1);
  assert.deepEqual(diff(before, await board(), KEYS), { payers_logging_7d: 1, paid_ever_total: 3, payers_canceled_total: 0, payers_refunded_total: 0,
    store_trials_total: 2, trials_paid_total: 0, trials_over_total: 0, trials_canceled_total: 0 });

  const day = (n) => new Date(Date.now() + n * 864e5).toISOString();
  await rc("subscribe", { id: converts.id, period_type: "normal" });
  await rc("subscribe", { id: quits.id, period_type: "trial", expired: true, unsubscribe_detected_at: day(-2) });
  await rc("subscribe", { id: refunds.id, expired: true, unsubscribe_detected_at: day(-1) }); // ends first, refunded later
  for (const u of [converts, quits, refunds]) await later(u);
  await board();
  await rc("subscribe", { id: refunds.id, expired: true, unsubscribe_detected_at: day(-1), refunded_at: day(0) });
  await later(refunds); // already off: only the once-a-day check of ended plans can see this
  const after = await board();
  assert.deepEqual(diff(before, after, KEYS), { payers_logging_7d: 2, paid_ever_total: 4, payers_canceled_total: 1, payers_refunded_total: 1,
    store_trials_total: 2, trials_paid_total: 1, trials_over_total: 1, trials_canceled_total: 1 });
  assert.equal(after.trial_to_paid_pct, Math.round((1000 * after.trials_paid_total) / (after.trials_paid_total + after.trials_over_total)) / 10);

  // AI cost: only payers, only since they paid, scaled to a month. Everyone else is moved out of the way to make it exact.
  await sql("update users set subscription_kind = 'test' where subscription_kind = 'paid' and id <> all($1)", [[logs.id, quiet.id]]);
  await sql("update users set subscription_checked_at = now(), sub_paid_at = now() - interval '15 days' where id = any($1)", [[logs.id, quiet.id]]);
  const call = (u, daysAgo, usd) => sql("insert into ai_calls (user_id, kind, model, cost_usd, created_at) values ($1, 'text', 'x', $2, now() - make_interval(days => $3))", [u.id, usd, daysAgo]);
  await call(logs, 3, 2); await call(logs, 20, 50); await call(quits, 3, 50); // before paying, and not a payer
  assert.equal((await board()).ai_usd_per_payer_month, 2); // $2 over two half months
});

test("buying again while the scheduled check is asking about the ended plan keeps Pro on", async () => {
  const u = await pro({ expired: true });
  const status = async () => (await sql("select subscription_status as s, subscription_kind as k from users where id = $1", [u.id]))[0];
  assert.equal((await status()).s, "none");
  await sql("update users set subscription_checked_at = now() - interval '2 days' where id = $1", [u.id]);
  await rc("hold", { id: u.id });
  const run = board();
  for (let i = 0; !(await (await rc("asked", { id: u.id })).json()).asked; i++) { assert.ok(i < 80, "the check never asked"); await new Promise((r) => setTimeout(r, 25)); }
  await rc("subscribe", { id: u.id });
  await get("/me?refresh=1", u.token); // the purchase is saved first
  assert.equal((await status()).s, "active");
  await rc("release", { id: u.id }); // now the older "plan is over" answer arrives
  await run;
  assert.deepEqual(await status(), { s: "active", k: "paid" });
});

test("coming back within 72 hours and on day 7: opening the app and Apple Health entries aren't logging", async () => {
  const mine = async (days) => { const u = await user(); await sql("update users set created_at = now() - make_interval(days => $2) where id = $1", [u.id, days]); return u; };
  const log = (u, hours, source) => sql("insert into logs (user_id, day, kind, source, created_at) select id, current_date, 'water', $3, created_at + make_interval(hours => $2) from users where id = $1", [u.id, hours, source]);
  const KEYS = ["return_72h_people", "d7_logged_people"];
  const count = (b, k, base) => Math.round((b[k] ?? 0) * b[base] / 100);
  const before = await board();
  const [logged, opened, health, firstDay, recent] = [await mine(10), await mine(10), await mine(10), await mine(10), await mine(2)];
  await log(logged, 30, "manual"); await log(logged, 7 * 24, "manual");
  await sql("insert into events (anon_id, user_id, name, created_at) select 'sb', id, 'app_open', created_at + interval '30 hours' from users where id = $1", [opened.id]);
  await log(health, 30, "health"); await log(health, 7 * 24, "health");
  await log(firstDay, 2, "manual"); await log(recent, 30, "manual");
  const after = await board();
  assert.deepEqual(diff(before, after, KEYS), { return_72h_people: 4, d7_logged_people: 4 });
  const d = (k, base) => count(after, k, base) - count(before, k, base);
  assert.deepEqual([d("return_72h_pct", "return_72h_people"), d("return_72h_logged_pct", "return_72h_people"), d("d7_logged_pct", "d7_logged_people")], [2, 1, 1]);
});

test("day 1 and day 7: an Apple Health entry alone doesn't count as coming back, a glass of water does", async () => {
  const K = ["d1_people", "d7_people"];
  const count = async () => { const b = await board(), m = await metrics(); return { ...diff(Object.fromEntries(K.map((k) => [k, 0])), b, K),
    d1: Math.round(b.d1_pct * b.d1_people / 100) || 0, d7: Math.round(b.d7_pct * b.d7_people / 100) || 0, retention: JSON.stringify(m.retention) }; };
  const before = await count();
  const [health, water] = [await user(), await user()];
  await sql("update users set created_at = now() - interval '9 days' where id = any($1)", [[health.id, water.id]]);
  await sql("delete from events where user_id = any($1)", [[health.id, water.id]]);
  for (const [u, source] of [[health, "health"], [water, "manual"]]) for (const day of [1, 7])
    await sql("insert into logs (user_id, day, kind, amount, source, created_at) select id, current_date, 'water', 8, $2, created_at + make_interval(days => $3) from users where id = $1", [u.id, source, day]);
  const after = await count();
  assert.deepEqual({ d1_people: after.d1_people - before.d1_people, d7_people: after.d7_people - before.d7_people, d1: after.d1 - before.d1, d7: after.d7 - before.d7 }, { d1_people: 2, d7_people: 2, d1: 1, d7: 1 });
  assert.notEqual(after.retention, before.retention);
});
