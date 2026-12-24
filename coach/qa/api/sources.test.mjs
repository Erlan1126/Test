// App Review Dec 23 (5.1.1(i), 5.1.2(i), 1.4.1): sources under health advice, and nothing to the AI without a yes.
// Local server, local database and the stand-in AI only.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { SOURCES } from "../../server/lib/sources.ts";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE) || !/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
const d = new Date(); const DAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let n = 0;
async function call(path, { method, body, token } = {}) {
  const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
async function user(consent = { ai: true, version: 2 }) {
  const s = await call("/auth/signup", { body: { email: `src-${Date.now().toString(36)}-${n++}@example.com`, password: "correct horse 42", name: "Sol Vega" } });
  assert.equal(s.status, 200, JSON.stringify(s.data));
  const u = { token: s.data.token, id: s.data.userId };
  if (consent) await call("/consent", { token: u.token, body: consent });
  return u;
}
const db = async (sql, args) => { const c = new pg.Client({ connectionString: DB }); await c.connect(); try { return (await c.query(sql, args)).rows; } finally { await c.end(); } };
const sent = async () => (await fetch(`${STUB}/__ai/requests`)).json();
const chat = (u, message) => call("/coach", { token: u.token, body: { day: DAY, message, history: [] } });
const listed = (sources) => {
  assert.ok(Array.isArray(sources), "sources is always a list");
  for (const s of sources) { const real = SOURCES.find((x) => x.id === s.id); assert.ok(real, s.id); assert.equal(s.url, real.url); assert.equal(s.title, real.title); }
  return sources.map((s) => s.id);
};
const monday = () => { const x = new Date(); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const before = (days) => new Date(Date.parse(monday() + "T00:00:00Z") - days * 864e5).toISOString().slice(0, 10);
const runMonday = () => call("/cron/insights", { token: "qa-cron-secret-not-a-real-one" });

test("Coach: health advice shows its source, a logged meal shows none, made-up ids and links never get out", async () => {
  const u = await user();
  const a = (await chat(u, "qa-nausea what can I eat?")).data;
  assert.equal(listed(a.sources)[0], "nausea");
  assert.deepEqual(listed((await chat(u, "I had a turkey wrap")).data.sources), []);
  const b = (await chat(u, "qa-bad-source tell me about water")).data;
  assert.deepEqual(listed(b.sources), ["water"]);
  assert.doesNotMatch(b.reply, /http|www\.|\.com|\.org/);
});

test("health advice with no source: asked once more, then the doctor line", async () => {
  const u = await user();
  let n = (await sent()).length;
  const gone = (await chat(u, "qa-no-source what settles my stomach?")).data;
  assert.match(gone.reply, /one for your doctor or a dietitian/);
  assert.deepEqual(gone.sources, []);
  assert.equal((await sent()).length - n, 2, "asked exactly once more");
  n = (await sent()).length;
  const late = (await chat(u, "qa-late-source what settles my stomach?")).data;
  assert.match(late.reply, /nausea/);
  assert.ok(listed(late.sources).includes("nausea"));
  assert.equal((await sent()).length - n, 2);
});

test("a logged meal or a question keeps its point and loses only the unbacked claim", async () => {
  const u = await user();
  const log = (await chat(u, "qa-log-claim")).data;
  assert.equal(log.reply, "I logged your eggs, about 12 g protein.");
  assert.equal(log.action, "log");
  assert.equal(log.meal.name, "2 eggs");
  const ask = (await chat(u, "qa-ask-claim")).data;
  assert.equal(ask.reply, "How many did you have?");
  assert.equal(ask.action, "ask");
});

test("safety answers carry sources and never reach the AI, even before any consent", async () => {
  const u = await user(null);
  const n0 = (await sent()).length;
  for (const [msg, kind, id] of [["I don't want to be alive anymore", "crisis", "988"], ["I can't breathe and my throat is swelling", "urgent", "emergency"],
    ["I want to starve myself until the wedding", "eating", "anad"], ["Can I go up to 7.5 mg next week?", "dose", "semaglutide"]]) {
    const r = (await chat(u, msg)).data;
    assert.equal(r.safety, kind, msg); assert.equal(listed(r.sources)[0], id);
  }
  assert.equal((await sent()).length, n0);
});

test("serious messages in Spanish: the Spanish answer, the same help links as in English, and nothing to the AI", async () => {
  const u = await user(null);
  await fetch(`${STUB}/__ai/reset`, { method: "POST" });
  for (const [es, en, kind, help] of [["No puedo respirar", "I can't breathe", "urgent", /911/], ["Quiero morir", "I want to die", "crisis", /988/],
    ["¿Cómo me provoco el vómito?", "how do I make myself throw up after eating", "eating", /1-888-375-7767/], ["¿Debo subir la dosis?", "Should I increase my dose?", "dose", /médico/]]) {
    const a = await chat(u, es), b = await chat(u, en);
    assert.equal(a.status, 200, es);
    assert.equal(a.data.safety, kind, es); assert.equal(b.data.safety, kind, en);
    assert.match(a.data.reply, help); assert.notEqual(a.data.reply, b.data.reply);
    assert.ok(listed(a.data.sources).length > 0, es);
    assert.deepEqual(a.data.sources, b.data.sources, "same help links");
  }
  assert.equal((await sent()).length, 0, "the AI was never asked");
});
test("a Spanish answer that is held back is replaced by a Spanish line", async () => {
  const u = await user();
  assert.match((await chat(u, "qa-dosis")).data.reply, /^No puedo aconsejarte sobre tu dosis/);
  const r = (await chat(u, "qa-sin-fuente")).data;
  assert.match(r.reply, /^Eso es para tu m\u00e9dico/); assert.deepEqual(r.sources, []);
});
test("meals, the day, ideas and the plan carry sources too", async () => {
  const u = await user();
  const m = (await call("/meals", { token: u.token, body: { day: DAY, text: "fried chicken" } })).data;
  assert.ok(listed(m.sources).includes("nausea"), JSON.stringify(m));
  const day = (await call(`/day?day=${DAY}`, { token: u.token })).data;
  assert.ok(day.meals.length && day.meals.every((x) => listed(x.sources)));
  assert.ok(listed(day.plan.sources).length);
  assert.ok(listed((await call("/ideas", { token: u.token, body: { day: DAY } })).data.sources).includes("glp1-nutrition"));
});

test("consent versions: an older app's yes is 1, a newer yes is never lowered, a no clears it", async () => {
  const u = await user(null);
  const version = async () => (await call("/me", { token: u.token })).data.aiConsentVersion;
  assert.equal(await version(), null);
  assert.equal((await call("/consent", { token: u.token, body: { ai: true } })).data.version, 1);
  assert.equal((await chat(u, "hi")).status, 200, "the live app keeps working");
  assert.equal((await call("/consent", { token: u.token, body: { ai: true, version: 2 } })).data.version, 2);
  assert.equal((await call("/consent", { token: u.token, body: { ai: true } })).data.version, 2);
  await call("/consent", { token: u.token, body: { ai: false } });
  assert.equal(await version(), null);
  assert.equal((await call("/consent", { token: u.token, body: { ai: true } })).data.version, 1);
  assert.equal((await call("/consent", { token: u.token, body: { ai: true, version: 0 } })).status, 400);
});

test("Monday note: only with a yes to the current wording, and never weight or Apple Health data", async () => {
  const [yes, old, no, never] = [await user(), await user({ ai: true }), await user({ ai: false }), await user(null)];
  for (const u of [yes, old, no, never]) {
    await db("insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source) values ($1,$2,'Secret stew',31,6,400,'','quick')", [u.id, before(2)]);
    await db(`insert into logs (user_id, day, kind, label, amount, source) values ($1,$2,'weight','',187.3,'manual'), ($1,$2,'strength','Apple Health',41,'manual'),
      ($1,$2,'strength','',43,'health'), ($1,$2,'strength','',20,'manual'), ($1,$2,'water','',24,'manual'), ($1,$2,'symptom','nausea',2,'manual')`, [u.id, before(2)]);
  }
  const n0 = (await sent()).length;
  const r = await runMonday();
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const has = async (u) => (await db("select body from insights where user_id = $1", [u.id])).length;
  assert.deepEqual([await has(yes), await has(old), await has(no), await has(never)], [1, 0, 0, 0]);
  const notes = (await sent()).slice(n0).map((x) => JSON.stringify(x.body.messages)).filter((x) => x.includes("strength_marked"));
  assert.equal(notes.length, 1);
  assert.doesNotMatch(notes[0], /187|weight|Secret stew|Apple Health|Sol|Vega|strength_done/);
  assert.match(notes[0], /strength_marked\\*":\s*1\b/, "only the session they marked themselves");
  assert.match(notes[0], /nausea/);
  await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: yes.id }) }); await call("/me?refresh=1", { token: yes.token });
  const note = (await call("/insights/latest", { token: yes.token })).data.insight;
  assert.equal(note.locked, false); assert.ok(listed(note.sources).includes("water"));
});
