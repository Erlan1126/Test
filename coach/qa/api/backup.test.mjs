// Backup and restore: the nightly backup is the real safety net (Neon's free plan only rewinds 6 hours),
// so the gate proves a backup made from the QA database restores completely into an empty database.
// Uses the server's own lib/backup.ts (run with --experimental-strip-types). Local databases only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { dump, seal, open, restore, without, TABLES } from "../../server/lib/backup.ts";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB) || !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("Backup test only runs locally.");
const RESTORE_DB = DB.replace(/\/[^/?]+(\?|$)/, "/sately_restore_qa$1");

async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const connect = async (url) => { const c = new pg.Client({ connectionString: url }); await c.connect(); return c; };

test("a backup of every table restores completely into an empty database, coach memory and notes included", async () => {
  // Make sure the tables that are easy to get wrong have rows: coach memory (text[] columns) and a coach note (jsonb).
  const email = `backup-${Date.now().toString(36)}@example.com`;
  const s = await call("/auth/signup", { body: { email, password: "correct horse 42", name: "Backup" } });
  assert.equal(s.status, 200, JSON.stringify(s.data));
  // 6.9: saving likes and notes is Pro (PRO_PLAN=1), so make this person a subscriber first.
  await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: s.data.userId }) });
  await call("/me?refresh=1", { token: s.data.token });
  const p = await call("/prefs", { method: "PUT", token: s.data.token, body: { likes: ["Eggs", "Greek yogurt, plain"], avoid: ["Spicy food"], notes: "Night shifts; \"small\" meals" } });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  const src = await connect(DB);
  await src.query(`insert into insights (user_id, week_start, body) values ($1, '2026-12-07', $2) on conflict do nothing`,
    [s.data.userId, JSON.stringify({ lines: ["Protein on 5 of 7 days"], n: 1 })]);
  const st = await call("/settings", { method: "PUT", token: s.data.token, body: { rev: 0, set: { schedule: { weekdays: [1, 4] }, reminderTimes: { dose: "08:30" } } } });
  assert.equal(st.status, 200, JSON.stringify(st.data));
  const q = async (t, v = []) => (await src.query(t, v)).rows;

  const key = randomBytes(32);
  const backup = open(seal(await dump(q), key), key);
  await src.end();
  for (const t of ["users", "coach_prefs", "insights", "user_settings"]) assert.ok(backup.counts[t] > 0, `${t} is in the backup`);

  const admin = await connect(DB);
  await admin.query("drop database if exists sately_restore_qa");
  await admin.query("create database sately_restore_qa");
  await admin.end();
  const dst = await connect(RESTORE_DB);
  try {
    const dq = async (t, v = []) => (await dst.query(t, v)).rows;
    const schema = readFileSync(new URL("../../server/db/schema.sql", import.meta.url), "utf8")
      .split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.trim()).filter(Boolean);
    for (const x of schema) await dq(x);
    await restore(backup, dq);
    for (const t of TABLES) assert.equal((await dq(`select count(*)::int n from ${t}`))[0].n, backup.counts[t], `${t}: every row came back`);
    const [cp] = await dq("select likes, avoid, notes from coach_prefs where user_id = $1", [s.data.userId]);
    assert.deepEqual(cp, { likes: ["Eggs", "Greek yogurt, plain"], avoid: ["Spicy food"], notes: "Night shifts; \"small\" meals" }, "coach memory restored exactly (arrays stay arrays)");
    const [ins] = await dq("select body from insights where user_id = $1", [s.data.userId]);
    assert.deepEqual(ins.body, { lines: ["Protein on 5 of 7 days"], n: 1 }, "coach note body restored as JSON, not as a string");
    const [us] = await dq("select rev, data from user_settings where user_id = $1", [s.data.userId]);
    assert.deepEqual(us, { rev: 1, data: { schedule: { weekdays: [1, 4] }, reminderTimes: { dose: "08:30" } } }, "settings restored exactly");
    // New rows after a restore must not collide with restored ids.
    await dq(`insert into insights (user_id, week_start, body) values ($1, '2026-12-14', '{}')`, [s.data.userId]);
    await dq(`insert into events (anon_id, user_id, name) values ('qa', $1, 'qa_after_restore')`, [s.data.userId]);
  } finally {
    await dst.end();
    const a2 = await connect(DB); await a2.query("drop database if exists sately_restore_qa"); await a2.end();
  }
});

