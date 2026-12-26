// Real Android check, free: runs against the debug app on an emulator in GitHub Actions
// (.github/workflows/sately-android-compile.yml, job "emulator"). It talks to the app's own web view
// through Android's debug bridge, so it sees exactly what a phone would draw.
// Checks: the app starts and stays up, the Welcome screen is drawn, the app knows it is on Android,
// the first setup step opens, there are no iPhone words on screen, and no JavaScript errors were raised.
// With QA_API set (the gate's local test server on the runner; requests for the live server are answered from it), it then signs up a throwaway
// account on that local server only and checks the Android findings of Dec 20 (L69, L70), all blocking:
// the phone's Back on setup step 2 goes to step 1 and keeps the app open; turning on reminders stays in Goodserving
// (no exact-alarm settings page); with the keyboard up, "Check it" (Describe a meal), "Look it up" (Type the
// barcode) and the Coach box with the text above it stay on screen; You and Progress scrolled to the end are clean.
// Usage: node emulator-check.mjs [out-dir]
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const APP = "com.erlanandco.goodserving";
const out = process.argv[2] || "android-check";
mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync("adb", a, { encoding: "utf8", maxBuffer: 64 << 20, timeout: 20000 }); // a stuck adb must not hang the job
const adbRaw = (...a) => execFileSync("adb", a, { maxBuffer: 64 << 20, timeout: 20000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Whose fault is a hang? On Dec 25 two runs said "the app's page stopped answering" while the emulator program itself had died.
// Both cases still fail; this only names the right one, with the computer's own reason (out of memory, a crash) when it gives one.
const host = (cmd) => { try { return execFileSync("sh", ["-c", cmd], { encoding: "utf8", timeout: 10000 }).trim(); } catch { return ""; } };
const whoDied = () => {
  const alive = host("pgrep -x 'qemu-system-.*' || pgrep '^qemu-system'"), devices = host("adb devices | sed 1d");
  if (alive && /\tdevice\b/.test(devices)) return `The emulator is still running, so look at the app (app process: ${pid() || "gone"}).`;
  const why = host("sudo -n dmesg | grep -iE 'out of memory|oom-kill|killed process|segfault|qemu' | tail -5");
  return `THE EMULATOR ${alive ? "IS RUNNING BUT DOES NOT ANSWER" : "DIED"}, not only the app's page. adb devices: ${devices || "none"}. Memory: ${host("free -m | sed -n 2p")}. Computer's log: ${why || "nothing about it"}`;
};
const fail = (msg) => { console.error(`FAIL: ${msg}`); console.error(whoDied()); setTimeout(() => process.exit(1), 30000).unref(); try { writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d", "-t", "3000")); shot("failed"); } catch {} process.exit(1); };
const shot = (name) => writeFileSync(`${out}/${name}.png`, adbRaw("exec-out", "screencap", "-p"));
const pid = () => { try { return adb("shell", "pidof", APP).trim(); } catch { return ""; } };

adb("logcat", "-c");
// A slow runner can bring up "System UI isn't responding", which sits on top of Goodserving and takes the next Back press.
try { adb("shell", "settings", "put", "global", "hide_error_dialogs", "1"); } catch {}
// Nothing may leave the phone during the check (Codex review, PR 145): airplane mode before the app starts.
// The app's own pages are served from inside the app, and with QA_API the check answers its server calls itself.
try { adb("shell", "cmd", "connectivity", "airplane-mode", "enable"); } catch { adb("shell", "settings", "put", "global", "airplane_mode_on", "1"); }
adb("shell", "svc", "wifi", "disable"); adb("shell", "svc", "data", "disable");
// A person opens Goodserving from a Home Screen that has finished loading. Seconds after a cold boot this emulator is still
// starting its own launcher (it even froze once, Dec 22), so wait for the launcher to have the focus first, up to 90 s.
const front = () => { try { return (adb("shell", "dumpsys", "window").match(/mCurrentFocus=.*/) || [""])[0]; } catch { return "?"; } };
// The launcher can freeze while it starts, before the setting above is in place. Its "isn't responding" window also has "launcher"
// in its name, so it was taken for the Home Screen (4cb9b56, Dec 22) and later covered Goodserving. Close that launcher; it starts again.
// Only the launcher's window is cleared: if Goodserving itself stops responding, the check still fails.
let home = 0;
for (let w = front(); home < 90 && !(/launcher/i.test(w) && !/Not Responding/i.test(w)); w = front()) {
  const frozen = w.match(/Application Not Responding: (\S*launcher)/i)?.[1];
  if (frozen) { console.log(`The Home Screen froze while starting; restarting it (${frozen})`); try { adb("shell", "am", "force-stop", frozen); adb("shell", "input", "keyevent", "KEYCODE_HOME"); } catch {} }
  await sleep(1000); home++;
}
console.log(`Home Screen ready after ${home} s (${front()})`);
adb("shell", "am", "start", "-W", "-n", `${APP}/.MainActivity`);
const opened = Date.now();
let p = "";
for (let i = 0; i < 30 && !p; i++) { await sleep(1000); p = pid(); }
if (!p) fail("the app did not start");

// The web view's debug socket (debug builds only). The socket carries its app's process number: on this system image
// Google's search app opens one too, and taking the first one listed asked that app for a page it doesn't have
// ("[]" for 106 s on 40a9917, Dec 22, while Goodserving's own page was already running in the log).
const socket = () => { const own = `webview_devtools_remote_${pid() || p}`; return new RegExp(`@${own}(?!\\d)`).test(adb("shell", "cat", "/proc/net/unix")) ? own : ""; };
let sock = "";
for (let i = 0; i < 40 && !sock; i++) {
  sock = socket();
  if (!sock) await sleep(1000);
}
if (!sock) fail("Goodserving's web view never opened its debug socket");
adb("forward", "tcp:9222", `localabstract:${sock}`);
let page, seen = "no answer";
// Up to 90 s: a cold-booted CI emulator can be slow to show the page (one of two runs on 5f64015 timed out at 30 s while
// the other passed). Every 15 s the devtools socket is looked up again, in case the web view process restarted.
for (let i = 0; i < 90 && !page; i++) {
  try { const all = await (await fetch("http://127.0.0.1:9222/json")).json(); seen = JSON.stringify(all.map((x) => [x.type, x.url])); page = all.find((x) => x.type === "page" && x.webSocketDebuggerUrl); } catch {}
  if (!page && i % 15 === 14) {
    const s2 = socket();
    if (s2 && s2 !== sock) { sock = s2; adb("forward", "tcp:9222", `localabstract:${sock}`); }
  }
  if (!page) await sleep(1000);
}
// Say why, in the log itself: is it Goodserving that is stuck, or the emulator around it?
if (!page) fail(`no page in the web view (${Math.round((Date.now() - opened) / 1000)} s after opening; app process: ${p} then, ${pid() || "gone"} now; web view says: ${seen}; in front: ${front()})\n${adb("logcat", "-d", "-t", "6000").split("\n").filter((l) => /ANR|not responding|FATAL|lowmemory|Killing|am_kill|erlenco|Capacitor|chromium|WebView/i.test(l)).slice(-60).join("\n")}`);
console.log(`The page came up ${Math.round((Date.now() - opened) / 1000)} s after opening Goodserving`);

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("web view socket")); });
// A closed connection means the app's page went away (crashed, killed or replaced): say so instead of hanging.
ws.onclose = () => fail(`the connection to the app's page closed (page crashed, app killed or page replaced). App process: ${pid() || "gone"}; top: ${(() => { try { return (adb("shell", "dumpsys", "activity", "activities").match(/ResumedActivity[^\n]*/) || [""])[0]; } catch { return "?"; } })()}`);
let id = 0; const waiting = new Map(); const errors = []; const outside = []; let route = () => {};
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === "Fetch.requestPaused") route(m.params);
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || "error");
};
let stage = "start"; // the last step reached, for a hang report
const send = (method, params = {}) => new Promise((res) => {
  const n = ++id; waiting.set(n, res); ws.send(JSON.stringify({ id: n, method, params }));
  // A page that stops answering (a dialog, a stuck request) fails the check with where it stopped.
  setTimeout(() => { if (waiting.has(n)) fail(`the app's page stopped answering at "${stage}" (${method})`); }, 45000).unref();
});
const js = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "evaluate failed");
  return r.result?.result?.value;
};
const until = async (what, expression, ms = 30000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await js(expression)) return; } catch {} await sleep(500); }
  fail(`${what} (waited ${ms / 1000} s). Open sheet: ${String(await js("(e=>e&&!e.hidden?e.innerText:'none')(document.querySelector('#sheet'))").catch(() => "?")).slice(0, 300)}. On screen: ${String(await js("document.body.innerText").catch(() => "")).slice(0, 400)}`);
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

