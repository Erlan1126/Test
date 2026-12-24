// Live check of what anyone can see, after a server update: no account, no AI, nothing is written.
import assert from "node:assert/strict";
const SITE = "https://sately.vercel.app";
let failed = 0;
const step = async (name, fn) => { try { console.log("PASS", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("FAIL", name, "-", String(e.message).slice(0, 300)); } };
const get = (p, o = {}) => fetch(p.startsWith("https:") ? p : SITE + p, { ...o, headers: { "user-agent": "goodserving-qa-live-check", "content-type": "application/json", ...o.headers }, signal: AbortSignal.timeout(30_000) });
const text = async (p) => { const r = await get(p); assert.equal(r.status, 200, `${p} ${r.status}`); return (await r.text()).replace(/<!-- -->/g, "").replace(/&#x27;|&apos;/g, "'"); };
for (const p of ["/", "/privacy", "/terms", "/support", "/delete-account"]) await step(`page ${p}`, async () => { await text(p); });
for (const site of ["https://goodserving.app", "https://sately.app", SITE]) {
  await step(`health on ${site}`, async () => { const r = await get(`${site}/api/health`); const d = await r.json(); assert.ok(r.status === 200 && d.ok, JSON.stringify(d.checks)); });
  await step(`privacy page on ${site} has the new words and date`, async () => {
    const t = await text(`${site}/privacy`);
    for (const w of ["December 24, 2026", "We delete them after about 30 days", "If you report a Coach answer"]) assert.ok(t.includes(w), `missing: ${w}`);
  });
}
await step("the app's API asks for a log-in", async () => { const r = await get("/api/me"); assert.equal(r.status, 401); });
await step("a report without a log-in is refused", async () => { const r = await get("/api/feedback", { method: "POST", body: JSON.stringify({ kind: "answer", text: "x", reason: "other" }) }); assert.equal(r.status, 401); });
await step("a broken Apple sign-in is refused, not a crash", async () => { const r = await get("/api/auth/apple", { method: "POST", body: JSON.stringify({ identityToken: "a.b.c" }) }); assert.ok([400, 401].includes(r.status), `status ${r.status}`); return r.status; });
console.log(`\nPUBLIC LIVE CHECK ${failed ? `FAIL: ${failed} failed` : "PASS"}`);
process.exit(failed ? 1 : 0);
