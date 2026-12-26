// Sign in with Apple on an account made by email. Email sign-up never checks the address, so whoever made the
// account may not be its owner. Local QA server; Apple's signature comes from the stand-in (harness/apple-keys.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const OLD = "made by someone 1", DAY = new Date().toISOString().slice(0, 10), run = Date.now().toString(36);
let n = 0;
async function call(path, { body, token } = {}) {
  const res = await fetch(BASE + path, { method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.71.${n % 250}.${(n++ * 7) % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const signup = async (email) => { const r = await call("/auth/signup", { body: { email, password: OLD, name: "" } }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const login = (email, password) => call("/auth/login", { body: { email, password } });
const me = async (token) => (await call("/me", { token })).status;
async function apple(sub, email, more = {}) {
  const { token } = await (await fetch(`${STUB}/__apple/token`, { method: "POST", body: JSON.stringify({ sub: `${sub}-${run}`, email, email_verified: "true", ...more }) })).json();
  return call("/auth/apple", { body: { identityToken: token } });
}
async function reset(email, password) {
  assert.equal((await call("/auth/reset-request", { body: { email } })).status, 200);
  const m = (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((x) => (x.to || []).includes(email)).pop();
  return call("/auth/reset", { body: { email, code: /\b(\d{6})\b/.exec(m.subject)[1], password } });
}

test("someone who signed up with your email can't open the account after you continue with Apple", async () => {
  const email = `owner-${run}@example.com`;
  const other = await signup(email);
  const owner = await apple("owner", email);
  assert.equal(owner.status, 200, JSON.stringify(owner.data));
  assert.equal(owner.data.userId, other.userId, "Apple opens the account with that email");
  assert.equal((await call("/logs", { token: owner.data.token, body: { day: DAY, kind: "water", label: "", amount: 12 } })).status, 200);

  assert.equal(await me(other.token), 401, "the first person's phone is signed out");
  assert.equal((await call(`/day?day=${DAY}`, { token: other.token })).status, 401, "and can't read the owner's day");
  assert.equal((await login(email, OLD)).status, 401, "their password no longer works");
  assert.equal(await me(owner.data.token), 200, "the owner stays signed in");

  const again = await apple("owner", email);
  assert.equal(again.data.userId, owner.data.userId);
  assert.equal(await me(owner.data.token), 200, "a later Apple sign-in doesn't sign the owner's other phone out");
  const back = await reset(email, "owner's own pass 2");
  assert.equal(back.status, 200, "the owner can still set a password with a code from their inbox");
  assert.equal((await login(email, "owner's own pass 2")).status, 200);
});

test("a password set with a code from that inbox is the owner's, so Apple leaves it and the phones alone", async () => {
  const email = `known-${run}@example.com`;
  await signup(email);
  const own = await reset(email, "owner's own pass 3");
  assert.equal(own.status, 200, JSON.stringify(own.data));
  const a = await apple("known", email);
  assert.equal(a.data.userId, own.data.userId);
  assert.equal(await me(own.data.token), 200, "the other phone stays signed in");
  assert.equal((await login(email, "owner's own pass 3")).status, 200, "the password still works");
});

test("only an unused code asked for: the account still counts as unconfirmed", async () => {
  const email = `asked-${run}@example.com`;
  const other = await signup(email);
  assert.equal((await call("/auth/reset-request", { body: { email } })).status, 200);
  assert.equal((await apple("asked", email)).status, 200);
  assert.equal(await me(other.token), 401);
  assert.equal((await login(email, OLD)).status, 401);
});

test("Apple with another email, or one Apple didn't verify, never opens or changes that account", async () => {
  const email = `else-${run}@example.com`;
  const other = await signup(email);
  const a = await apple("else", `someone-${run}@example.com`);
  assert.equal(a.data.created, true); assert.notEqual(a.data.userId, other.userId);
  const b = await apple("unverified", email, { email_verified: "false" });
  assert.equal(b.data.created, true); assert.notEqual(b.data.userId, other.userId);
  assert.equal(await me(other.token), 200);
  assert.equal((await login(email, OLD)).status, 200);
});
