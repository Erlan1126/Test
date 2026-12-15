// iPhone Simulator check: the real iOS WebKit engine at real iPhone text sizes (Dynamic Type).
// Desktop Chromium can't see iPhone-only bugs like "the app zooms in and I can't get back" (Dec 12):
// the app's text follows the iPhone text size (-apple-system-body), and iOS zooms in on any field
// whose text is under 16 px. Automated taps don't make iOS zoom, so this checks the cause on the real
// engine: every field's real text size at the smallest, default and largest iPhone text sizes, plus
// sideways scrolling and page zoom. A self-test puts the old bug back and must see it flagged.
// Drives Mobile Safari in the iOS Simulator through Apple's safaridriver (WebDriver); Safari's
// engine and text sizing are the ones the app's web view uses.
//
// Needs macOS with Xcode, `safaridriver --enable`, safaridriver on :4444, and the gate's stand-ins +
// local server running with QA_INJECT_SHIM=1 (see .github/workflows/sately-gate.yml, job "iphone").
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const WD = process.env.QA_WEBDRIVER || "http://127.0.0.1:4444";
const APP = "http://localhost:5173/";
const API = `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
const OUT = new URL("../results/iphone/", import.meta.url);
mkdirSync(OUT, { recursive: true });
// Smallest text (where the zoom bug lived), the default, and the largest accessibility size.
const SIZES = (process.env.QA_IOS_SIZES || "extra-small,large,accessibility-extra-extra-extra-large").split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Every simulator command has a time limit: a stuck simctl must fail the check, never hang the gate.
const simctl = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", timeout: 240_000 });

function pickDevices() {
  const all = Object.entries(JSON.parse(simctl("list", "devices", "available", "-j")).devices)
    .filter(([rt]) => /iOS/.test(rt)).flatMap(([rt, ds]) => ds.map((d) => ({ ...d, rt })))
    .filter((d) => /^iPhone/.test(d.name));
  if (!all.length) throw new Error("no iPhone simulators on this machine");
  const ver = (rt) => rt.match(/iOS-(\d+)-(\d+)/)?.slice(1).map(Number) ?? [0, 0];
  // Use the newest runtime the selected Xcode's own SDK supports (Xcode 16.x -> iOS 18.x): driving a newer
  // runtime with older tools stalled the check (Dec 12, lesson L19). QA_IOS_RUNTIME="26" overrides.
  let sdk = process.env.QA_IOS_RUNTIME;
  if (!sdk) { try { sdk = execFileSync("xcrun", ["--sdk", "iphonesimulator", "--show-sdk-version"], { encoding: "utf8", timeout: 60_000 }).trim().split(".")[0]; } catch {} }
  const ok = all.filter((d) => !sdk || ver(d.rt)[0] === Number(sdk));
  if (ok.length) all.splice(0, all.length, ...ok);
  const newest = all.map((d) => ver(d.rt)).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0].join("-");
  const cur = all.filter((d) => d.rt.includes(`iOS-${newest}`));
  // The smallest screen there is (SE / 16e / mini) and the biggest (Pro Max / Plus).
  const small = cur.find((d) => /SE|16e|mini/.test(d.name)) || cur.find((d) => !/Plus|Max|Pro/.test(d.name)) || cur[0];
  const big = cur.find((d) => /Pro Max/.test(d.name)) || cur.find((d) => /Plus/.test(d.name));
  // One phone by default: the smallest screen is where fields and wide content break first, and every extra
  // simulator boot is another chance for the Mac runner to stall (Dec 12: the second boot hung twice).
  return (process.env.QA_IOS_BOTH ? [small, big] : [small]).filter(Boolean);
}

async function wd(method, path, body) {
  const r = await fetch(WD + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(90_000) })
    .catch((e) => { throw new Error(`WebDriver ${method} ${path}: no answer (${e.name})`); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`WebDriver ${method} ${path}: ${r.status} ${JSON.stringify(j.value ?? j).slice(0, 400)}`);
  return j.value;
}
const session = (udid) => wd("POST", "/session", { capabilities: { alwaysMatch: {
  browserName: "safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": udid } } });

async function api(path, { method, body, token } = {}) {
  const r = await fetch(API + path, { method: method || (body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(j)}`);
  return j;
}
async function newUser() {
  const s = await api("/auth/signup", { body: { email: `iphone-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.com`, password: "correct horse 42", name: "Maria" } });
  await api("/me", { method: "PUT", token: s.token, body: { name: "Maria", medication: "Zepbound", proteinGoal: 110, fiberGoal: 25, waterGoal: 64, goalWeight: 170 } });
  await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: s.userId }) }); // no paywall in the way
  return s;
}

