// Live check of the 1.0 server settings against PRODUCTION, with one throwaway account that is deleted at the end.
// Approved by Alejandro on Dec 14 2026 (card "Run the final live checks on Sately's real server before the 1.0 submit?").
// Run only by the "Sately live check" workflow. The repo and its logs are public, so this never prints a token,
// a password or a reset code. The reset code reaches this job encrypted with a key that only this job holds.
// Checks: AI consent (strict), 3 free AI checks then 402, 3 coach chats a day then 429, Pro locks for a free
// account, real Forgot password email (old session signed out), account deletion.
import { generateKeyPairSync, privateDecrypt, randomBytes, constants, createPrivateKey } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import assert from "node:assert/strict";

const BASE = "https://sately-erlanrios26-3734.vercel.app/api";
const RUN = process.env.GITHUB_RUN_ID || String(Date.now());
const EMAIL = `qa-live-${RUN}@erlanandco.com`;
const PW1 = randomBytes(18).toString("base64url"), PW2 = randomBytes(18).toString("base64url");
const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
const DAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const results = [];
let token = null;

async function call(path, { method, body, tok } = {}) {
  const res = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", "user-agent": "sately-qa-live-check", ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
async function step(name, fn) {
  try { await fn(); results.push(["PASS", name]); console.log("PASS", name); }
  catch (e) { results.push(["FAIL", name]); console.log("FAIL", name, "-", String(e.message).replace(/eyJ[\w.-]+/g, "[token]").slice(0, 300)); }
}
const brief = (r) => `${r.status} ${r.data?.code || ""} ${String(r.data?.error || "").slice(0, 80)}`;

async function waitForCode() {
  // The code is put at coach/qa/live-code/<run>.enc on the QA branch, encrypted to this job's public key.
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/contents/coach/qa/live-code/${RUN}.enc?ref=claude/project-thread-f6lwmj`;
  for (let i = 0; i < 90; i++) {
    const r = await fetch(url, { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github.raw" } });
    if (r.ok) return (await r.text()).trim();
    await new Promise((s) => setTimeout(s, 10000));
  }
  throw new Error("no reset code arrived within 15 minutes");
}

// "keygen" (its own workflow step, so the notice with the public key is published when that step ends):
// makes the key pair and keeps the private half in the runner's temp folder.
const KEYFILE = process.env.QA_KEYFILE || `${process.env.RUNNER_TEMP || "/tmp"}/qa-live/key.pem`;
if (process.argv[2] === "keygen") {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  mkdirSync(dirname(KEYFILE), { recursive: true });
  writeFileSync(KEYFILE, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  console.log("::notice title=QA live check public key::" + publicKey.export({ type: "spki", format: "der" }).toString("base64"));
  process.exit(0);
}
const privateKey = createPrivateKey(readFileSync(KEYFILE));

try {
  await step("sign up a throwaway account", async () => {
    const r = await call("/auth/signup", { body: { email: EMAIL, password: PW1, name: "QA" } });
    assert.equal(r.status, 200, brief(r)); token = r.data.token;
  });
  if (!token) throw new Error("no account, stopping");

  await step("strict consent: new account reports aiOk false", async () => {
    const r = await call("/me", { tok: token }); assert.equal(r.status, 200, brief(r)); assert.equal(r.data.aiOk, false);
  });
  await step("strict consent: AI meal check and coach before Allow AI are 403 ai_consent", async () => {
    for (const [p, body] of [["/meals", { day: DAY, text: "two eggs and toast" }], ["/coach", { day: DAY, message: "hi", history: [] }], ["/ideas", { day: DAY }]]) {
      const r = await call(p, { body, tok: token });
      assert.equal(r.status, 403, `${p}: ${brief(r)}`); assert.equal(r.data.code, "ai_consent", `${p}: ${brief(r)}`);
    }
  });
  await step("free logging works without AI consent", async () => {
    const r = await call("/meals", { body: { day: DAY, quick: { name: "Eggs", protein_g: 12, fiber_g: 0, calories: 140 } }, tok: token });
    assert.equal(r.status, 200, brief(r));
  });
  await step("Allow AI turns AI on", async () => {
    const r = await call("/consent", { body: { ai: true }, tok: token }); assert.equal(r.data.aiOk, true, brief(r));
    assert.equal((await call("/me", { tok: token })).data.aiOk, true);
  });
  await step("3 free AI checks, then 402 (paywall) for meals and ideas", async () => {
    const me = await call("/me", { tok: token }); assert.equal(me.data.access?.freeChecksLeft, 3, "starts with 3");
    for (const [i, t] of ["a bowl of oatmeal with berries", "grilled chicken salad", "greek yogurt with honey"].entries()) {
      const r = await call("/meals", { body: { day: DAY, text: t }, tok: token });
      assert.equal(r.status, 200, `check ${i + 1}: ${brief(r)}`);
    }
    assert.equal((await call("/me", { tok: token })).data.access?.freeChecksLeft, 0, "0 left after 3");
    const r4 = await call("/meals", { body: { day: DAY, text: "an apple" }, tok: token });
    assert.equal(r4.status, 402, `4th check: ${brief(r4)}`);
    const ideas = await call("/ideas", { body: { day: DAY }, tok: token });
    assert.equal(ideas.status, 402, `ideas: ${brief(ideas)}`);
  });
  await step("3 coach chats a day, then 429 with the limit reply", async () => {
    for (const [i, m] of ["What is a good high protein breakfast?", "How much water should I aim for?", "Any easy fiber ideas?"].entries()) {
      const r = await call("/coach", { body: { day: DAY, message: m, history: [] }, tok: token });
      assert.equal(r.status, 200, `chat ${i + 1}: ${brief(r)}`); assert.ok(r.data.reply, `chat ${i + 1} has a reply`);
    }
    const r4 = await call("/coach", { body: { day: DAY, message: "one more question?", history: [] }, tok: token });
    assert.equal(r4.status, 429, `4th chat: ${brief(r4)}`);
  });
  await step("Pro lock: free account can save foods to avoid but not likes or a note (403 pro)", async () => {
    const avoid = await call("/prefs", { method: "PUT", tok: token, body: { likes: [], avoid: ["Spicy food"], notes: "" } });
    assert.equal(avoid.status, 200, `avoid: ${brief(avoid)}`);
    const likes = await call("/prefs", { method: "PUT", tok: token, body: { likes: ["Eggs"], avoid: ["Spicy food"], notes: "" } });
    assert.equal(likes.status, 403, `likes: ${brief(likes)}`); assert.equal(likes.data.code, "pro");
    const note = await call("/prefs", { method: "PUT", tok: token, body: { likes: [], avoid: ["Spicy food"], notes: "Night shifts" } });
    assert.equal(note.status, 403, `note: ${brief(note)}`);
  });
  await step("Pro lock: Monday note gives a free account no full note", async () => {
    const r = await call("/insights/latest", { tok: token }); assert.equal(r.status, 200, brief(r));
    const n = r.data.insight;
    if (n) { assert.equal(n.locked, true, "a free note must be locked"); for (const k of ["win", "watch", "focus"]) assert.equal(n[k], undefined, `leaks ${k}`); }
  });

  await step("Forgot password: real email, code resets, old session signed out", async () => {
    const rq = await call("/auth/reset-request", { body: { email: EMAIL } }); assert.equal(rq.status, 200, brief(rq));
    console.log("RESET_REQUESTED for", EMAIL.split("@")[0], "at", new Date().toISOString());
    const enc = await waitForCode();
    const code = privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(enc, "base64")).toString().trim();
    assert.match(code, /^\d{6}$/, "decrypted code is 6 digits");
    const rs = await call("/auth/reset", { body: { email: EMAIL, code, password: PW2 } });
    assert.equal(rs.status, 200, `reset: ${brief(rs)}`);
    const old = token; token = rs.data.token;
    assert.equal((await call("/me", { tok: old })).status, 401, "old session still works after reset");
    assert.equal((await call("/auth/login", { body: { email: EMAIL, password: PW1 } })).status, 401, "old password still works");
    const li = await call("/auth/login", { body: { email: EMAIL, password: PW2 } }); assert.equal(li.status, 200, `new password: ${brief(li)}`);
    token = li.data.token;
    assert.equal((await call("/auth/reset", { body: { email: EMAIL, code, password: PW1 } })).status, 400, "a used code works twice");
  });
} finally {
  await step("delete the throwaway account", async () => {
    let r = await call("/account", { method: "DELETE", tok: token });
    if (r.status === 401) { // signed out by the reset: sign in with whichever password is current
      for (const pw of [PW2, PW1]) { const li = await call("/auth/login", { body: { email: EMAIL, password: pw } }); if (li.status === 200) { r = await call("/account", { method: "DELETE", tok: li.data.token }); break; } }
    }
    assert.ok(r.status >= 200 && r.status < 300, `delete: ${brief(r)}`);
    for (const pw of [PW1, PW2]) assert.equal((await call("/auth/login", { body: { email: EMAIL, password: pw } })).status, 401, "account still signs in after delete");
  });
  const failed = results.filter((r) => r[0] === "FAIL");
  console.log(`\nLIVE CHECK ${failed.length ? "FAIL" : "PASS"}: ${results.length - failed.length}/${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
}