const API = process.env.QA_API || "";
if (API) {
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/api$/.test(API)) fail(`QA_API must be the local test server on this computer, got ${API}`);
  await send("Page.enable");
  // Android won't let the app call a plain-http server, so the app keeps its real settings and this check answers
  // every request for the live server from the local test server instead. Nothing reaches the live server:
  // requests are held before they leave the phone. Anything else that would leave the phone is refused.
  const LIVE = new URL(await js("window.APP_CONFIG.api")).origin;
  const LOCAL = API.replace(/\/api$/, "");
  let auth = ""; // the throwaway account's sign-in on the local test server
  route = async ({ requestId, request }) => {
    const u = new URL(request.url);
    if (u.origin === LIVE) auth = Object.entries(request.headers).find(([k]) => k.toLowerCase() === "authorization")?.[1] || auth;
    if (u.origin !== LIVE) {
      if (u.hostname === "localhost" && u.protocol === "https:") return send("Fetch.continueRequest", { requestId });
      outside.push(u.hostname); return send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
    }
    try {
      const r = await fetch(LOCAL + u.pathname + u.search, { method: request.method, headers: request.headers, body: request.postData, redirect: "manual" });
      const body = Buffer.from(await r.arrayBuffer()).toString("base64");
      const responseHeaders = [...r.headers].filter(([k]) => !/^(content-encoding|transfer-encoding|connection)$/i.test(k)).map(([name, value]) => ({ name, value }));
      await send("Fetch.fulfillRequest", { requestId, responseCode: r.status, responseHeaders, body });
    } catch (e) { await send("Fetch.failRequest", { requestId, errorReason: "ConnectionRefused" }); }
  };
  await send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
  try { adb("shell", "pm", "grant", APP, "android.permission.POST_NOTIFICATIONS"); } catch {}
  await send("Page.reload", { ignoreCache: true });
  await sleep(1500);
  await until("the Welcome screen was not drawn after pointing the app at the test server", `document.body.innerText.includes("Get started")`, 60000);
  await sleep(2500);
  // getClientRects, not offsetParent: a position:fixed button (the + button) has no offsetParent even when it shows.
  const click = (sel, re) => js(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.getClientRects().length&&${re ? `${re}.test(e.textContent)` : "true"}); if(!b) return false; b.click(); return true;})()`);
  const fill = (sel, v) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.value=${JSON.stringify(v)}; e.dispatchEvent(new Event("input",{bubbles:true})); e.dispatchEvent(new Event("change",{bubbles:true})); return true;})()`);
  const step = () => js(`Number(document.querySelector('.steps[aria-label=Setup]')?.getAttribute('aria-valuenow')||0)`);
  const top = () => { const d = adb("shell", "dumpsys", "activity", "activities"); return ((d.match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*/) || [""])[0]); };
  stage = "sign-up";
  await click("button", "/get started/i");
  await until("the sign-up form did not open", `!!document.querySelector('input[type=email]')`, 20000);
  const n = Date.now();
  await js(`(()=>{for(const e of document.querySelectorAll('input')){if(!e.offsetParent)continue;const v=e.type==='email'?'android-${n}@example.test':e.type==='password'?'Qa-only-${n}!':'Robin';e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
  await click("button", "/create account/i");
  await sleep(3000);
  const err = await js(`document.querySelector('#err')?.textContent||''`);
  if (err) fail(`sign-up on the test server failed: ${err}`);
  await until("setup step 1 did not open after sign-up", `document.querySelector('.steps[aria-label=Setup]')?.getAttribute('aria-valuenow')==='1'`, 30000);
  await js(`(()=>{const s=document.querySelector('#medication'); s.value=s.options[1].value; s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await click("button.big");
  await until("setup step 2 did not open", `document.querySelector('.steps[aria-label=Setup]')?.getAttribute('aria-valuenow')==='2'`, 20000);
  await sleep(800);
  stage = "Back on step 2";
  // If a field took focus, Android's first Back only puts the keyboard away (system behaviour), so close it first.
  // It can open late on a busy runner, so look for 3 s before deciding there is none.
  const kbUp = () => /mInputShown=true/.test(adb("shell", "dumpsys", "input_method"));
  let kb = false; for (let i = 0; i < 6 && !kb; i++) { await sleep(500); kb = kbUp(); }
  if (kb) { adb("shell", "input", "keyevent", "4"); for (let i = 0; i < 10 && kbUp(); i++) await sleep(500); await sleep(500); }
  if ((await step()) !== 2) fail(`putting the keyboard away on setup step 2 changed the step to ${await step()}`);
  // Count the presses that reach Goodserving, so a failure says whether the phone or the app lost the press.
  await js(`(()=>{window.__backs=0; Capacitor.Plugins.App.addListener('backButton',()=>{window.__backs++;});})()`);
  const focus = () => (adb("shell", "dumpsys", "window").match(/mCurrentFocus=[^\n]*/) || ["no focused window"])[0].trim();
  let on = focus(); for (let i = 0; i < 20 && !/com\.erlanandco\.goodserving/.test(on); i++) { await sleep(500); on = focus(); }
  if (!/com\.erlanandco\.goodserving/.test(on)) fail(`Goodserving was not the focused window before Back (${on})`);
  await sleep(500);
  adb("shell", "input", "keyevent", "4"); // the phone's Back
  for (let i = 0; i < 16 && (await step()) !== 1; i++) await sleep(500); // a slow runner may take a few seconds to deliver it
  if (pid() !== p || !/com\.erlanandco\.goodserving/.test(top())) fail(`the phone's Back on setup step 2 left the app (top: ${top()})`);
  if ((await step()) !== 1) fail(`the phone's Back on setup step 2 went to step ${await step()}, not step 1 (keyboard before: ${kb ? "up, closed first" : "down"}; now: ${kbUp() ? "up" : "down"}; presses that reached Goodserving: ${await js("window.__backs")}; focused now: ${focus()})\n${adb("logcat", "-d", "-t", "4000").split("\n").filter((l) => /ANR|not responding|Back(Event|Handler|Callback|Invoked)|InputDispatcher|keycode.?4|KEYCODE_BACK/i.test(l)).slice(-25).join("\n")}`);
  shot("3-back-to-step-1");
  await click("button.big");
  await until("setup step 2 did not open again", `document.querySelector('.steps[aria-label=Setup]')?.getAttribute('aria-valuenow')==='2'`, 20000);
  await fill("#weight", "212"); await fill("#goalWeight", "170");
  await click("button.big");
  await until("setup step 3 did not open", `document.querySelector('.steps[aria-label=Setup]')?.getAttribute('aria-valuenow')==='3'`, 20000);
  await click("button.big");
  await until("setup step 4 (reminders) did not open", `!!document.querySelector('#allow')`, 20000);
  stage = "turn on reminders";
  await click("#allow");
  await sleep(4000);
  if (pid() !== p || !/com\.erlanandco\.goodserving/.test(top()) || /settings/i.test(top())) fail(`turning on reminders left Goodserving (top: ${top()})`);
  stage = "waiting for Today";
  await until("Today did not open after setup", `!document.querySelector('#tabs').hidden`, 30000);
  await sleep(2000);
  shot("4-today");

  // From 1.1.0 describing a meal and chatting are Pro, so give this account Pro in the stand-in store (local only).
  stage = "make the account Pro";
  if (!auth) fail("the app never called the test server signed in");
  const me = async (q = "") => (await fetch(`${API}/me${q}`, { headers: { authorization: auth } })).json();
  const who = await me();
  await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: who.id ?? who.userId ?? who.user?.id }) });
  if (!(await me("?refresh=1")).access?.subscribed) fail("the stand-in subscription did not take");
  await send("Page.reload", { ignoreCache: true });
  await sleep(1500);
  await until("Today did not open again as Pro", `!!document.querySelector('#tabs') && !document.querySelector('#tabs').hidden`, 60000);
  await sleep(2500);

  // A real touch, so Android opens the on-screen keyboard as it would for a finger.
  const tap = async (sel) => {
    const r = await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:"center"}); const b=e.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2};})()`);
    if (!r) fail(`${sel} is not on the screen`);
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x, y: r.y }] });
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const keyboardUp = () => /mInputShown=true/.test(adb("shell", "dumpsys", "input_method"));
  const onScreen = (sel) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e||!e.offsetParent) return "missing"; const r=e.getBoundingClientRect(), v=visualViewport; return (r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1)?"ok":"top "+Math.round(r.top)+" bottom "+Math.round(r.bottom)+" visible "+Math.round(v.offsetTop)+"-"+Math.round(v.offsetTop+v.height);})()`);
  const typeIn = async (what, field, mustSee, png) => {
    await tap(field);
    let up = false; for (let i = 0; i < 10 && !up; i++) { await sleep(500); up = keyboardUp(); }
    if (!up) fail(`${what}: the keyboard did not open`);
    await sleep(1500); // the sheet or box settles
    shot(png);
    for (const [label, sel] of mustSee) { const r = await onScreen(sel); if (r !== "ok") fail(`${what}: with the keyboard up, ${label} is not fully on screen (${r})`); }
    adb("shell", "input", "keyevent", "111"); // put the keyboard away (Escape); Back would close the sheet
    await sleep(800);
    if (keyboardUp()) { adb("shell", "input", "keyevent", "4"); await sleep(800); }
  };
  const closeSheets = async () => { for (let i = 0; i < 3; i++) { if (await js(`document.querySelector('#sheet').hidden`)) return; await click("#sheet [data-close]"); await sleep(700); } };

  stage = "Describe a meal";
  const openLog = async (row) => { // the runner is slow, so wait for each thing instead of a fixed time
    await until("the + button is not showing", `document.querySelector('#fab-log').classList.contains('in')`, 15000);
    if (!(await click("#fab-log"))) fail("the + button could not be tapped");
    await until("Log a meal did not open", `(e=>!!e&&!!e.offsetParent)(document.querySelector('#sheet button${row}'))`, 15000);
    await sleep(600); await click(`#sheet button${row}`);
  };
  await openLog("#desc");
  await until("Describe a meal gave neither the AI question nor its box", `!!document.querySelector('#sheet #aiyes, #sheet textarea#desc')`, 20000);
  if (await js(`!!document.querySelector('#sheet #aiyes')`)) { await sleep(600); await click("#sheet #aiyes"); }
  await until("Describe a meal did not open", `!!document.querySelector('#sheet textarea#desc')`, 20000);
  await typeIn("Describe a meal", "#sheet textarea#desc", [["the Check it button", "#sheet #send"], ["the box", "#sheet textarea#desc"]], "5-describe-keyboard");
  await closeSheets();

  stage = "Type the barcode";
  await openLog("#bar"); await sleep(2500);
  // Google, Dec 24: our own reason comes before Android's camera question, once.
  await until("Scan a barcode did not say why it needs the camera first", `!!document.querySelector('#sheet #why-go')`, 15000);
  await click("#sheet #why-go"); await sleep(2500);
  // On the emulator the scanner opens the camera; the phone's Back cancels it and the app offers Type the barcode.
  if (!(await js(`!!document.querySelector('#sheet #bc')`))) { adb("shell", "input", "keyevent", "4"); await sleep(2500); }
  await until("Type the barcode did not open (scan, then Back to cancel)", `!!document.querySelector('#sheet #bc')`, 15000);
  await typeIn("Type the barcode", "#sheet #bc", [["the Look it up button", "#sheet #bc-go"], ["the barcode box", "#sheet #bc"]], "6-barcode-keyboard");
  await closeSheets();

  stage = "Coach";
  await click('#tabs [data-tab="coach"]'); await sleep(2000);
  await until("the Coach box is not there", `!!document.querySelector('#cmsg')`, 20000);
  // A real conversation first, so "the latest message stays on screen" is tested, not the page heading.
  const before = await js(`document.querySelectorAll('#screen .chat > *').length`);
  await js(`(()=>{const t=document.querySelector('#cmsg'); t.value='I had a greek yogurt'; t.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#cmp').requestSubmit();})()`);
  await sleep(1500);
  if (await js(`!!document.querySelector('#aiyes')`)) { await click("#aiyes"); await sleep(1500); }
  await until("Coach did not answer (test server stand-in)", `document.querySelectorAll('#screen .chat > *').length >= ${before} + 2`, 30000);
  await sleep(1500);
  await typeIn("Coach", "#cmsg", [["the Coach box", "#cmsg"], ["the latest Coach message", "#screen .chat > :last-child"]], "7-coach-keyboard");
  // L71 and L78: scroll You and Progress to the end with a finger. The space between the logo and the tab bar must be plain water:
  // no stale copies of rows (WebView 133), no box in another colour (his Samsung photo, Dec 23). Pictures go in the log as text,
  // because artifacts can't be opened from the cloud sessions.
  // Not Today: swiping its moving sea hangs an emulator without a GPU (adb timed out, Dec 23); sately6-android.spec.ts covers its end.
  for (const t of ["settings", "progress"]) {
    stage = `scroll ${t} to the end`;
    await click(`#tabs [data-tab="${t}"]`); await sleep(2500);
    for (let i = 0; i < 3; i++) { adb("shell", "input", "swipe", "540", "1700", "540", "500", "250"); await sleep(400); }
    for (let i = 0; i < 2; i++) { adb("shell", "input", "swipe", "540", "700", "540", "1700", "250"); await sleep(400); }
    for (let i = 0; i < 12; i++) { adb("shell", "input", "swipe", "540", "1700", "540", "500", "200"); await sleep(300); }
    await sleep(2000);
    if (!(await js(`scrollY + innerHeight >= document.documentElement.scrollHeight - 3`))) fail(`${t} did not scroll to its end`);
    const png = adbRaw("exec-out", "screencap", "-p"); writeFileSync(`${out}/8-${t}-end.png`, png);
    const r = await js(`(async()=>{const img=new Image(); img.src="data:image/png;base64,${png.toString("base64")}"; await img.decode();
      const k=devicePixelRatio, c=document.createElement("canvas"); c.width=img.width; c.height=img.height; const x=c.getContext("2d"); x.drawImage(img,0,0);
      const s=document.createElement("canvas"); s.width=360; s.height=Math.round(360*img.height/img.width); s.getContext("2d").drawImage(img,0,0,s.width,s.height);
      const foot=document.querySelector(".tab-foot .wordmark, .you-foot"), bar=document.querySelector("#tabs");
      const pad=${Number((adb("shell", "dumpsys", "window", "displays").match(/statusBars[^\n]*?frame=\[0,0\]\[\d+,(\d+)\]/) || [])[1] || 0)}, inner=innerHeight*k, top0=inner+pad<=img.height+2?pad:0;
      const a=Math.round(foot.getBoundingClientRect().bottom*k+top0)+10, b=Math.round(bar.getBoundingClientRect().top*k+top0)-60; let worst=0, at=0;
      for(let y=a;y<b;y+=2){const d=x.getImageData(0,y,img.width,1).data; for(let i=0;i<img.width;i+=3) for(let j=0;j<3;j++){const g=Math.abs(d[i*4+j]-d[j]); if(g>worst){worst=g;at=y}}}
      return {a,b,worst,at,top0,ua:navigator.userAgent.match(/Chrome.\d+/)?.[0],jpg:s.toDataURL("image/jpeg",.7).split(",")[1]};})()`);
    console.log(`${t} end: ${JSON.stringify({ ...r, jpg: undefined })}\n==JPG ${t}-end BEGIN==\n${r.jpg.match(/.{1,3000}/g).join("\n")}\n==JPG END==`);
    if (r.b - r.a > 20 && r.worst > 14) fail(`${t}: something is drawn between the logo and the tab bar (row ${r.at}, difference ${r.worst})`);
  }
  if (outside.length) console.log(`refused requests that would have left the phone: ${[...new Set(outside)].join(", ")}`);
  console.log("Android findings checks passed: Back steps back, reminders stay in Goodserving, keyboard leaves Check it, Look it up and the Coach box on screen.");
}

if (pid() !== p) fail("the app restarted or closed during the check");
const log = adb("logcat", "-d", "-t", "3000");
writeFileSync(`${out}/logcat.txt`, log);
if (/FATAL EXCEPTION[\s\S]{0,400}com\.erlanandco\.goodserving/.test(log)) fail("the app crashed (see logcat.txt)");
if (errors.length) fail(`JavaScript errors: ${errors.slice(0, 5).join(" | ")}`);
console.log("Android check passed: starts, Welcome drawn, first step opens, no iPhone words, no errors.");
ws.close();
process.exit(0);
