// Two privacy promises: with "Share usage stats" off nothing is counted, on our server either (Apple 5.1.1(ii)), and the
// consumer health data policy has its own link on the homepage (Washington's My Health My Data Act, RCW 19.373.020).
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const ORIGIN = `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}`;
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
async function sql(text, params) { const c = new pg.Client({ connectionString: DB }); await c.connect(); try { return (await c.query(text, params)).rows; } finally { await c.end(); } }
const send = async (anon_id, share) => {
  const r = await fetch(`${ORIGIN}/api/events`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ anon_id, build: "qa", ...(share === undefined ? {} : { share }), events: [{ name: "app_open" }, { name: "meal_logged", props: { source: "quick" } }] }) });
  return { status: r.status, data: await r.json() };
};
const kept = async (id) => (await sql("select count(*)::int as n from events where anon_id = $1", [id]))[0].n;
const page = async (path) => { const r = await fetch(ORIGIN + path); assert.equal(r.status, 200, path); return (await r.text()).replace(/<script[\s\S]*?<\/script>/g, ""); };

test("usage stats off: the steps are not kept on our server", async () => {
  const id = `off-${Date.now().toString(36)}xx`;
  const r = await send(id, false);
  assert.equal(r.status, 200); // the phone never sees an error for it
  assert.equal(r.data.saved, 0);
  assert.equal(await kept(id), 0);
});

test("usage stats on, or an older app that doesn't say: still counted", async () => {
  for (const share of [true, undefined]) {
    const id = `on-${share}-${Date.now().toString(36)}`;
    assert.equal((await send(id, share)).data.saved, 2);
    assert.equal(await kept(id), 2);
  }
});

test("turning it off keeps what was counted before and adds nothing", async () => {
  const id = `flip-${Date.now().toString(36)}`;
  await send(id, true); await send(id, false);
  assert.equal(await kept(id), 2);
});

test("the privacy page says what the switch does", async () => {
  const html = await page("/privacy");
  assert.match(html, /From then on we count none of these steps, on our server or at PostHog/);
  assert.doesNotMatch(html, /stay on our server only/);
  assert.match(html, /where you heard about [\s\S]{0,60}we pass that answer to RevenueCat, our subscription provider, also when usage stats are off/); // rcSource in app.js
});

test("the consumer health data policy has its own homepage link and says what the law asks for", async () => {
  assert.match(await page("/"), /<a href="\/health-data-privacy">Consumer health data privacy<\/a>/);
  const html = await page("/health-data-privacy");
  for (const part of ["What we collect, and why", "Where it comes from", "What we share, and with whom", "Your rights, and how to use them", "within 45 days", "Appeal", "https://www.atg.wa.gov/file-complaint"])
    assert.ok(html.includes(part), part);
});
