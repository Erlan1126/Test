// The website on launch day: with APP_STORE_URL set it says "Out now", links to the App Store, and its one email form
// (for Android and the food list) still saves people. Starts a second copy of the built server on its own port.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { serverEnv, DATABASE_URL } from "../harness/server.mjs";

const PORT = Number(process.env.QA_LAUNCH_PORT || 3111), URL_ = `http://127.0.0.1:${PORT}`;
const APP = "https://apps.apple.com/us/app/sately/id1234567890";
const PORT2 = PORT + 1, URL2 = `http://127.0.0.1:${PORT2}`; // the same site on 1.1.0's release day, before the launch button
const servers = [];

before(async () => {
  const cwd = fileURLToPath(new URL("../../server/", import.meta.url));
  for (const [port, env] of [[PORT, { SITE_PLAN: "", APP_STORE_URL: APP }], [PORT2, { SITE_PLAN: "2", APP_STORE_URL: "" }]])
    servers.push(spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"],
      { cwd, env: { ...serverEnv, PORT: String(port), PREORDER_URL: "", ...env }, stdio: "ignore" }));
  for (const url of [URL_, URL2]) {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try { up = (await fetch(url)).ok; } catch {}
      if (!up) await new Promise((r) => setTimeout(r, 500));
    }
    if (!up) throw new Error(`the copy of the website at ${url} never came up`);
  }
});
after(() => servers.forEach((s) => s.kill("SIGTERM")));

test("the headline leads with Goodserving from 1.1.0's release day (SITE_PLAN=2), not before", async () => {
  const page = async (url) => (await (await fetch(url)).text()).replace(/<script[\s\S]*?<\/script>/g, "").replaceAll("\u2011", "-");
  const h1 = (html) => html.match(/<h1>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, "");
  const now = await page(URL_), next = await page(URL2);
  assert.equal(h1(now), "Eat enough protein while losing weight.");
  assert.equal(h1(next), "Goodserving makes protein simple.");
  assert.match(next, /name="description" content="Goodserving makes protein simple\. A calm AI meal coach for people taking GLP-1 medicines/);
  assert.doesNotMatch(next, /Eat enough protein while losing weight/);
  assert.match(next, /\$79\.99/);
});

test("out now: App Store button, one email form, no waitlist words left", async () => {
  const html = await (await fetch(URL_)).text();
  const seen = html.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.match(seen, /Out now on iPhone/);
  assert.ok(seen.includes(`href="${APP}"`), "the button goes to the App Store");
  assert.equal(seen.match(/<form[^>]*data-join/g)?.length, 1);
  assert.doesNotMatch(seen, /January 2027|Join the waitlist/i);
});

test("out now: an email from the form is saved once", async () => {
  const email = `launch-${Date.now().toString(36)}@example.com`;
  const send = () => fetch(`${URL_}/api/waitlist`, { method: "POST", redirect: "manual", body: new URLSearchParams({ email: email.toUpperCase(), source: "footer" }) });
  for (let i = 0; i < 2; i++) {
    const r = await send();
    assert.ok(r.status === 302 || r.status === 303, `status ${r.status}`);
    assert.match(r.headers.get("location"), /joined/);
  }
  const c = new pg.Client({ connectionString: DATABASE_URL });
  await c.connect();
  try { assert.deepEqual((await c.query("select email, source from waitlist where email = $1", [email])).rows, [{ email, source: "footer" }]); }
  finally { await c.end(); }
});

test("out now: the download button stays after someone joins the list", async () => {
  const html = (await (await fetch(`${URL_}/?joined=1`)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
  assert.match(html, /on the list/);
  assert.match(html, /Download on the App Store/);
});

test("two sign-ups at once with one email: one account, and the other is told to log in", async () => {
  const body = JSON.stringify({ email: `twice-${Date.now().toString(36)}@example.com`, password: "correct horse 42", plan: 2 });
  const r = await Promise.all([1, 2].map(() => fetch(`${URL_}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/json" }, body })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
});

test("the picture shown when the site is shared comes from goodserving.app", async () => {
  const html = await (await fetch("http://127.0.0.1:3100/")).text();
  const tags = [...html.matchAll(/<meta (?:property|name)="(?:og|twitter):image" content="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(tags.length > 0);
  for (const url of tags) assert.match(url, /^https:\/\/goodserving\.app\/landing\//);
});
