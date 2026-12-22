// Takes Sately's screens in the iPhone Simulator (see .github/workflows/sately-pictures.yml).
// The app shell loads its screens through this script, which adds a tiny driver to the page: it asks for the next step,
// runs it and reports back. So no web inspector or tapping tool is needed. Everything is local and made up.
import http from "node:http";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const [APP, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const API = "http://127.0.0.1:3100/api", BUNDLE = "com.erlenco.sately";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const simctl = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", timeout: 300_000 });

// ---------- the page, with the driver ----------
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
  if (req.url === "/" || req.url === "/index.html") body = Buffer.from(body.toString().replace("</body>", '<script src="/__drv/driver.js"></script></body>'));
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
const shot = async (name) => { await sleep(1500); const png = `${OUT}/${name}.png`; simctl("io", phone, "screenshot", png); execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", "--resampleWidth", "1000", png, "--out", `${OUT}/${name}.jpg`], { stdio: "ignore" }); console.log(`took ${name}`); };
simctl("ui", phone, "appearance", "light");
simctl("launch", phone, BUNDLE);
try {
  await js(`localStorage.setItem("introSeen", "1"); localStorage.setItem("CapacitorStorage.token", ${JSON.stringify(u.token)}); localStorage.setItem("CapacitorStorage.uid", ${JSON.stringify(String(u.userId))}); setTimeout(() => location.reload(), 300);`, 120_000);
  await sleep(6000);
  for (const mode of ["light", "dark"]) {
    try {
      simctl("ui", phone, "appearance", mode); await sleep(1500);
      await js("setTimeout(() => location.reload(), 200)"); await sleep(7000);
      await until(`document.querySelector("#fab-log, #tabs button")`, "Today");
      await js(`document.querySelector("#sheet:not([hidden]) #pw-free")?.click(); scrollTo(0, 0)`); await sleep(2500);
      await shot(`today-day-${mode}`);
      await click('#tabs [data-tab="coach"]'); await until(`document.querySelector(".coach-pro")`, "Coach"); await shot(`coach-${mode}`);
      await click('#tabs [data-tab="today"]');
      await js(`(document.querySelector("#fab-log") || [...document.querySelectorAll("button")].find((b) => /log a meal|log meal/i.test((b.getAttribute("aria-label") || "") + b.textContent))).click()`);
      await until(`document.querySelector("#sheet #cam")`, "Log a meal"); await sleep(1200); await shot(`log-meal-${mode}`);
      await click("#sheet #cam"); await until(`document.querySelector("#pw-buy")`, "the Pro page"); await sleep(1200); await shot(`pro-page-${mode}`);
      await js(`const p = document.querySelector("#sheet .panel"); p.scrollTo(0, p.scrollHeight)`); await shot(`pro-page-bottom-${mode}`);
      await js(`const t = document.querySelector("#sheet .timeline"); return t ? t.innerText : ""`).then((t) => console.log(t));
    } catch (e) { failed++; console.log(`FAIL ${mode}: ${e.message}`); await shot(`stuck-${mode}`).catch(() => {}); }
  }
} catch (e) { failed++; console.log(`FAIL: ${e.message}`); await shot("stuck").catch(() => {}); }
try { simctl("shutdown", phone); } catch {}
process.exit(failed ? 1 : 0);
