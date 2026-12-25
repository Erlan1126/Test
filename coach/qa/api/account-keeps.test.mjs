// QA: what an email or password change must NOT touch, and what the nightly job tidies up afterwards. Local only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { DATABASE_URL } from "../harness/server.mjs";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`, STUB = "http://127.0.0.1:4010", ADMIN = "qa-admin-token-not-a-real-one";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DATABASE_URL)) throw new Error("Local only.");
const PW = "correct horse 42", NEW = "another horse 43", run = Date.now().toString(36);
const db = async (sql, args) => { const c = new pg.Client({ connectionString: DATABASE_URL }); await c.connect(); try { return (await c.query(sql, args)).rows; } finally { await c.end(); } };
let n = 0;
async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", "x-forwarded-for": `10.88.${n % 250}.${(n++ * 7) % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const ok = (r) => { assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const code = async (to) => (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((m) => (m.to || []).includes(to)).map((m) => /^(\d{6}) is your/.exec(m.subject)?.[1]).filter(Boolean).at(-1);
const changeEmail = async (token, to, password = PW) => { ok(await call("/account/email", { token, body: { email: to, password } })); ok(await call("/account/email/confirm", { token, body: { code: await code(to) } })); };
const today = new Date().toISOString().slice(0, 10);

test("meals, logs, goals, Pro, reminders, coach notes and the AI answer are the same after an email and a password change", async () => {
  const from = `keep-${run}@example.com`, to = `kept-${run}@example.com`, u = ok(await call("/auth/signup", { body: { email: from, password: PW, name: "Rae", plan: 2 } })), t = u.token;
  await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: u.userId }) }); await call("/me?refresh=1", { token: t });
  ok(await call("/me", { method: "PUT", token: t, body: { name: "Rae", medication: "Zepbound", proteinGoal: 123, fiberGoal: 27, waterGoal: 70 } }));
  ok(await call("/meals", { token: t, body: { day: today, quick: { name: "Lentil soup", protein_g: 31, fiber_g: 9, calories: 400 }, source: "entered" } }));
  await db("insert into logs (user_id, day, kind, label, amount, source) values ($1,$2,'weight','',187.3,'manual'), ($1,$2,'dose','Left belly',5,'manual')", [u.userId, today]);
  ok(await call("/prefs", { method: "PUT", token: t, body: { likes: ["Eggs"], avoid: ["Peanuts"], notes: "Night shifts" } }));
  ok(await call("/settings", { method: "PUT", token: t, body: { rev: 0, set: { schedule: { weekdays: [1, 4] }, reminderTimes: { dose: "08:30" } } } }));
  ok(await call("/consent", { token: t, body: { ai: true, version: 2 } }));
  const all = async () => { const { email, ...me } = ok(await call("/me", { token: t })); return { me, day: ok(await call(`/day?day=${today}`, { token: t })), prefs: ok(await call("/prefs", { token: t })), settings: ok(await call("/settings", { token: t })), summary: ok(await call(`/summary?from=${today}&to=${today}`, { token: t })) }; };
  const was = await all();
  assert.equal(was.me.access.subscribed, true); assert.equal(was.day.meals.length, 1); assert.equal(was.settings.settings.reminderTimes.dose, "08:30");
  await changeEmail(t, to); assert.deepEqual(await all(), was, "after the email change");
  ok(await call("/account/password", { token: t, body: { current: PW, password: NEW } })); assert.deepEqual(await all(), was, "after the password change");
  // A new phone, logged in with the new address, is the same person.
  assert.equal(ok(await call("/auth/login", { body: { email: to, password: NEW } })).userId, u.userId);
});

test("the Monday note is still written, from the same meals, after an email change", async () => {
  const u = ok(await call("/auth/signup", { body: { email: `note-${run}@example.com`, password: PW, name: "Mo" } }));
  ok(await call("/consent", { token: u.token, body: { ai: true, version: 2 } }));
  const x = new Date(); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7) - 2);
  await db("insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source) values ($1,$2,'Stew',31,6,400,'','quick')", [u.userId, x.toISOString().slice(0, 10)]);
  await changeEmail(u.token, `noted-${run}@example.com`);
  await call("/cron/insights", { token: "qa-cron-secret-not-a-real-one" });
  assert.equal((await db("select 1 from insights where user_id = $1", [u.userId])).length, 1, "one note");
});

test("the nightly job forgets a scrambled old address after 30 days, not before, and a code that ran out", async () => {
  const a = ok(await call("/auth/signup", { body: { email: `old-${run}@example.com`, password: PW, name: "Al" } })), b = ok(await call("/auth/signup", { body: { email: `new-${run}@example.com`, password: PW, name: "Bo" } }));
  await changeEmail(a.token, `old2-${run}@example.com`); await changeEmail(b.token, `new2-${run}@example.com`);
  ok(await call("/account/email", { token: a.token, body: { email: `old3-${run}@example.com`, password: PW } })); ok(await call("/account/email", { token: b.token, body: { email: `new3-${run}@example.com`, password: PW } }));
  await db("update old_emails set changed_at = now() - interval '31 days' where user_id = $1", [a.userId]); await db("update old_emails set changed_at = now() - interval '29 days' where user_id = $1", [b.userId]);
  await db("update email_changes set expires_at = now() - interval '1 minute' where user_id = $1", [a.userId]);
  // The job itself needs the private file store, which the test server doesn't have: run its own two lines, read from its file.
  const lines = [...readFileSync(new URL("../../server/app/api/cron/backup/route.ts", import.meta.url), "utf8").matchAll(/await q\("(delete from (?:old_emails|email_changes)[^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(lines.length, 2, "both lines are in the nightly job"); for (const l of lines) await db(l);
  const left = async (table) => (await db(`select user_id::text id from ${table} where user_id = any($1)`, [[a.userId, b.userId]])).map((r) => r.id);
  assert.deepEqual(await left("old_emails"), [String(b.userId)]); assert.deepEqual(await left("email_changes"), [String(b.userId)]);
});

test("the review account: a name the reviewer changed is back after the nightly refresh", async () => {
  const password = `qa-${randomUUID()}`, made = ok(await call("/admin/review-account", { token: ADMIN, body: { password } })), t = ok(await call("/auth/login", { body: { email: made.email, password } })).token;
  const name = ok(await call("/me", { token: t })).name; ok(await call("/me", { method: "PUT", token: t, body: { name: "Tester", medication: "Zepbound", proteinGoal: 110, fiberGoal: 25, waterGoal: 64 } }));
  assert.equal(ok(await call("/me", { token: t })).name, "Tester"); ok(await call("/admin/review-account", { token: ADMIN, body: {} }));
  assert.equal(ok(await call("/me", { token: t })).name, name);
});
