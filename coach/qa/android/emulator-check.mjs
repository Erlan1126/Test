// Real Android check, free: runs against the debug app on an emulator in GitHub Actions
// (.github/workflows/sately-android-compile.yml, job "emulator"). It talks to the app's own web view
// through Android's debug bridge, so it sees exactly what a phone would draw.
// Checks: the app starts and stays up, the Welcome screen is drawn, the app knows it is on Android,
// the first setup step opens, there are no iPhone words on screen, and no JavaScript errors were raised.
// Usage: node emulator-check.mjs [out-dir]
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const APP = "com.erlenco.sately";
const out = process.argv[2] || "android-check";
mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync("adb", a, { encoding: "utf8", maxBuffer: 64 << 20 });
const adbRaw = (...a) => execFileSync("adb", a, { maxBuffer: 64 << 20 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg) => { console.error(`FAIL: ${msg}`); try { writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d", "-t", "3000")); shot("failed"); } catch {} process.exit(1); };
const shot = (name) => writeFileSync(`${out}/${name}.png`, adbRaw("exec-out", "screencap", "-p"));
const pid = () => { try { return adb("shell", "pidof", APP).trim(); } catch { return ""; } };

adb("logcat", "-c");
adb("shell", "am", "start", "-W", "-n", `${APP}/.MainActivity`);
let p = "";
for (let i = 0; i < 30 && !p; i++) { await sleep(1000); p = pid(); }
if (!p) fail("the app did not start");

// The web view's debug socket (debug builds only).
let sock = "";
for (let i = 0; i < 40 && !sock; i++) {
  sock = (adb("shell", "cat", "/proc/net/unix").match(/webview_devtools_remote_\d+/) || [])[0] || "";
  if (!sock) await sleep(1000);
}
if (!sock) fail("the web view never opened its debug socket");
adb("forward", "tcp:9222", `localabstract:${sock}`);
let page;
// Up to 90 s: a cold-booted CI emulator can be slow to show the page (one of two runs on 5f64015 timed out at 30 s while
// the other passed). Every 15 s the devtools socket is looked up again, in case the web view process restarted.
for (let i = 0; i < 90 && !page; i++) {
  try { page = (await (await fetch("http://127.0.0.1:9222/json")).json()).find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {}
  if (!page && i % 15 === 14) {
    const s2 = (adb("shell", "cat", "/proc/net/unix").match(/webview_devtools_remote_\d+/) || [])[0] || "";
    if (s2 && s2 !== sock) { sock = s2; adb("forward", "tcp:9222", `localabstract:${sock}`); }
  }
  if (!page) await sleep(1000);
}
if (!page) fail("no page in the web view");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("web view socket")); });
let id = 0; const waiting = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || "error");
};
const send = (method, params = {}) => new Promise((res) => { const n = ++id; waiting.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "evaluate failed");
  return r.result?.result?.value;
};
const until = async (what, expression, ms = 30000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await js(expression)) return; } catch {} await sleep(500); }
  fail(`${what} (waited ${ms / 1000} s). On screen: ${String(await js("document.body.innerText").catch(() => "")).slice(0, 400)}`);
};
await send("Runtime.enable");

await until("the Welcome screen was not drawn", `document.body.innerText.includes("Get started")`, 60000);
await sleep(2500); // the logo reveal
shot("1-welcome");
const platform = await js("window.Capacitor && window.Capacitor.getPlatform()");
if (platform !== "android") fail(`the app thinks it is on "${platform}", not android`);
const plugins = await js("Object.keys((window.Capacitor && window.Capacitor.Plugins) || {}).join(',')");
console.log(`platform ${platform}; web view ${await js("navigator.userAgent")}`);
console.log(`plugins: ${plugins}`);
// Nothing is cut off sideways, and text fields would not zoom (16 px or more is an iPhone rule, kept on Android too).
if (await js("document.documentElement.scrollWidth > innerWidth + 1")) fail("the Welcome screen scrolls sideways");

await js(`[...document.querySelectorAll("button")].find((b) => /get started/i.test(b.textContent)).click()`);
await until("the first setup step did not open", `!document.body.innerText.includes("I already have an account")`, 20000);
await sleep(1200);
shot("2-get-started");
const text = String(await js("document.body.innerText"));
for (const word of ["Apple", "iPhone", "App Store", "TestFlight"]) if (text.includes(word)) fail(`"${word}" is on an Android screen: ${text.slice(0, 300)}`);

if (pid() !== p) fail("the app restarted or closed during the check");
const log = adb("logcat", "-d", "-t", "3000");
writeFileSync(`${out}/logcat.txt`, log);
if (/FATAL EXCEPTION[\s\S]{0,400}com\.erlenco\.sately/.test(log)) fail("the app crashed (see logcat.txt)");
if (errors.length) fail(`JavaScript errors: ${errors.slice(0, 5).join(" | ")}`);
console.log("Android check passed: starts, Welcome drawn, first step opens, no iPhone words, no errors.");
ws.close();
process.exit(0);
