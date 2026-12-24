// Changing the email and password from inside the app (row 23, server/lib/account.ts). Local QA server; mails go to the
// stand-in inbox and Apple's and Google's signatures come from the stand-in (harness/apple-keys.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";
import { DATABASE_URL } from "../harness/server.mjs";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const PW = "correct horse 42", NEW = "another horse 43", run = Date.now().toString(36);
const db = async (sql, args) => { const c = new pg.Client({ connectionString: DATABASE_URL }); await c.connect(); try { return (await c.query(sql, args)).rows; } finally { await c.end(); } };
let n = 0;
async function call(path, { method, body, token, ip } = {}) {
  const res = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", "x-forwarded-for": ip || `10.73.${n % 250}.${(n++ * 7) % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const mail = (name) => `${name}-${run}@example.com`;
const inbox = async (to) => (await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((m) => (m.to || []).includes(to));
const codeOf = (m) => /^(\d{6}) is your/.exec(m?.subject || "")?.[1];
const newest = async (to) => codeOf((await inbox(to)).filter(codeOf).at(-1));
const signup = async (email) => { const r = await call("/auth/signup", { body: { email, password: PW, name: "Rae", plan: 2 } }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const login = (email, password = PW) => call("/auth/login", { body: { email, password } });
const me = (token) => call("/me", { token });
const ask = (token, email, proof = { password: PW }) => call("/account/email", { token, body: { email, ...proof } });
const confirm = (token, code) => call("/account/email/confirm", { token, body: { code } });
const setPw = (token, current, password) => call("/account/password", { token, body: { current, password } });
const says = (r, status, code) => { assert.equal(r.status, status, JSON.stringify(r.data)); if (code) assert.equal(r.data.code, code); };
const sheet = async (claims) => {
  const nonce = randomBytes(16).toString("hex");
  const { token } = await (await fetch(`${STUB}/__apple/token`, { method: "POST", body: JSON.stringify({ nonce: createHash("sha256").update(nonce).digest("hex"), ...claims }) })).json();
  return { identityToken: token, nonce };
};
const appleSheet = (sub, more = {}) => sheet({ sub: `ac-${sub}-${run}`, email_verified: "true", ...more });
const googleSheet = (sub, more = {}) => sheet({ iss: "https://accounts.google.com", aud: "qa-ios.apps.googleusercontent.com", sub: `gc-${sub}-${run}`, email_verified: true, ...more });
const apple = async (sub, email) => call("/auth/apple", { body: await appleSheet(sub, { email }) });

test("email: the password and the code from the new inbox change it, this phone stays in, the others are out", async () => {
  const from = mail("a-old"), to = mail("a-new"), here = await signup(from), other = (await login(from)).data;
  says(await ask(here.token, to.toUpperCase()), 200);
  assert.equal((await me(here.token)).data.email, from, "nothing changes before the code");
  assert.equal((await inbox(from)).length, 0);
  const r = await confirm(here.token, await newest(to));
  says(r, 200); assert.deepEqual(r.data, { email: to });
  assert.equal((await me(here.token)).data.email, to); assert.equal((await me(here.token)).data.id, here.userId);
  says(await me(other.token), 401);
  says(await login(to), 200); says(await login(from), 401);
  const notes = await inbox(from);
  assert.equal(notes.length, 1); assert.match(notes[0].subject, /email was changed/); assert.doesNotMatch(JSON.stringify(notes[0]), new RegExp(to), "the old inbox never learns the new address");
  assert.notEqual((await signup(from)).userId, here.userId, "the old address is free again");
  const kept = await db("select email_hash from old_emails where user_id = $1", [here.userId]);
  assert.deepEqual(kept, [{ email_hash: createHash("sha256").update(from).digest("hex") }]);
});

test("email: a wrong password is 403 and sends nothing; the same address, a bad one and two proofs are refused", async () => {
  const from = mail("b-old"), to = mail("b-new"), u = await signup(from);
  says(await ask(u.token, to, { password: "not it" }), 403, "wrong_password");
  says(await ask(u.token, from), 400, "same_email");
  for (const [email, proof] of [["nope", { password: PW }], ["x@apple.sately.invalid", { password: PW }], [to, {}], [to, { password: PW, apple: await appleSheet("b") }]]) says(await ask(u.token, email, proof), 400);
  says(await call("/account/email", { body: { email: to, password: PW } }), 401);
  assert.equal((await inbox(to)).length, 0); says(await me(u.token), 200);
});

test("email: a taken address answers the same as a free one, and only its inbox hears", async () => {
  const taken = mail("c-taken"), owner = await signup(taken), u = await signup(mail("c"));
  const a = await ask(u.token, taken), b = await ask(u.token, mail("c-free"));
  assert.deepEqual([a.status, a.data], [b.status, b.data]);
  const m = await inbox(taken);
  assert.equal(m.length, 1); assert.equal(codeOf(m[0]), undefined); assert.doesNotMatch(m[0].text, /\b\d{6}\b/); assert.match(m[0].text, /already has one/);
  says(await me(owner.token), 200);
});

test("email: someone takes the address before the code is entered: a plain answer, and nothing changes", async () => {
  const from = mail("d"), to = mail("d-new"), u = await signup(from);
  await ask(u.token, to); const code = await newest(to); const winner = await signup(to);
  const r = await confirm(u.token, code);
  says(r, 409, "email_taken"); assert.match(r.data.error, /already has an account/);
  assert.equal((await me(u.token)).data.email, from); assert.equal((await me(winner.token)).data.email, to);
});

test("email: codes belong to one account and one address, stop after 5 wrong tries, and only the newest works", async () => {
  const u = await signup(mail("e")), x = await signup(mail("e-other")), one = mail("e-one"), two = mail("e-two");
  await ask(u.token, one); const first = await newest(one);
  says(await confirm(x.token, first), 400, "code_invalid");
  await ask(x.token, mail("e-x")); says(await confirm(x.token, first), 400, "code_invalid");
  await ask(u.token, two); const second = await newest(two);
  if (first !== second) says(await confirm(u.token, first), 400, "code_invalid");
  const wrong = second === "999999" ? "999998" : "999999";
  // All at once: the count can't be passed by guessing in parallel.
  await Promise.all(Array.from({ length: 6 }, () => confirm(u.token, wrong)));
  says(await confirm(u.token, second), 400, "code_invalid");
  assert.equal((await me(u.token)).data.email, mail("e"));
});

test("email: a code that has run out is refused, and so is one that was used", async () => {
  const u = await signup(mail("f")), to = mail("f-new");
  await ask(u.token, to); const code = await newest(to);
  await db("update email_changes set expires_at = now() - interval '1 second' where user_id = $1", [u.userId]);
  says(await confirm(u.token, code), 400, "code_invalid");
  await ask(u.token, to); const next = await newest(to);
  says(await confirm(u.token, next), 200); says(await confirm(u.token, next), 400, "code_invalid");
});

test("email: two taps at once change it once, with one notice", async () => {
  const from = mail("g"), to = mail("g-new"), u = await signup(from);
  await ask(u.token, to); const code = await newest(to);
  const r = await Promise.all([confirm(u.token, code), confirm(u.token, code)]);
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 400]);
  assert.equal((await inbox(from)).length, 1); assert.equal((await me(u.token)).data.email, to);
});

test("email: 3 codes an hour per account, 3 per new address, 10 per network; wrong passwords stop at 10", async () => {
  const u = await signup(mail("h"));
  for (let i = 0; i < 3; i++) says(await ask(u.token, mail(`h${i}`)), 200);
  says(await ask(u.token, mail("h3")), 429);
  const target = mail("h-target");
  for (let i = 0; i < 4; i++) says(await ask((await signup(mail(`hh${i}`))).token, target), i < 3 ? 200 : 429);
  const people = await Promise.all(Array.from({ length: 11 }, (_, i) => signup(mail(`net${i}`)))), got = [];
  for (const [i, p] of people.entries()) got.push((await call("/account/email", { token: p.token, ip: "10.99.1.1", body: { email: mail(`net-new${i}`), password: PW } })).status);
  assert.deepEqual(got, [...Array(10).fill(200), 429]);
  const g = await signup(mail("h-guess"));
  for (let i = 0; i < 10; i++) says(await setPw(g.token, `guess ${i}`, NEW), 403, "wrong_password");
  says(await setPw(g.token, PW, NEW), 429); says(await ask(g.token, mail("h-g2")), 429);
  says(await login(mail("h-guess")), 200);
});

test("password: the current one changes it; this phone stays, the others are out, and a notice goes out", async () => {
  const email = mail("i"), here = await signup(email), other = (await login(email)).data;
  says(await setPw(here.token, "not it", NEW), 403, "wrong_password"); says(await setPw(here.token, PW, "short"), 400);
  says(await me(other.token), 200);
  says(await setPw(here.token, PW, NEW), 200);
  says(await me(here.token), 200); says(await me(other.token), 401);
  says(await login(email), 401); says(await login(email, NEW), 200);
  const m = await inbox(email); assert.equal(m.length, 1); assert.match(m[0].subject, /password was changed/); assert.doesNotMatch(JSON.stringify(m), /horse/);
});

test("an email change waiting for its code dies with a password change, a reset, or a first Apple link", async () => {
  const ways = {
    change: async (u) => { says(await setPw(u.token, PW, NEW), 200); return u.token; },
    reset: async (u, email) => { await call("/auth/reset-request", { body: { email } }); return (await call("/auth/reset", { body: { email, code: await newest(email), password: NEW } })).data.token; },
    link: async (u, email) => (await apple("dies", email)).data.token,
  };
  for (const [name, way] of Object.entries(ways)) {
    const email = mail(`j-${name}`), to = mail(`j-${name}-new`), u = await signup(email);
    await ask(u.token, to); const code = await newest(to), token = await way(u, email);
    says(await me(token), 200); says(await confirm(token, code), 400, "code_invalid");
    assert.equal((await me(token)).data.email, email, name);
  }
});

test("a reset code sent to the old inbox opens nothing after the email change, by either address", async () => {
  const from = mail("k"), to = mail("k-new"), u = await signup(from);
  await call("/auth/reset-request", { body: { email: from } }); const old = await newest(from);
  await ask(u.token, to); says(await confirm(u.token, await newest(to)), 200);
  for (const email of [from, to]) says(await call("/auth/reset", { body: { email, code: old, password: NEW } }), 400, "reset_invalid");
  says(await login(to), 200); says(await me(u.token), 200);
  // Asked for in the same moment as the change: still nothing.
  for (let i = 0; i < 10; i++) {
    const a = mail(`kr${i}`), b = mail(`kr${i}-new`), v = await signup(a);
    await ask(v.token, b); const code = await newest(b);
    const [r] = await Promise.all([confirm(v.token, code), ...[0, 5, 10].map((ms) => new Promise((ok) => setTimeout(ok, ms)).then(() => call("/auth/reset-request", { body: { email: a } })))]);
    says(r, 200);
    for (const m of (await inbox(a)).filter(codeOf)) says(await call("/auth/reset", { body: { email: b, code: codeOf(m), password: NEW } }), 400, "reset_invalid");
  }
});

test("a login in the same moment as either change never survives it", async () => {
  let inside = 0, logins = 0;
  for (let i = 0; i < 24; i++) {
    const email = mail(`l${i}`), to = mail(`l${i}-new`), u = await signup(email), byEmail = i % 2;
    if (byEmail) await ask(u.token, to);
    const code = byEmail && await newest(to);
    const tries = Array.from({ length: 8 }, (_, k) => new Promise((ok) => setTimeout(() => login(email).then(ok), k * 12)));
    const [r, ...got] = await Promise.all([byEmail ? confirm(u.token, code) : setPw(u.token, PW, NEW), ...tries]);
    says(r, 200); says(await me(u.token), 200);
    for (const g of got) { assert.ok([200, 401].includes(g.status), String(g.status)); if (g.status === 200) { logins++; if ((await me(g.data.token)).status === 200) inside++; } }
  }
  console.log(`logins during a change: ${logins}, still inside: ${inside}`);
  assert.equal(inside, 0);
});

test("Apple without a password: a fresh sheet for the same Apple id changes the email, anything else doesn't", async () => {
  const relay = `x${run}@privaterelay.appleid.com`, to = mail("m-new"), a = (await apple("m", relay)).data;
  assert.deepEqual((await me(a.token)).data.signIn, { password: false, apple: true, google: false, email: true });
  const now = Math.floor(Date.now() / 1000);
  for (const [why, s] of Object.entries({ "another Apple id": await appleSheet("m-other"), "11 minutes old": await appleSheet("m", { iat: now - 660 }), "another nonce": { ...(await appleSheet("m")), nonce: "x".repeat(32) },
    "another app": await appleSheet("m", { aud: "com.someone.else" }), "not a token": { identityToken: "x".repeat(40), nonce: "x".repeat(32) } })) says(await ask(a.token, to, { apple: s }), 403, "wrong_sign_in", why);
  says(await ask(a.token, to, { google: await googleSheet("m") }), 403, "wrong_sign_in");
  says(await ask(a.token, to, { password: PW }), 403, "wrong_password");
  assert.equal((await inbox(to)).length, 0); says(await me(a.token), 200);
  says(await ask(a.token, to, { apple: await appleSheet("m") }), 200);
  says(await confirm(a.token, await newest(to)), 200);
  const again = await apple("m", relay);
  assert.equal(again.data.userId, a.userId); assert.equal(again.data.created, false);
  assert.equal((await me(again.data.token)).data.email, to, "Apple's address never comes back");
  assert.match((await inbox(relay)).at(-1).subject, /email was changed/);
});

test("Apple gave no address: nothing is shown or mailed to the placeholder, and an email can be added", async () => {
  const a = (await apple("o", undefined)).data, to = mail("o-new");
  assert.equal((await me(a.token)).data.signIn.email, false);
  says(await ask(a.token, to, { apple: await appleSheet("o") }), 200); says(await confirm(a.token, await newest(to)), 200);
  assert.deepEqual((await me(a.token)).data.signIn, { password: false, apple: true, google: false, email: true });
  assert.equal((await (await fetch(`${STUB}/__mail/inbox`)).json()).filter((m) => /\.invalid/.test(JSON.stringify(m.to))).length, 0);
  assert.equal((await db("select 1 from old_emails where user_id = $1", [a.userId])).length, 0);
  await call("/auth/reset-request", { body: { email: to } });
  const r = await call("/auth/reset", { body: { email: to, code: await newest(to), password: NEW } });
  says(r, 200); assert.equal((await me(r.data.token)).data.signIn.password, true, "a reset code adds a password");
});

test("Google works as proof too, and a changed, confirmed email keeps its password when Apple is added", async () => {
  const gm = `p-${run}@gmail.com`, to = mail("p-new");
  const g = (await call("/auth/google", { body: { ...(await googleSheet("p", { email: gm })), plan: 2 } })).data;
  says(await ask(g.token, to, { google: await googleSheet("p") }), 200); says(await confirm(g.token, await newest(to)), 200);
  const from = mail("q"), mine = mail("q-new"), u = await signup(from);
  await ask(u.token, mine); says(await confirm(u.token, await newest(mine)), 200);
  const a = await apple("q", mine);
  assert.equal(a.data.userId, u.userId); says(await me(u.token), 200); says(await login(mine), 200);
  assert.deepEqual((await me(u.token)).data.signIn, { password: true, apple: true, google: false, email: true });
});

test("the review account's email and password can't be changed; its login keeps working", async () => {
  const email = mail("review"), u = await signup(email);
  await db("update users set review_access = true where id = $1", [u.userId]);
  says(await ask(u.token, mail("review-new")), 403, "demo_account"); says(await setPw(u.token, PW, NEW), 403, "demo_account"); says(await confirm(u.token, "123456"), 403, "demo_account");
  says(await login(email), 200);
});

test("older accounts: what we can't tell is null, and the database update fills in the rest, twice without harm", async () => {
  const plain = await signup(mail("s")), linked = (await apple("s", mail("s-apple"))).data, was = await signup(mail("s-reset"));
  await call("/auth/reset-request", { body: { email: mail("s-reset") } });
  const own = (await call("/auth/reset", { body: { email: mail("s-reset"), code: await newest(mail("s-reset")), password: NEW } })).data;
  const ids = [plain.userId, linked.userId, was.userId];
  await db("update users set password_set = null, email_confirmed_at = null where id = any($1)", [ids]);
  assert.equal((await me(linked.token)).data.signIn.password, null); assert.equal((await me(plain.token)).data.signIn.password, true);
  const { readFileSync } = await import("node:fs");
  const fill = readFileSync(new URL("../../server/db/schema.sql", import.meta.url), "utf8").split("\n").filter((l) => !l.startsWith("--")).join("\n").split(";").map((x) => x.trim()).filter((x) => /^update users set (email_confirmed_at|password_set)/.test(x));
  assert.equal(fill.length, 2);
  for (let i = 0; i < 2; i++) for (const x of fill) await db(x);
  const rows = await db("select id, password_set, email_confirmed_at is not null as ok from users where id = any($1)", [ids]);
  assert.deepEqual(ids.map((id) => { const r = rows.find((x) => x.id === id); return [r.password_set, r.ok]; }), [[true, false], [null, false], [true, true]]);
  says(await me(own.token), 200);
});

test("deleting the account with a change waiting takes everything with it", async () => {
  const u = await signup(mail("t")), to = mail("t-new");
  await ask(u.token, to); const code = await newest(to);
  says(await call("/account", { method: "DELETE", token: u.token }), 200);
  says(await confirm(u.token, code), 401);
  assert.equal((await db("select 1 from email_changes where user_id = $1", [u.userId])).length, 0);
});
