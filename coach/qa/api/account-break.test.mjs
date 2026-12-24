// QA's attacks on changing the email and password (row 23), Dec 24 2026. Local QA server only.
// stand-in inbox and Apple's and Google's signatures come from the stand-in (harness/apple-keys.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";
import { DATABASE_URL } from "../harness/server.mjs";

const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const STUB = "http://127.0.0.1:4010";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
const PW = "correct horse 42", NEW = "another horse 43", run = "q" + Date.now().toString(36);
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


const reset = (email, code, password = NEW) => call("/auth/reset", { body: { email, code, password } });
const askReset = (email) => call("/auth/reset-request", { body: { email } });
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];

test("a taken address can't be told from a free one by the answer time", async () => {
  const taken = mail("t-taken"); await signup(taken);
  const people = []; for (let i = 0; i < 120; i++) people.push(await signup(mail(`t${i}`)));
  const others = []; for (let i = 0; i < 60; i++) { others.push(mail(`t-has${i}`)); await signup(others[i]); }
  await ask((await signup(mail("t-warm"))).token, mail("t-warm-new"));
  const t = { taken: [], free: [] };
  for (const [i, p] of people.entries()) {
    const kind = i % 2 ? "taken" : "free", at = performance.now();
    says(await ask(p.token, kind === "taken" ? others[i >> 1] : mail(`t-free${i}`)), 200); t[kind].push(performance.now() - at);
  }
  const a = med(t.taken), b = med(t.free); console.log(`# median answer: taken ${a.toFixed(1)} ms, free ${b.toFixed(1)} ms`);
  assert.ok(Math.abs(a - b) < Math.max(12, b * 0.25), `taken ${a}, free ${b}`);
});

test("a reset code asked for in the same moment as the email change opens nothing afterwards", async () => {
  let made = 0, alive = 0, changed = 0;
  for (let i = 0; i < 25; i++) {
    const from = mail(`r${i}`), to = mail(`r${i}-new`), u = await signup(from);
    await ask(u.token, to); const code = await newest(to);
    const [c] = await Promise.all([confirm(u.token, code), ...Array.from({ length: 2 }, async (_, k) => { await new Promise((r) => setTimeout(r, k * 4 + (i % 5) * 2)); return askReset(from); })]);
    says(c, 200); changed++;
    const old = await newest(from); if (old) made++;
    const left = await db("select 1 from password_resets where user_id = $1 and used_at is null", [u.userId]); if (left.length) alive++;
    if (old) for (const e of [from, to]) assert.notEqual((await reset(e, old)).status, 200, "a code from the old inbox opened the account");
    says(await login(to), 200);
  }
  console.log(`# ${changed} changes, ${made} old-inbox codes sent, ${alive} still in the database`); assert.equal(alive, 0);
});

test("a reset and an email change at the same moment: one wins whole, never half of each", async () => {
  const won = { email: 0, reset: 0 };
  for (let i = 0; i < 25; i++) {
    const from = mail(`s${i}`), to = mail(`s${i}-new`), u = await signup(from);
    await askReset(from); const rc = await newest(from); await ask(u.token, to); const ec = await newest(to);
    const wait = (i % 9) * 20; // the reset has to scramble a password first, so the email change starts later to give both a chance
    const [c, r] = await Promise.all([new Promise((ok) => setTimeout(ok, wait)).then(() => confirm(u.token, ec)), reset(from, rc)]);
    assert.ok(c.status < 500 && r.status < 500, `${c.status} ${r.status}`);
    const [row] = await db("select email from users where id = $1", [u.userId]);
    if (row.email === to) { won.email++; assert.notEqual(r.status, 200, "both said yes"); says(await login(to, PW), 200); assert.notEqual((await login(to, NEW)).status, 200); }
    else { won.reset++; assert.equal(row.email, from); says(r, 200); assert.notEqual(c.status, 200, "both said yes"); says(await login(from, NEW), 200); says(await me(u.token), 401); }
  }
  console.log(`# won: email change ${won.email}, reset ${won.reset}`);
});