// Runs in Safari: what a person on this phone would hit.
const AUDIT = `
  const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const fields = [...document.querySelectorAll("input, select, textarea")].filter((el) => !/^(checkbox|radio|range|hidden|file|button|submit|color)$/.test(el.type) && vis(el));
  const small = fields.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
    .map((el) => (el.id || el.name || el.placeholder || el.tagName) + " " + getComputedStyle(el).fontSize);
  const clipped = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "hidden" || o === "auto" || o === "scroll" || o === "clip") return true; } return false; };
  const wide = [...document.querySelectorAll("#app *, body > *")].filter((el) => vis(el) && el.getBoundingClientRect().right > innerWidth + 1 && !clipped(el))
    .slice(0, 5).map((el) => (el.id ? "#" + el.id : el.className ? "." + String(el.className).split(" ")[0] : el.tagName) + " " + Math.round(el.getBoundingClientRect().right) + "px");
  return { small, wide, sideways: document.documentElement.scrollWidth > innerWidth + 1, scale: visualViewport ? visualViewport.scale : 1, width: innerWidth };`;
// Marks the first visible element matching css whose text/label matches re, so WebDriver can tap it like a finger.
const MARK = `const [css, src] = arguments; const re = new RegExp(src, "i");
  document.querySelectorAll("[data-qa-tap]").forEach((e) => e.removeAttribute("data-qa-tap"));
  const el = [...document.querySelectorAll(css)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && re.test((e.getAttribute("aria-label") || "") + " " + e.textContent + " " + (e.placeholder || "") + " " + (e.id || "")); });
  if (el) { el.setAttribute("data-qa-tap", "1"); el.scrollIntoView({ block: "center" }); } return !!el;`;

// The keyboard check (audit U8) needs the on-screen keyboard: a simulator normally uses the Mac's keyboard
// and shows none. Turn the hardware keyboard off for this phone (and globally) before it boots.
function softwareKeyboard(udid) {
  try {
    execFileSync("defaults", ["write", "com.apple.iphonesimulator", "ConnectHardwareKeyboard", "-bool", "false"], { timeout: 30_000 });
    execFileSync("python3", ["-c", `import plistlib,os
p=os.path.expanduser("~/Library/Preferences/com.apple.iphonesimulator.plist")
d=plistlib.load(open(p,"rb")) if os.path.exists(p) else {}
dp=d.setdefault("DevicePreferences",{}); dp.setdefault("${udid}",{})["ConnectHardwareKeyboard"]=False
plistlib.dump(d,open(p,"wb"))`], { timeout: 30_000 });
  } catch (e) { console.log(`  could not turn the hardware keyboard off: ${e.message.slice(0, 100)}`); }
}
// With a field focused: is the keyboard up, and are the field, Save and the sheet's bottom inside what's visible?
const KB = `const vv = visualViewport; if (!vv) return { up: false };
  const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const top = vv.offsetTop, bottom = vv.offsetTop + vv.height, up = vv.height < innerHeight - 120;
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; };
  const save = [...document.querySelectorAll("#sheet .sheet-bar .ok, #sheet #save, #sheet button[type=submit]")].find(vis);
  const field = document.activeElement && document.activeElement.matches("input, textarea, select") ? document.activeElement : null;
  const panel = document.querySelector("#sheet .panel");
  const inside = (b) => !b || (b.t >= top - 1 && b.b <= bottom + 1);
  return { up, top: Math.round(top), bottom: Math.round(bottom), inner: innerHeight, field: box(field), save: box(save), panel: box(panel),
    ok: inside(box(field)) && inside(box(save)), fieldId: field ? field.id : "" };`;

