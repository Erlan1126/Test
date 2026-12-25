// Privacy promises: with "Share usage stats" off nothing is counted, on our server either (Apple 5.1.1(ii)), and the
// consumer health data policy has its own link on the homepage (Washington's My Health My Data Act, RCW 19.373.020).
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const ORIGIN = `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}`;
const STUB = "http://127.0.0.1:4010";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(DB)) throw new Error("Local only.");
async function sql(text, params) { const c = new pg.Client({ connectionString: DB }); await c.connect(); try { return (await c.query(text, params)).rows; } finally { await c.end(); } }
const send = async (anon_id, share, optedIn = share === true) => {
  const r = await fetch(`${ORIGIN}/api/events`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ anon_id, build: "qa", ...(share === undefined ? {} : { share }), ...(optedIn ? { optedIn } : {}), events: [{ name: "app_open" }, { name: "meal_logged", props: { source: "quick" } }] }) });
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

test("counted only after the person turned it on: older builds, where it started on, are not", async () => {
  const on = `on-${Date.now().toString(36)}xx`, old = `old-${Date.now().toString(36)}xx`;
  assert.equal((await send(on, true)).data.saved, 2);
  assert.equal(await kept(on), 2);
  for (const share of [true, undefined]) assert.equal((await send(old, share, false)).data.saved, 0);
  assert.equal(await kept(old), 0);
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
  assert.match(html, /is off until you turn it on/);
  assert.doesNotMatch(html, /count nothing/); // our own totals read the log whatever the switch says (lib/scoreboard.ts)
  assert.match(html, /we also count totals from what our server already keeps/);
  assert.match(html, /whether a medicine is saved, and the dates of log entries/);
  for (const state of ["health-data-privacy", "nevada-health-data-privacy"]) {
    assert.match(await (await fetch(`http://127.0.0.1:3100/${state}`)).text(), /we count how many people finish setup, log and come back/, state);
  }
  assert.match(html, /The app asks you once, at the end of setup or after an update/); // the question's own rules: ask-before-counting/notes.md
  assert.match(html, /steps from before your answer are never sent/);
  assert.match(html, /pass it to RevenueCat, our subscription provider, but only while/); // rcSource in app.js
  assert.doesNotMatch(html, /App Store ads/); // no ad code in the app
});

test("the consumer health data policy has its own homepage link and says what the law asks for", async () => {
  assert.match(await page("/"), /<a href="\/health-data-privacy">Consumer health data privacy<\/a>/);
  const html = await page("/health-data-privacy");
  for (const part of ["What we collect, and why", "Where it comes from", "What we share, and with whom", "Your rights, and how to use them", "within 45 days", "Appeal", "https://www.atg.wa.gov/file-complaint"])
    assert.ok(html.includes(part), part);
});

test("Nevada has its own page and link, with its 30 days for deletions, and shares the same lists as Washington's", async () => {
  assert.match(await page("/"), /<a href="\/nevada-health-data-privacy">Nevada health data privacy<\/a>/);
  const [wa, nv] = [await page("/health-data-privacy"), await page("/nevada-health-data-privacy")];
  for (const part of ["within 30 days", "Appeal", "Nevada Attorney General", "Changes to this policy", "across different websites", "In effect from"]) assert.ok(nv.includes(part), part);
  assert.ok(!wa.includes("Nevada")); // Washington's page may hold only what its law lists
  for (const html of [wa, nv]) for (const who of ["Anthropic", "Neon and Vercel", "PostHog", "Sentry", "RevenueCat", "Resend", "ImprovMX and Google", "speech service"]) assert.ok(html.includes(who), who);
  const privacy = await page("/privacy");
  for (const link of ["/health-data-privacy", "/nevada-health-data-privacy"]) assert.ok(privacy.includes(`href="${link}"`), link);
});

test("a deleted account leaves only its random id, in our database and one email to our own inbox, to pass the deletion on", async () => {
  const email = `gone-${Date.now().toString(36)}@example.com`, name = "Zelda";
  const post = async (path, method, body, token) => { const r = await fetch(`${ORIGIN}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: r.status, data: await r.json().catch(() => ({})) }; };
  const made = await post("/auth/signup", "POST", { email, password: "long-enough-1", name });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const [{ id }] = await sql("select id from users where email = $1", [email]);
  // The app shows Apple's own steps after a deletion only to people who sign in with Apple.
  assert.equal((await post("/me", "GET", null, made.data.token)).data.signIn.apple, false);
  await sql("update users set apple_sub = $2 where id = $1", [id, `qa-${id}`]);
  assert.equal((await post("/me", "GET", null, made.data.token)).data.signIn.apple, true);
  assert.equal((await post("/account", "DELETE", null, made.data.token)).status, 200);
  assert.equal((await sql("select 1 from users where id = $1", [id])).length, 0);
  assert.equal((await sql("select 1 from deletions where user_id = $1", [id])).length, 1); // not lost if the email is
  const inbox = await (await fetch(`${STUB}/__mail/inbox`)).json();
  const mine = (Array.isArray(inbox) ? inbox : inbox.mail ?? inbox.messages).filter((m) => JSON.stringify(m).includes(id));
  assert.equal(mine.length, 1);
  assert.deepEqual(mine[0].to, ["hello@erlanandco.com"]);
  for (const secret of [email, name]) assert.ok(!JSON.stringify(mine[0]).includes(secret));
});

test("the privacy page says what happens with the age range", async () => {
  const html = await page("/privacy");
  assert.match(html, /may ask your phone or its app store for your age range/);
  assert.match(html, /does not keep the range, and does not send it to us or anyone else/);
  assert.match(html, /that the check is done, after an answer of 18 or older/);
});

test("the pages say the app is for adults, and nobody is told to change their age", async () => {
  assert.match(await page("/terms"), /is for people 18 or older/);
  const privacy = await page("/privacy");
  assert.match(privacy, /for people 18 or older/); assert.match(privacy, /or that the answer was under 18/);
  const support = await page("/support");
  assert.match(support, /We don(&#x27;|')t see or set that answer/);
  assert.doesNotMatch(support, /(change|update|correct|edit) (your|the) (age|birth)/i);
});
