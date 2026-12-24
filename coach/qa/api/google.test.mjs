// Sign in with Google (row 40) on the local QA server. Google's signature comes from the stand-in (harness/apple-keys.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const OLD = "made by someone 1", run = Date.now().toString(36);
let n = 0;
async function call(path, { method, body, token } = {}) {
  const res = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", "x-forwarded-for": `10.72.${n % 250}.${(n++ * 7) % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const sign = async (claims) => (await (await fetch(`${STUB}/__apple/token`, { method: "POST", body: JSON.stringify(claims) })).json()).token;
async function google(sub, email, claims = {}, body = {}) {
  const nonce = randomBytes(16).toString("hex");
  const identityToken = await sign({ iss: "https://accounts.google.com", aud: "qa-ios.apps.googleusercontent.com", sub: `g-${sub}-${run}`, email, email_verified: true,
    nonce: createHash("sha256").update(nonce).digest("hex"), ...claims });
  return call("/auth/google", { body: { identityToken, nonce, plan: 2, ...body } });
}
const apple = async (sub, email) => call("/auth/apple", { body: { identityToken: await sign({ sub: `a-${sub}-${run}`, email, email_verified: "true" }) } });
const signup = async (email) => { const r = await call("/auth/signup", { body: { email, password: OLD, name: "" } }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const login = (email, password) => call("/auth/login", { body: { email, password } });
const me = (token) => call("/me", { token });
async function reset(email, password) {
  await call("/auth/reset-request", { body: { email } });
  const m = (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((x) => (x.to || []).includes(email)).pop();
  return call("/auth/reset", { body: { email, code: /\b(\d{6})\b/.exec(m.subject)[1], password } });
}
const gmail = (name) => `${name}-${run}@gmail.com`;

test("a new person gets an account, and the same one next time, on either phone", async () => {
  const a = await google("new", gmail("new"), {}, { name: "Rae" });
  assert.equal(a.status, 200, JSON.stringify(a.data)); assert.equal(a.data.created, true);
  const p = await me(a.data.token);
  assert.equal(p.status, 200); assert.match(JSON.stringify(p.data), new RegExp(gmail("new"))); assert.match(JSON.stringify(p.data), /Rae/);
  const b = await google("new", "changed@gmail.com", { aud: "qa-web.apps.googleusercontent.com", iss: "accounts.google.com" });
  assert.equal(b.data.created, false); assert.equal(b.data.userId, a.data.userId, "Google's id decides, not the email");
  assert.equal((await me(a.data.token)).status, 200, "the first phone stays signed in");
});

test("tokens that aren't for our app, or are old or replayed, are refused", async () => {
  for (const [why, c] of Object.entries({ "another app": { aud: "someone-else.apps.googleusercontent.com" }, "Apple's name on it": { iss: "https://appleid.apple.com" },
    "run out": { exp: Math.floor(Date.now() / 1000) - 5 }, "no nonce": { nonce: undefined }, "another nonce": { nonce: "x" } })) {
    const r = await google("bad", gmail("bad"), c);
    assert.equal(r.status, 401, why); assert.match(r.data.error, /Google didn't work/);
  }
  const t = await sign({ iss: "https://accounts.google.com", aud: "qa-ios.apps.googleusercontent.com", sub: "x", email: gmail("bad") });
  assert.equal((await call("/auth/google", { body: { identityToken: t } })).status, 400, "the phone must send a nonce");
  assert.equal((await call("/auth/apple", { body: { identityToken: t } })).status, 401, "a Google token doesn't open the Apple door");
});

test("Gmail or Workspace on an email account: linked, and whoever made it is locked out", async () => {
  for (const [name, email, more] of [["g", gmail("owner"), {}], ["w", `owner-${run}@company.example`, { hd: "company.example" }]]) {
    const other = await signup(email);
    const owner = await google(`owner-${name}`, email, more);
    assert.equal(owner.status, 200, JSON.stringify(owner.data)); assert.equal(owner.data.userId, other.userId);
    assert.equal((await me(other.token)).status, 401, "the first person's phone is signed out");
    assert.equal((await login(email, OLD)).status, 401, "their password no longer works");
    assert.equal((await me(owner.data.token)).status, 200);
  }
});

test("a password set with a code from that inbox is the owner's and stays", async () => {
  const email = gmail("known");
  await signup(email);
  const own = await reset(email, "owner's own pass 3");
  assert.equal((await google("known", email)).data.userId, own.data.userId);
  assert.equal((await me(own.data.token)).status, 200);
  assert.equal((await login(email, "owner's own pass 3")).status, 200);
});

test("an address Google can't vouch for never opens an account, and is never saved on one", async () => {
  const email = `yahoo-${run}@example.com`;
  const other = await signup(email);
  const r = await google("yahoo", email);
  assert.equal(r.status, 409); assert.equal(r.data.code, "email_taken");
  assert.equal((await me(other.token)).status, 200, "nothing changed for the account");
  assert.equal((await google("unv", gmail("unv"), { email_verified: false })).data.created, true);
  assert.equal((await signup(gmail("unv"))).token.length > 20, true, "an unverified Gmail address stays free for its owner");

  // Someone whose Google account still carries your old address signs up first; you arrive later.
  const yours = `moved-${run}@example.com`;
  const stranger = await google("moved", yours);
  assert.equal(stranger.data.created, true);
  assert.doesNotMatch(JSON.stringify((await me(stranger.data.token)).data), new RegExp(yours));
  const you = await signup(yours);
  assert.notEqual(you.userId, stranger.data.userId);
  assert.equal((await google("moved", yours)).data.userId, stranger.data.userId, "they keep their own account");
});

test("Apple and Google on one account: both open it, and adding the second signs nobody out", async () => {
  const email = gmail("both");
  const g = await google("both", email);
  const a = await apple("both", email);
  assert.equal(a.data.userId, g.data.userId); assert.equal(a.data.created, false);
  assert.equal((await me(g.data.token)).status, 200);
  assert.equal((await google("both", email)).data.userId, g.data.userId);
  const third = await google("both-other", email);
  assert.equal(third.status, 409, "a second Google id can't take over the email"); assert.equal(third.data.code, "email_taken");
});

test("two taps at once make one account", async () => {
  const r = await Promise.all(Array.from({ length: 5 }, () => google("twice", gmail("twice"))));
  assert.deepEqual(r.map((x) => x.status), [200, 200, 200, 200, 200], JSON.stringify(r.map((x) => x.data)));
  assert.equal(new Set(r.map((x) => x.data.userId)).size, 1);
});

test("delete account: the Google id goes too, and signing in again starts fresh", async () => {
  const a = await google("gone", gmail("gone"));
  const d = await call("/account", { method: "DELETE", token: a.data.token });
  assert.equal(d.status, 200);
  assert.equal((await me(a.data.token)).status, 401);
  const b = await google("gone", gmail("gone"));
  assert.equal(b.data.created, true); assert.notEqual(b.data.userId, a.data.userId);
});

test("the first person's yes to AI doesn't speak for the owner, but a proven owner keeps theirs", async () => {
  const yes = (token) => call("/consent", { token, body: { ai: true, version: 2 } });
  const coach = async (token) => (await call("/coach", { token, body: { message: "Lunch ideas?", messages: [{ role: "user", content: "Lunch ideas?" }], day: new Date().toISOString().slice(0, 10) } })).data.code;
  const asked = gmail("ai-asked"), kept = gmail("ai-kept");
  await yes((await signup(asked)).token);
  assert.equal(await coach((await google("ai-asked", asked)).data.token), "ai_consent");
  await signup(kept); await yes((await reset(kept, "owner's own pass 7")).data.token);
  assert.notEqual(await coach((await google("ai-kept", kept)).data.token), "ai_consent");
});

test("a login in the same moment as the Google link never survives it", async () => {
  let got = 0;
  for (let i = 0; i < 12; i++) {
    const email = gmail(`race${i}`); await signup(email);
    const tries = Array.from({ length: 6 }, (_, k) => new Promise((ok) => setTimeout(() => login(email, OLD).then(ok), k * 12)));
    const [g, ...logins] = await Promise.all([google(`race${i}`, email), ...tries]);
    assert.equal(g.status, 200); assert.equal((await me(g.data.token)).status, 200);
    for (const l of logins) if (l.status === 200) { got++; assert.equal((await me(l.data.token)).status, 401); } else assert.equal(l.status, 401);
  }
  console.log(`# logins that got in during the link: ${got}`);
});