const problems = [];
async function run(udid, device, size, attempt = 1) {
  const tag = `${device.replace(/[^A-Za-z0-9]+/g, "-")}-${size}`;
  if (!sessions[udid]) {
    try { execFileSync("xcrun", ["simctl", "shutdown", udid], { stdio: "ignore", timeout: 120_000 }); } catch {}
    softwareKeyboard(udid);
    simctl("boot", udid); simctl("bootstatus", udid, "-b");
    // Web Inspector + remote automation on, so safaridriver can attach to Safari on this simulator.
    for (const k of ["IsEnabled", "RemoteAutomationEnabled"]) simctl("spawn", udid, "defaults", "write", "com.apple.WebInspector", k, "-bool", "true");
    try { simctl("launch", udid, "com.apple.mobilesafari"); } catch {}
    await sleep(5000);
    for (let i = 1; !sessions[udid]; i++) {
      try { sessions[udid] = (await session(udid)).sessionId; }
      catch (e) { if (i >= 3) throw e; console.log(`  Safari not ready yet (${e.message.slice(0, 80)}...), retrying`); await sleep(5000); }
    }
  }
  // Text size changes live on iOS; the page is reloaded after it.
  simctl("ui", udid, "content_size", size);
  await sleep(1500);
  const sessionId = sessions[udid];
  const S = `/session/${sessionId}`;
  const js = (script, args = []) => wd("POST", `${S}/execute/sync`, { script, args });
  const shot = async (name) => writeFileSync(new URL(`${tag}-${name}.png`, OUT), Buffer.from(await wd("GET", `${S}/screenshot`), "base64"));
  const tap = async (css, re, what, field = false) => {
    if (!(await js(MARK, [css, re]))) throw new Error(`${what}: not found on screen`);
    await sleep(300);
    const el = await wd("POST", `${S}/element`, { using: "css selector", value: "[data-qa-tap]" });
    const id = Object.values(el)[0];
    const focused = () => js(`return document.activeElement === document.querySelector("[data-qa-tap]")`);
    // Buttons only move between screens here (the journeys test them); a script click is reliable on every simulator.
    if (!field) { await js(`document.querySelector("[data-qa-tap]").click()`); await sleep(1200); return; }
    await js(`window.__qaEv = []; for (const t of ["touchstart", "touchend", "pointerdown", "click", "focus"]) document.addEventListener(t, (e) => window.__qaEv.push(t), true);`);
    // Fields: a finger tap (touch pointer), the way a person taps, so iOS does what it does for real taps (focus zoom).
    try {
      await wd("POST", `${S}/actions`, { actions: [{ type: "pointer", id: "finger", parameters: { pointerType: "touch" }, actions: [
        { type: "pointerMove", duration: 0, origin: { "element-6066-11e4-a52e-4f735466cecf": id }, x: 0, y: 0 },
        { type: "pointerDown", button: 0 }, { type: "pause", duration: 80 }, { type: "pointerUp", button: 0 }] }] });
      await wd("DELETE", `${S}/actions`).catch(() => {});
    } catch (e) { console.log(`  touch tap failed (${e.message.slice(0, 100)})`); }
    await sleep(1200);
    if (!(await focused())) { console.log(`  finger tap events: ${(await js("return window.__qaEv.join(',')")) || "none"}; trying element click`); await wd("POST", `${S}/element/${id}/click`, {}).catch((e) => console.log("  element click: " + e.message.slice(0, 120))); await sleep(1200); }
    if (!(await focused())) throw new Error(`${what}: tapping the field did not focus it (events: ${(await js("return window.__qaEv.join(',')")) || "none"})`);

  };
  const check = async (name) => {
    await sleep(700);
    const a = await js(AUDIT);
    await shot(name);
    const where = `${device}, text ${size}, ${name}`;
    if (a.small.length) problems.push(`${where}: fields under 16 px (iOS zooms in on tap): ${a.small.join(", ")}`);
    if (a.sideways) problems.push(`${where}: the page scrolls sideways (${a.wide.join(", ") || "content wider than " + a.width + "px"})`);
    if (a.scale > 1.01) problems.push(`${where}: the page is zoomed in (scale ${a.scale.toFixed(2)}) and can't be zoomed back in the app`);
    console.log(`  ${name}: ${a.small.length || a.sideways || a.scale > 1.01 ? "PROBLEM" : "ok"} (width ${a.width}, scale ${a.scale})`);
  };
  const tapField = async (css, re, name) => { await tap(css, re, name, true); await check(`${name} (field tapped)`); await js("document.activeElement && document.activeElement.blur(); window.scrollTo(0,0);"); await sleep(400); };
  // Audit U8: open a sheet, tap a field like a finger so the keyboard comes up, then check the field and Save
  // are inside the visible part of the screen (above the keyboard). Weigh in (short), Enter numbers (form with
  // a Save bar) and Edit plan (tall form, field low in the sheet).
  const kbSheet = async (name, open, fieldCss) => {
    await wd("POST", `${S}/url`, { url: APP }); await sleep(2500);
    await open();
    if (!(await js(`return !document.getElementById("sheet").hidden`))) throw new Error(`${name}: the sheet did not open`);
    await tap(`#sheet ${fieldCss}`, ".", `${name} field`, true);
    let k = await js(KB);
    for (let i = 0; i < 6 && !k.up; i++) { await sleep(500); k = await js(KB); }
    await shot(`keyboard-${name.replace(/\W+/g, "-").toLowerCase()}`);
    if (!k.up) { kbNoKeyboard.push(`${device}, text ${size}, ${name}`); console.log(`  keyboard ${name}: the on-screen keyboard did not come up (visible ${k.bottom - k.top} of ${k.inner}); not checked`); return; }
    kbChecked++;
    console.log(`  keyboard ${name}: visible ${k.top}-${k.bottom} of ${k.inner}; field ${JSON.stringify(k.field)} save ${JSON.stringify(k.save)} sheet ${JSON.stringify(k.panel)} -> ${k.ok ? "ok" : "PROBLEM"}`);
    if (!k.ok) problems.push(`${device}, text ${size}, ${name} with the keyboard open: ${!k.field || k.field.b > k.bottom || k.field.t < k.top ? `the field (#${k.fieldId}) is hidden` : "Save is hidden"} (visible ${k.top}-${k.bottom}, field ${JSON.stringify(k.field)}, Save ${JSON.stringify(k.save)})`);
    await js("document.activeElement && document.activeElement.blur()"); await sleep(600);
  };
  const keyboardChecks = async () => {
    await kbSheet("Weigh in", () => tap("#screen #weigh, #screen button", "^weigh in$|weigh", "Weigh in"), "#lb");
    await kbSheet("Enter numbers", async () => { await tap("#fab-log, button", "log a meal|log meal", "Log meal"); await tap("#sheet #num, #sheet button", "enter numbers", "Enter numbers"); }, "#np");
    await kbSheet("Edit plan", async () => { await tap("#tabs button", "^\\s*(you|me)\\s*$|you", "You tab"); await tap("#screen #plan", ".", "Edit plan"); }, "#proteinGoal");
  };
  try {
    console.log(`${device} · text ${size}`);
    await wd("POST", `${S}/url`, { url: APP });
    await js("localStorage.clear();"); await wd("POST", `${S}/url`, { url: APP });
    await sleep(1500);
    await check("welcome");
    await tap("button", "get started", "Get started");
    if (!(await js(`return !!document.getElementById("email")`))) throw new Error("Get started did not open the sign-up form");
    await check("sign up");
    if (size === SIZES[0] && !selfTested) {
      // Self-test: put the Dec 12 bug back (fields at 1rem, which follows the iPhone text size) and make sure this
      // check flags it at the smallest text size. Proves the simulator's text size really reaches the page.
      selfTested = true;
      const before = await js(`const st = document.createElement("style"); st.id = "qa-old-bug"; st.textContent = "input,select,textarea{font-size:1rem !important}"; document.head.append(st);
        return getComputedStyle(document.getElementById("email")).fontSize`);
      const flagged = (await js(AUDIT)).small.length > 0;
      console.log(`  self-test: with the old bug put back, the email field is ${before} -> ${flagged ? "flagged (good)" : "NOT flagged"}`);
      if (size === "extra-small" && !flagged) problems.push(`self-test: with the old 1rem fields put back at the smallest text size, nothing was flagged (field ${before}), so this check can't catch the zoom bug`);
      await js(`document.getElementById("qa-old-bug").remove()`);
    }
    // Signed in (made through the API, as the journeys already cover the sign-up screens).
    const u = await newUser();
    await js(`localStorage.setItem("CapacitorStorage.token", arguments[0]);`, [u.token]);
    await wd("POST", `${S}/url`, { url: APP });
    await sleep(2500);
    await check("today");
    if (size !== SIZES[0]) await keyboardChecks();
    await tap("#fab-log, button", "log a meal|log meal", "Log meal");
    await check("log meal sheet");
    await tap("#sheet button", "describe it|type", "Describe it instead");
    await check("describe a meal");
    await wd("POST", `${S}/url`, { url: APP }); await sleep(2000);
    await tap("#tabs button", "progress", "Progress tab"); await check("progress");
    await tap("#tabs button", "^\\s*(you|me)\\s*$|you", "You tab"); await check("you");
  } catch (e) {
    if (attempt === 1 && /no answer/.test(e.message)) { console.log(`  Safari was slow to answer (${e.message.slice(0, 90)}); trying this size once more on a restarted simulator`);
      // A hung Safari session never comes back, so drop it: run() then reboots the simulator and opens a new one.
      delete sessions[udid];
      return run(udid, device, size, 2); }
    problems.push(`${device}, text ${size}: the check could not finish: ${e.message}`); console.log(`  ERROR: ${e.message}`);
    await shot("error").catch(() => {});
  }
}
const sessions = {};
let selfTested = false, kbChecked = 0;
const kbNoKeyboard = [];

for (let i = 0; i < 30; i++) { const r = await fetch(WD + "/status").then((x) => x.json()).catch(() => null); if (r?.value?.ready !== false && r) break; await sleep(1000); }
// Watchdog: one pass may take 14 minutes at most; past that the simulator is stuck (exit 2 = try again).
const realProblems = () => problems.filter((p) => !/could not finish|didn't respond|Safari not ready/.test(p));
setTimeout(() => {
  const real = realProblems();
  if (real.length) { console.log(`\niPhone check FAILED (then the simulator stalled):\n- ${real.join("\n- ")}`); process.exit(1); }
  console.log("\niPhone check: the simulator stopped answering for 14 minutes (no app problem found so far)."); process.exit(2);
}, 14 * 60_000).unref();
const devices = pickDevices();
console.log(`iPhone Simulator check on ${devices.map((d) => `${d.name} (${d.rt.split(".").pop()})`).join(" and ")}, text sizes ${SIZES.join(", ")}`);
for (const d of devices) {
  for (const s of SIZES) {
    try { await run(d.udid, d.name, s); }
    catch (e) { problems.push(`${d.name}, text ${s}: the simulator didn't respond: ${e.message.split("\n")[0].slice(0, 200)}`); console.log(`  ERROR: ${e.message.slice(0, 200)}`); }
  }
  if (sessions[d.udid]) await wd("DELETE", `/session/${sessions[d.udid]}`).catch(() => {});
  try { execFileSync("xcrun", ["simctl", "shutdown", d.udid], { stdio: "ignore", timeout: 120_000 }); } catch {}
}
// The keyboard check must really have run at least once, or it proves nothing (it never passes silently).
if (!kbChecked) problems.push(`keyboard check (U8): the on-screen keyboard never came up, so fields and Save above the keyboard were not checked (${kbNoKeyboard.join("; ") || "no sheet reached"})`);
console.log(`keyboard check: ${kbChecked} sheet(s) checked with the keyboard up${kbNoKeyboard.length ? `, ${kbNoKeyboard.length} without it` : ""}`);
writeFileSync(new URL("summary.json", OUT), JSON.stringify({ devices: devices.map((d) => d.name), sizes: SIZES, problems, keyboardChecked: kbChecked }, null, 2));
if (problems.length) {
  console.log(`\niPhone check FAILED:\n- ${problems.join("\n- ")}`);
  // Exit 2 = only the simulator misbehaved (nothing found in the app): the workflow tries once more on a fresh simulator.
  process.exit(realProblems().length ? 1 : 2);
}
console.log("\niPhone check passed: no zoom, no small fields, nothing sideways.");
