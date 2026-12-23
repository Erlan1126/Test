// What the Monday note sends to the AI: never weight, never anything from Apple Health. Local only, stand-in AI.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
const call = async (path, { body, token } = {}) => (await fetch(BASE + path, { method: body ? "POST" : "GET",
  headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) })).json();
const sent = async () => (await fetch("http://127.0.0.1:4010/__ai/requests")).json();

test("the Monday note leaves out weight and Apple Health entries", async () => {
  const u = await call("/auth/signup", { body: { email: `monday-${Date.now().toString(36)}@example.com`, password: "correct horse 42", name: "Mo" } });
  await call("/consent", { token: u.token, body: { ai: true, version: 2 } });
  const x = new Date(); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7) - 2);
  const day = x.toISOString().slice(0, 10);
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query("insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source) values ($1,$2,'Stew',31,6,400,'','quick')", [u.userId, day]);
  await c.query(`insert into logs (user_id, day, kind, label, amount, source) values ($1,$2,'weight','',187.3,'manual'), ($1,$2,'strength','Apple Health',41,'manual'),
    ($1,$2,'strength','',43,'health'), ($1,$2,'strength','',20,'manual'), ($1,$2,'water','',24,'manual')`, [u.userId, day]);
  await c.end();
  const n0 = (await sent()).length;
  await call("/cron/insights", { token: "qa-cron-secret-not-a-real-one" });
  const note = (await sent()).slice(n0).map((r) => JSON.stringify(r.body.messages)).find((m) => m.includes("strength_marked"));
  assert.ok(note, "a note was written");
  assert.doesNotMatch(note, /187|weight|Apple Health|strength_done/);
  assert.match(note, /strength_marked\\*":\s*1\b/);
  assert.match(note, /water_oz/);
});
