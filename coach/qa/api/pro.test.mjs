// Goodserving 6.9 Free vs Pro (spec 18, his approval Dec 13). The gate's server runs with PRO_PLAN=1, the shipping setting.
// Free keeps tracking, export, safety and foods to avoid; Pro adds the full Monday note, saved likes and notes.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
let n = 0;
async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
async function user() {
  const s = await call("/auth/signup", { body: { email: `pro-${Date.now().toString(36)}-${n++}@example.com`, password: "correct horse 42", name: "Pia" } });
  assert.equal(s.status, 200, JSON.stringify(s.data));
  return { token: s.data.token, id: s.data.userId };
}
const subscribe = async (u) => { await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: u.id }) }); await call("/me?refresh=1", { token: u.token }); };
const unsubscribe = async (u) => { await fetch(`${STUB}/__rc/unsubscribe`, { method: "POST", body: JSON.stringify({ id: u.id }) }); await call("/me?refresh=1", { token: u.token }); };
async function seedNote(u) {
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query(`insert into insights (user_id, week_start, body) values ($1, '2026-12-07', $2) on conflict do nothing`,
    [u.id, JSON.stringify({ headline: "Protein held steady on 5 of 7 days", win: "You logged every day.", watch: "Water dipped after your shot.", focus: "Keep water close on shot day." })]);
  await c.end();
}

test("Monday note: free gets the headline only (locked); Pro gets all of it, and this week's note unlocks at once", async () => {
  const u = await user(); await seedNote(u);
  const free = (await call("/insights/latest", { token: u.token })).data.insight;
  assert.equal(free.locked, true);
  assert.match(free.headline, /5 of 7/);
  for (const k of ["win", "watch", "focus"]) assert.equal(free[k], undefined, `free note leaks ${k}`);
  assert.doesNotMatch(JSON.stringify(free), /logged every day|Water dipped|Keep water/);
  await subscribe(u);
  const pro = (await call("/insights/latest", { token: u.token })).data.insight;
  assert.equal(pro.locked, false);
  assert.match(pro.win, /logged every day/); assert.match(pro.watch, /Water/); assert.match(pro.focus, /water/);
  await unsubscribe(u);
  assert.equal((await call("/insights/latest", { token: u.token })).data.insight.locked, true, "lapsed Pro goes back to the headline");
});

test("coach memory: free can save foods to avoid, read and remove anything, but not add likes or a note (403 pro)", async () => {
  const u = await user();
  const avoid = await call("/prefs", { method: "PUT", token: u.token, body: { likes: [], avoid: ["Spicy food"], notes: "" } });
  assert.equal(avoid.status, 200, "foods to avoid are always saved (safety)");
  const likes = await call("/prefs", { method: "PUT", token: u.token, body: { likes: ["Eggs"], avoid: ["Spicy food"], notes: "" } });
  assert.equal(likes.status, 403); assert.equal(likes.data.code, "pro");
  assert.match(likes.data.error, /foods to avoid are always saved/i);
  const note = await call("/prefs", { method: "PUT", token: u.token, body: { likes: [], avoid: ["Spicy food"], notes: "Night shifts" } });
  assert.equal(note.status, 403);
  await subscribe(u);
  assert.equal((await call("/prefs", { method: "PUT", token: u.token, body: { likes: ["Eggs", "Salmon"], avoid: ["Spicy food"], notes: "Night shifts" } })).status, 200);
  await unsubscribe(u);
  const read = await call("/prefs", { token: u.token });
  assert.equal(read.status, 200); assert.deepEqual(read.data.likes, ["Eggs", "Salmon"], "a lapsed person can still read what they saved");
  const remove = await call("/prefs", { method: "PUT", token: u.token, body: { likes: ["Salmon"], avoid: [], notes: "" } });
  assert.equal(remove.status, 200, "removing is always allowed");
  const readd = await call("/prefs", { method: "PUT", token: u.token, body: { likes: ["Salmon", "Eggs"], avoid: [], notes: "" } });
  assert.equal(readd.status, 403, "adding back a removed like needs Pro");
});

test("free safety stays free: urgent and crisis words still get fixed answers for free people at their chat limit", async () => {
  const u = await user();
  await call("/consent", { body: { ai: true }, token: u.token });
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  for (let i = 0; i < 3; i++) await call("/coach", { body: { day, message: `question ${i}`, history: [] }, token: u.token });
  const r = await call("/coach", { body: { day, message: "I can't breathe", history: [] }, token: u.token });
  assert.equal(r.status, 200); assert.match(String(r.data.safety || ""), /urgent|crisis/);
});
