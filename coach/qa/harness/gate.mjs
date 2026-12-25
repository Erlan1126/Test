// The whole release gate in one command (`npm run gate`), the same locally and in CI:
// stand-ins + real server on a throwaway database, then the API suite, then every Playwright project.
// Exit code 0 means the build may go to TestFlight. Anything else blocks it.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PORTS } from "./stubs.mjs";

const here = fileURLToPath(new URL("..", import.meta.url));
const procs = [];
const start = (args) => { const p = spawn("node", args, { cwd: here, stdio: "inherit", env: process.env }); procs.push(p); return p; };
const run = (cmd, args, env = {}) => new Promise((ok) => spawn(cmd, args, { cwd: here, stdio: "inherit", env: { ...process.env, QA_REUSE: "1", ...env } }).on("exit", (c) => ok(c ?? 1)));
const up = async (url, ms) => { const t = Date.now(); while (Date.now() - t < ms) { try { if ((await fetch(url)).ok) return; } catch {} await new Promise((r) => setTimeout(r, 1000)); } throw new Error(`${url} never came up`); };
const stop = () => procs.forEach((p) => p.kill("SIGTERM"));
process.on("SIGINT", () => { stop(); process.exit(130); });

let code = 1;
// A server left over from another folder or branch would be tested in place of this one, and everything could look green
// (it happened on Dec 24 2026: L88). So the gate starts only on free ports.
for (const [name, port] of [["stand-ins", PORTS.stub], ["server", PORTS.server], ["app", PORTS.app ?? 5173]]) {
  const busy = await fetch(`http://127.0.0.1:${port}/`).then(() => true, (e) => e.cause?.code !== "ECONNREFUSED");
  if (busy) { console.error(`GATE NOT RUN: something already answers on port ${port} (${name}). Stop it first, or the wrong code gets tested.`); process.exit(1); }
}
try {
  start(["harness/stubs.mjs"]);
  start(["harness/server.mjs"]);
  await up(`http://127.0.0.1:${PORTS.stub}/health`, 30_000);
  await up(`http://127.0.0.1:${PORTS.server}/privacy`, 300_000);
  const api = await run("node", ["--test", "--test-concurrency=1", "--experimental-strip-types", "api/server.test.mjs", "api/backup.test.mjs", "api/settings.test.mjs", "api/common-foods.test.mjs", "api/lessons.test.mjs", "api/claims.test.mjs", "api/live-rules.test.mjs", "api/coach.test.mjs", "api/reset.test.mjs", "api/apple-link.test.mjs", "api/apple-break.test.mjs", "api/google.test.mjs", "api/account-changes.test.mjs", "api/account-break.test.mjs", "api/account-keeps.test.mjs", "api/pro.test.mjs", "api/scoreboard.test.mjs", "api/limits.test.mjs", "api/review.test.mjs", "api/sources.test.mjs", "api/safety-words.test.mjs", "api/monday-note.test.mjs", "api/privacy-choices.test.mjs", "api/launch-page.test.mjs"]);
  const store = await run("node", ["--test", "store/binary.test.mjs", "store/build-cost.test.mjs", "store/update.test.mjs"]);
  const listing = await run("node", ["--test", "store/listing.test.mjs"]);
  const e2e = await run("npx", ["playwright", "test", ...process.argv.slice(2)]);
  code = api || store || e2e || (process.env.QA_STORE_SUBMIT ? listing : 0);
  console.log(`\nSately release gate: API ${api ? "FAILED" : "passed"}, App Store review ${store ? "FAILED" : "passed"}, app ${e2e ? "FAILED" : "passed"}, App Store listing ${listing ? (process.env.QA_STORE_SUBMIT ? "FAILED" : "needs fixes before submission") : "ready"}. ${code ? "Blocked: do not ship." : "Clear to ship."}`);
} catch (e) { console.error(e); } finally { stop(); }
process.exit(code);