test("a password change and an email change at the same moment never leave the account half changed", async () => {
  const seen = {};
  for (let i = 0; i < 15; i++) {
    const from = mail(`p${i}`), to = mail(`p${i}-new`), u = await signup(from), two = (await login(from)).data;
    await ask(u.token, to); const code = await newest(to);
    const [c, p] = await Promise.all([new Promise((ok) => setTimeout(ok, i * 12)).then(() => confirm(u.token, code)), setPw(two.token, PW, NEW)]); seen[`${c.status}/${p.status}`] = (seen[`${c.status}/${p.status}`] || 0) + 1;
    assert.ok(c.status < 500 && p.status < 500, `${c.status} ${p.status}`);
    const [row] = await db("select email from users where id = $1", [u.userId]);
    const pw = p.status === 200 ? NEW : PW;
    assert.equal(row.email, c.status === 200 ? to : from); says(await login(row.email, pw), 200);
    // At least one of the two phones is still in, or the person can log in with what they were told (checked above).
  }
  console.log(`# email/password answers: ${JSON.stringify(seen)}`);
});

test("an account with both Apple and Google: either one proves it, someone else's never does, and both still open it", async () => {
  const from = `both-${run}@gmail.com`, to = mail("both-new"), a = await apple("both", from);
  says(a, 200); const g = await call("/auth/google", { body: await googleSheet("both", { email: from }) });
  says(g, 200); assert.equal(g.data.userId, a.data.userId, "one account"); const t = g.data.token;
  says(await ask(t, to, { apple: await appleSheet("stranger", { email: from }) }), 403, "wrong_sign_in");
  says(await ask(t, to, { google: await googleSheet("stranger", { email: from }) }), 403, "wrong_sign_in");
  says(await ask(t, to, { google: await googleSheet("both", { iat: Math.floor(Date.now() / 1000) - 900 }) }), 403, "wrong_sign_in");
  says(await ask(t, to, { google: await appleSheet("both") }), 403, "wrong_sign_in");
  says(await ask(t, to, { apple: await appleSheet("both") }), 200);
  says(await ask(t, to, { google: await googleSheet("both") }), 200);
  says(await confirm(t, await newest(to)), 200);
  for (const [path, s] of [["/auth/apple", await appleSheet("both", { email: from })], ["/auth/google", await googleSheet("both", { email: from })]]) { const r = await call(path, { body: s }); says(r, 200); assert.equal(r.data.userId, a.data.userId, path); }
  assert.equal((await me(t)).data.email, to, "a later sign-in never brings the old address back");
});

test("someone who made an account with your address can't take it along when you arrive", async () => {
  for (let i = 0; i < 15; i++) {
    const yours = mail(`v${i}`), theirs = mail(`v${i}-thief`), thief = await signup(yours);
    await ask(thief.token, theirs); const code = await newest(theirs);
    const [c, you] = await Promise.all([confirm(thief.token, code), apple(`v${i}`, yours)]);
    says(you, 200); assert.ok(c.status < 500);
    const mine = (await me(you.data.token)); says(mine, 200); assert.equal(mine.data.email, yours);
    const their = await me(thief.token); if (their.status === 200) assert.notEqual(their.data.id, mine.data.id, "the stranger is still inside your account");
    assert.notEqual((await login(yours, PW)).status, 200, "their password still opens your address");
  }
});

test("the plain code, the addresses and the passwords are nowhere in the database", async () => {
  const from = mail("x"), to = mail("x-new"), u = await signup(from); await ask(u.token, to); const code = await newest(to);
  const row = JSON.stringify(await db("select * from email_changes where user_id = $1", [u.userId])); assert.doesNotMatch(row, new RegExp(`"${code}"|${PW}`));
  says(await confirm(u.token, code), 200); assert.doesNotMatch(JSON.stringify(await db("select * from old_emails where user_id = $1", [u.userId])), /example/);
});
