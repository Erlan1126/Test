// Takes Sately's screens in the iPhone Simulator (see .github/workflows/sately-pictures.yml).
// The app shell loads its screens through this script, which adds a tiny driver to the page: it asks for the next step,
// runs it and reports back. So no web inspector or tapping tool is needed. Everything is local and made up.
import http from "node:http";
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";

const [APP, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const API = "http://127.0.0.1:3100/api", BUNDLE = "com.erlenco.sately";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const simctl = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", timeout: 300_000 });

// ---------- the page, with the driver ----------
// The page's clock: today, at the hour the pictures ask for (localStorage.__hour), so "day" is day and "night" is night
// whenever the run starts. Runs before the app's own scripts.
const CLOCK = `<script>(() => { const h = localStorage.getItem("__hour"); if (h === null) return; const R = Date, t = new R(); t.setHours(+h, 30, 0, 0); const off = t - new R();
  window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off); } static now() { return R.now() + off; } }; })();</script>`;
// MARK_ONLY=1: only the brand mark, in the opening, on Welcome and on the adults screen, as Safari's engine draws it.
const MARK = `<script>(() => { const g = (k) => localStorage.getItem(k); if (g("__age")) window.__qa = Object.assign(window.__qa || {}, { age: g("__age") }); if (!g("__freeze")) return; const st = window.setTimeout;
  window.setTimeout = (f, ms, ...a) => ms === 2180 || ms === 4000 || ms === 550 ? 0 : st(f, ms, ...a); // the opening stays
  st(function hold() { const el = document.querySelector("#intro.go"); if (!el) return st(hold, 30); st(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = +g("__freeze"); }), 200); }, 30); })();</script>`;
const DRIVER = `(async () => { for (;;) { try {
  const c = await (await fetch("/__drv/next", { cache: "no-store" })).json();
  if (!c.code) continue;
  let r; try { r = { value: await (new (Object.getPrototypeOf(async function(){}).constructor)(c.code))() }; } catch (e) { r = { error: String(e && e.message || e) }; }
  await fetch("/__drv/done", { method: "POST", body: JSON.stringify({ id: c.id, ...r }) });
} catch { await new Promise((r) => setTimeout(r, 400)); } } })();`;
let queue = [], pending = null, id = 0; const waiting = new Map();
const give = () => { if (pending && queue.length) { const res = pending; pending = null; res.end(JSON.stringify(queue.shift())); } };
http.createServer(async (req, res) => {
  if (req.url === "/__drv/driver.js") { res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }); return res.end(DRIVER); }
  if (req.url === "/__drv/next") {
    if (pending) pending.end("{}"); // an older page
    pending = res; res.writeHead(200, { "content-type": "application/json" });
    req.on("close", () => { if (pending === res) pending = null; });
    return give();
  }
  if (req.url === "/__drv/done") { let b = ""; for await (const c of req) b += c; const m = JSON.parse(b); waiting.get(m.id)?.(m); waiting.delete(m.id); return res.end("ok"); }
  // The server only answers known origins, so its calls go through here too (same origin as the page).
  const chunks = []; for await (const c of req) chunks.push(c);
  const api = req.url.startsWith("/api/"), { host, origin, connection, "content-length": _, ...headers } = req.headers;
  const r = await fetch(`http://127.0.0.1:${api ? 3100 : 5173}${req.url}`, { method: req.method, headers: api ? headers : {}, body: chunks.length ? Buffer.concat(chunks) : undefined }).catch(() => null);
  if (!r) { res.writeHead(502); return res.end(); }
  let body = Buffer.from(await r.arrayBuffer());
  if (req.url === "/config.js") body = Buffer.from(body.toString().replaceAll("http://localhost:3100/api", "http://localhost:5174/api"));
  if (req.url === "/" || req.url === "/index.html") body = Buffer.from(body.toString().replace(/<head[^>]*>/i, (m) => m + CLOCK + (process.env.MARK_ONLY ? MARK : "")).replace("</body>", '<script src="/__drv/driver.js"></script></body>'));
  res.writeHead(r.status, { "content-type": r.headers.get("content-type") || "application/octet-stream", "cache-control": "no-store" });
  res.end(body);
}).listen(5174);
const js = (code, ms = 40_000) => new Promise((ok, no) => {
  const n = ++id, t = setTimeout(() => no(new Error(`the app did not answer: ${code.slice(0, 90)}`)), ms);
  waiting.set(n, (m) => { clearTimeout(t); m.error ? no(new Error(`${m.error} in: ${code.slice(0, 120)}`)) : ok(m.value); });
  queue.push({ id: n, code }); give();
});
const until = async (cond, what, ms = 25_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await js(`return !!(${cond})`)) return; await sleep(300); } throw new Error(`waited for ${what}; on screen: ${String(await js("return document.body.innerText")).slice(0, 300)}`); };
const click = async (sel) => { await until(`document.querySelector(${JSON.stringify(sel)})`, sel); await js(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(1300); };

// ---------- a made-up person who starts in 1.1.0 without Pro ----------
const call = async (path, body, token, method = "POST") => {
  const r = await fetch(API + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(j)}`); return j;
};
const day = (back = 0) => new Date(Date.now() - back * 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const u = await call("/auth/signup", { email: `pictures-${Date.now()}@example.com`, password: "correct horse 42", name: "Maria", plan: 2 });
await call("/me", { name: "Maria", medication: "Zepbound", proteinGoal: 110, fiberGoal: 25, waterGoal: 64, goalWeight: 170 }, u.token, "PUT");
for (const [d, lb] of [[28, 214], [21, 211.6], [14, 209.4], [7, 207], [1, 205.2]]) await call("/logs", { kind: "weight", day: day(d), amount: lb }, u.token);
for (const [d, site] of [[14, "Left belly"], [7, "Right belly"], [0, "Left thigh"]]) await call("/logs", { kind: "shot", day: day(d), label: `2.5 mg · ${site}` }, u.token);
await call("/meals", { day: day(0), quick: { name: "Chicken and egg bowl", protein_g: 58, fiber_g: 6, calories: 610 } }, u.token);
// No brand name on the pictures; the meal is put at breakfast.
execFileSync("psql", ["-h", "127.0.0.1", "-U", "postgres", "sately_qa", "-c", `update users set medication = 'Tirzepatide' where id::text = '${u.userId}'; update meals set created_at = '${day(0)} 08:10 America/New_York';`]);

// ---------- the phone ----------
const sdk = execFileSync("xcrun", ["--sdk", "iphonesimulator", "--show-sdk-version"], { encoding: "utf8" }).trim();
const rts = JSON.parse(simctl("list", "runtimes", "-j")).runtimes.filter((r) => r.platform === "iOS" && r.isAvailable).sort((a, b) => a.version.localeCompare(b.version, "en", { numeric: true }));
const rt = rts.filter((r) => r.version.startsWith(sdk)).pop() || rts.pop();
const num = (d) => Number(/iPhone-(\d+)-Pro-Max$/.exec(d.identifier)?.[1] || 0);
const dt = (rt.supportedDeviceTypes || JSON.parse(simctl("list", "devicetypes", "-j")).devicetypes).filter(num).sort((a, b) => num(a) - num(b)).pop();
console.log(`${dt.name}, iOS ${rt.version}, commit ${process.env.GITHUB_SHA}`);
const phone = simctl("create", "sately-pictures", dt.identifier, rt.identifier).trim();
simctl("boot", phone); simctl("bootstatus", phone, "-b");
simctl("status_bar", phone, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--wifiBars", "3", "--cellularBars", "4");
simctl("install", phone, APP);
let failed = 0;
// A run must never pass with a screen or the font missing (promise T3, Dec 20): what each picture must show.
const has = (sel, re) => `[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.getClientRects().length && ${re}.test(e.textContent))`;
const tabOn = (t, sel = "#screen h1") => `document.querySelector("#sheet[hidden]") && document.querySelector('#tabs [data-tab="${t}"].on') && ${has(sel, "/./")}`;
const DAY = { "today-day": tabOn("today", "#screen .sky .greet"), coach: tabOn("coach", ".coach-pro"), "log-meal": has("#sheet h1", "/log a meal/i"), "pro-page": has("#sheet #pw-buy", "/./"), "pro-page-bottom": has("#sheet .panel", "/./") };
const NIGHT = { "today-night": tabOn("today", "#screen .sky .greet"), "coach-night": tabOn("coach"), "progress-night": tabOn("progress"), "you-night": tabOn("settings"), "log-meal-night": has("#sheet h1", "/log a meal/i") };
const WANT = ["light", "dark"].flatMap((m) => Object.keys({ ...DAY, ...NIGHT }).map((n) => `${n}-${m}`)), took = [];
const FONT = `const bare = (f) => f.trim().replace(/["']/g, ""); const face = [...document.fonts].find((f) => bare(f.family) === "Fraunces");
  if (!face) return "Fraunces is not declared"; await face.load().catch(() => {}); if (face.status !== "loaded") return "Fraunces did not load (" + face.status + ")";
  const open = document.querySelector("#sheet:not([hidden])"), root = open?.querySelector("h1, h2") ? open : document.querySelector("#screen");
  return [...root.querySelectorAll("*")].some((e) => bare(getComputedStyle(e).fontFamily.split(",")[0]) === "Fraunces" && e.getClientRects().length && e.textContent.trim()) ? "" : "no text on this screen uses Fraunces";`;
const raw = async (name) => { await sleep(1500); const png = `${OUT}/${name}.png`; simctl("io", phone, "screenshot", png); execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", "--resampleWidth", "1000", png, "--out", `${OUT}/${name}.jpg`], { stdio: "ignore" }); };
const shot = async (name) => {
  const base = name.replace(/-(light|dark)$/, ""), dark = name.endsWith("-dark"), night = base in NIGHT;
  await until({ ...DAY, ...NIGHT }[base] || "false", `the screen for ${name}`, 10_000);
  const font = await js(FONT); if (font) throw new Error(`${name}: ${font}`);
  const now = await js(`return { night: document.documentElement.hasAttribute("data-night"), dark: matchMedia("(prefers-color-scheme: dark)").matches }`);
  if (now.night !== night || now.dark !== dark) throw new Error(`${name}: wrong look, the page says ${JSON.stringify(now)}`);
  await raw(name);
  if (statSync(`${OUT}/${name}.jpg`).size < 30_000) throw new Error(`${name}: the picture looks empty`);
  took.push(name); console.log(`took ${name}`);
};
const fresh = async (hour) => { // reload the app at this hour, back on Today
  await js(`localStorage.setItem("__hour", "${hour}"); setTimeout(() => location.reload(), 200)`); await sleep(7000);
  await until(`document.querySelector("#fab-log, #tabs button")`, "Today");
  await js(`document.querySelector("#sheet:not([hidden]) #pw-free")?.click(); scrollTo(0, 0)`); await sleep(2500);
};
const logMeal = `(document.querySelector("#fab-log") || [...document.querySelectorAll("button")].find((b) => /log a meal|log meal/i.test((b.getAttribute("aria-label") || "") + b.textContent))).click()`;
simctl("ui", phone, "appearance", "light");
simctl("launch", phone, BUNDLE);
if (process.env.MARK_ONLY) {
  try {
    await js("return 1", 120_000);
    const go = async (set) => { await js(`for (const k of ["__freeze", "__age", "CapacitorStorage.ageAsked", "introSeen"]) localStorage.removeItem(k); for (const [k, v] of Object.entries(${JSON.stringify(set)})) localStorage.setItem(k, v); setTimeout(() => location.reload(), 200)`); await sleep(6000); };
    for (const mode of ["light", "dark"]) {
      simctl("ui", phone, "appearance", mode); await sleep(1500);
      for (const ms of [600, 800]) { await go({ __freeze: String(ms) }); await until(`document.querySelector("#intro .intro-mark svg")`, "the opening"); await raw(`mark-opening-${ms}-${mode}`); }
      await go({ introSeen: "1", __hour: mode === "dark" ? "21" : "13" }); await until(has(".brand-lockup", "/^/") + ` && ${has("button", "/get started/i")}`, "Welcome"); await raw(`mark-welcome-${mode}`);
      await go({ introSeen: "1", __age: "minor" }); await until(`document.querySelector("#adults .brand-lockup svg")`, "the adults screen"); await raw(`mark-adults-${mode}`);
    }
  } catch (e) { failed++; console.log(`FAIL: ${e.message}`); await raw("mark-stuck").catch(() => {}); }
  process.exit(failed ? 1 : 0);
}
try {
  await js(`localStorage.setItem("introSeen", "1"); localStorage.setItem("CapacitorStorage.token", ${JSON.stringify(u.token)}); localStorage.setItem("CapacitorStorage.uid", ${JSON.stringify(String(u.userId))}); setTimeout(() => location.reload(), 300);`, 120_000);
  await sleep(6000);
  for (const mode of ["light", "dark"]) {
    try {
      simctl("ui", phone, "appearance", mode); await sleep(1500);
      await fresh(13);
      await shot(`today-day-${mode}`);
      await click('#tabs [data-tab="coach"]'); await until(`document.querySelector(".coach-pro")`, "Coach"); await shot(`coach-${mode}`);
      await click('#tabs [data-tab="today"]');
      await js(logMeal);
      await until(`document.querySelector("#sheet #cam")`, "Log a meal"); await sleep(1200); await shot(`log-meal-${mode}`);
      await click("#sheet #cam"); await until(`document.querySelector("#pw-buy")`, "the Pro page"); await sleep(1200); await shot(`pro-page-${mode}`);
      await js(`const p = document.querySelector("#sheet .panel"); p.scrollTo(0, p.scrollHeight)`); await shot(`pro-page-bottom-${mode}`);
      await js(`const t = document.querySelector("#sheet .timeline"); return t ? t.innerText : ""`).then((t) => console.log(t));
      await fresh(21); await shot(`today-night-${mode}`);
      for (const [t, n] of [["coach", "coach"], ["progress", "progress"], ["settings", "you"]]) { await click(`#tabs [data-tab="${t}"]`); await sleep(1200); await shot(`${n}-night-${mode}`); }
      await click('#tabs [data-tab="today"]'); await js(logMeal); await sleep(1200); await shot(`log-meal-night-${mode}`);
    } catch (e) { failed++; console.log(`FAIL ${mode}: ${e.message}`); await raw(`stuck-${mode}`).catch(() => {}); }
  }
} catch (e) { failed++; console.log(`FAIL: ${e.message}`); await raw("stuck").catch(() => {}); }
try { simctl("shutdown", phone); } catch {}
const missing = WANT.filter((n) => !took.includes(n));
console.log(missing.length ? `MISSING ${missing.length} of ${WANT.length} pictures: ${missing.join(", ")}` : `all ${WANT.length} pictures taken, each on the right screen with the brand font`);
if (missing.length) failed++;
process.exit(failed ? 1 : 0);