test("people signing up, logging and leaving while the backup runs never leave a row without its person", async () => {
  const src = await connect(DB), run = Date.now().toString(36), left = [], joined = [];
  const add = async (i) => {
    const [u] = (await src.query("insert into users (email, password_hash) values ($1, 'x') returning id", [`mid-${run}-${i}@example.com`])).rows;
    await src.query("insert into meals (user_id, day, name) values ($1, current_date, 'Eggs')", [u.id]);
    await src.query("insert into logs (user_id, day, kind, amount) values ($1, current_date, 'water', 8)", [u.id]);
    await src.query("insert into ai_calls (user_id, kind, model, cost_usd) values ($1, 'mid', 'test', 0.01)", [u.id]);
    return u.id;
  };
  try {
    for (let i = 0; i < 20; i++) left.push(await add(i));
    const leaving = [...left];
    let n = 20;
    const b = await dump(async (t, v = []) => {
      const rows = (await src.query(t, v)).rows;
      joined.push(await add(n++)); // someone joins, and someone else leaves, after every single read
      if (leaving.length) await src.query("delete from users where id = $1", [leaving.shift()]);
      return rows;
    });
    const ids = new Set(b.tables.users.map((u) => u.id));
    for (const t of TABLES) {
      assert.equal(b.counts[t], b.tables[t].length, t);
      if (t !== "users" && t !== "waitlist") assert.deepEqual(b.tables[t].filter((r) => r.user_id && !ids.has(r.user_id)), [], `${t}: every row has its person`);
    }
    assert.ok(b.tables.meals.some((m) => joined.includes(m.user_id)), "a meal of someone who joined during the backup is in it");
  } finally {
    await src.query("delete from ai_calls where kind = 'mid'"); await src.query("delete from users where email like $1", [`mid-${run}-%`]); await src.end();
  }
});

test("a table is read in pages, and no page repeats or skips a row", async () => {
  const all = Array.from({ length: 12001 }, (_, i) => ({ id: i + 1, email: `w${i}@example.com` }));
  const asked = [];
  const b = await dump(async (t, v = []) => {
    if (!/from waitlist/.test(t)) return [];
    const limit = +/limit (\d+)/.exec(t)[1]; asked.push(limit);
    return all.filter((r) => !v.length || r.id > v[0]).slice(0, limit);
  });
  assert.equal(asked.length, 3); assert.ok(Math.max(...asked) <= 5000);
  assert.deepEqual(b.tables.waitlist.map((r) => r.id), all.map((r) => r.id));
});

test("someone who deleted their account after the backup stays deleted when it is restored", () => {
  const T = Object.fromEntries(TABLES.map((t) => [t, []]));
  const old = { version: 1, made_at: "2026-12-01T08:00:00.000Z", counts: {}, tables: { ...T, users: [{ id: "a" }, { id: "b" }], meals: [{ id: 1, user_id: "a" }, { id: 2, user_id: "b" }],
    ai_calls: [{ id: 1, user_id: "a", cost_usd: "0.5" }], events: [{ id: 1, user_id: null }, { id: 2, user_id: "a" }], waitlist: [{ id: 1, email: "x@example.com" }, { id: 2, email: "y@example.com" }] } };
  const b = without(old, ["A ", "", "X@example.com"]);
  assert.deepEqual(b.tables.users, [{ id: "b" }]); assert.deepEqual(b.tables.meals, [{ id: 2, user_id: "b" }]);
  assert.deepEqual(b.tables.events, [{ id: 1, user_id: null }]); assert.deepEqual(b.tables.waitlist, [{ id: 2, email: "y@example.com" }]);
  assert.deepEqual(b.tables.ai_calls, [{ id: 1, user_id: null, cost_usd: "0.5" }], "the cost stays in our totals, without the person");
  assert.equal(b.counts.users, 1);
  delete old.tables.waitlist; // a backup from before the waitlist was in it still opens
  assert.deepEqual(without(old).tables.waitlist, []);
});
