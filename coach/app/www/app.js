// The whole app: setup, Today, Progress, Me and the paywall.
// Plain modules, no build step: Capacitor copies www/ into the iPhone project as is.
import {
  esc, localDay, addDays, dayLabel, SYMPTOMS, MEDICATIONS, nextLevel, doctorSummary, SITES, parseShot, shotLabel, nextSite, shotWeek,
  sprout, sproutMood, sproutSays, weeklyLetter, proteinFor, medLevels, cyclePattern, weightStats, proteinStreak, strengthThisWeek,
  BADGES, earnedBadges, EASY_PROTEIN, dayTotals, mergeDays, isPill, waitToEat, proteinPerMeal, maintainStatus, gardenPots, toCSV, healthImports, remember, starMeal, usuals, isStarred, offFood, addPhoto, dropPhoto, photoPair, growStage, mergeGoalDays, knownDrug, yearlySaving, textPdf,
} from "./lib.js";

const CFG = window.APP_CONFIG;
const Cap = window.Capacitor;
// Web previews (a Vercel preview link or ?demo) run on sample data so nothing touches real accounts.
const DEMO = !Cap?.isNativePlatform?.() && (/-git-/.test(location.hostname) || /[?&]demo\b/.test(location.search));
if (DEMO) await import("./demo.js");
const native = DEMO || Boolean(Cap?.isNativePlatform?.());
// Native plugins by name. registerPlugin works without a bundler, so the plugin's own JS isn't needed.
const plugin = (name) => (Cap?.registerPlugin ? Cap.registerPlugin(name) : Cap?.Plugins?.[name]);
const P = DEMO ? window.DEMO_P : native ? {
  Camera: plugin("Camera"), Haptics: plugin("Haptics"), Preferences: plugin("Preferences"), Purchases: plugin("Purchases"),
  LocalNotifications: plugin("LocalNotifications"), Share: plugin("Share"), Health: plugin("Health"), Filesystem: plugin("Filesystem"),
  Barcode: plugin("CapacitorBarcodeScanner"),
} : {};
const $ = (sel) => document.querySelector(sel);
const screen = $("#screen");

// ---------- storage, haptics, toast ----------
const store = {
  async get(k) { return P.Preferences ? (await P.Preferences.get({ key: k })).value : localStorage.getItem(k); },
  async set(k, v) { return P.Preferences ? P.Preferences.set({ key: k, value: v }) : localStorage.setItem(k, v); },
  async del(k) { return P.Preferences ? P.Preferences.remove({ key: k }) : localStorage.removeItem(k); },
  async json(k, d) { try { return JSON.parse((await this.get(k)) || "null") ?? d; } catch { return d; } },
  async put(k, v) { return this.set(k, JSON.stringify(v)); },
};
const tap = (style = "LIGHT") => { try { P.Haptics?.impact({ style }); } catch {} };
let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2600);
}
/** Confirms a save, and says plainly when it is waiting on the phone for a connection. */
const saved = (r, msg) => toast(r?.local ? `${msg} Saved on this phone; it syncs when you're online.` : `✓ ${msg}`);
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Numbers count up to their value once, so a new total feels earned. */
function countUp(root = document) {
  if (reduceMotion()) return;
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), dec = String(el.dataset.count).includes(".") ? 1 : 0;
    if (!isFinite(to) || to === from) return;
    const step = (t) => { const k = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - k, 3); el.textContent = (from + (to - from) * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
const skeleton = (n = 4) => `<div class="skel h"></div>${Array.from({ length: n }, (_, i) => `<div class="skel" style="height:${[150, 96, 120, 80][i % 4]}px"></div>`).join("")}`;

// ---------- API ----------
const state = { token: null, uid: null, me: null, day: localDay(), tab: "today", data: null, outbox: [], prefs: null, hist: null, histAt: 0, gen: 0 };
// Everything kept on the phone is filed under the account it belongs to, so two people on one phone never mix.
const K = (k) => (state.uid ? `${k}:${state.uid}` : `${k}:none`);
const ACCOUNT_KEYS = ["prefs", "outbox", "shots"];
async function useAccount(uid) {
  state.uid = String(uid); await store.set("uid", state.uid);
  // One-time move of data saved before accounts were separated.
  for (const k of ACCOUNT_KEYS) {
    const old = await store.get(k);
    if (old != null) { if ((await store.get(K(k))) == null) await store.set(K(k), old); await store.del(k); }
  }
  state.outbox = await store.json(K("outbox"), []);
  state.prefs = { ...DEFAULT_PREFS, ...(await store.json(K("prefs"), {})) };
}

async function api(path, opts = {}) {
  if (DEMO) {
    try { return await window.mockApi(path, opts); }
    catch (e) { if (e.status === 402) { showPaywall(); throw Object.assign(e, { quiet: true }); } throw e; }
  }
  const res = await fetch(CFG.api + path, {
    method: opts.method || (opts.body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(state.token ? { authorization: `Bearer ${state.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).catch(() => { throw Object.assign(new Error("No connection. Check your internet and try again."), { offline: true }); });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) { await signOut(true); throw new Error("Please log in again."); }
  if (res.status === 402) { showPaywall(); throw Object.assign(new Error(data.error || "Subscription needed."), { quiet: true, status: 402 }); }
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: res.status });
  return data;
}

// ---------- saved on the phone first (offline, or a server that doesn't know a log type yet) ----------
const NEW_KINDS = new Set(["weight", "waist", "strength"]);
async function saveOutbox() { if (state.uid) await store.put(K("outbox"), state.outbox); }
/** POST a log or a one-tap meal. If it can't reach the server it is kept on the phone and sent later. */
async function send(path, body) {
  state.hist = null;
  try { return await api(path, { body }); }
  catch (e) {
    if (e.quiet) throw e;
    const keep = e.offline || (e.status === 400 && (NEW_KINDS.has(body.kind) || body.quick));
    if (!keep) throw e;
    if (!state.uid) throw e;
    const item = { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, path, body };
    state.outbox.push(item); await saveOutbox();
    return { id: item.id, local: true, ...(body.quick || {}) };
  }
}
async function removeItem(path, id) {
  state.hist = null;
  if (String(id).startsWith("local-")) { state.outbox = state.outbox.filter((i) => i.id !== id); return saveOutbox(); }
  return api(`${path}/${id}`, { method: "DELETE" });
}
let syncing = null;
async function sync() {
  if (!state.token || !state.uid || !state.outbox.length) return;
  if (syncing) return syncing; // one replay at a time, so nothing is sent twice
  const uid = state.uid;
  syncing = (async () => {
    for (const item of [...state.outbox]) {
      if (state.uid !== uid) return; // signed out mid-sync: stop
      try { await api(item.path, { body: item.body }); state.outbox = state.outbox.filter((i) => i.id !== item.id); }
      catch (e) {
        if (e.offline) break;
        // The server will never accept this one: drop it instead of retrying forever.
        if (e.status === 400 || e.status === 404 || e.status === 422) state.outbox = state.outbox.filter((i) => i.id !== item.id);
      }
    }
    if (state.uid === uid) await saveOutbox();
  })();
  try { await syncing; } finally { syncing = null; }
}
/** Today's server data plus anything still on the phone. */
function withLocal(data) {
  const mine = state.outbox.filter((i) => i.body.day === data.day);
  if (!mine.length) return data;
  const meals = [...data.meals, ...mine.filter((i) => i.path === "/meals").map((i) => ({ id: i.id, ...i.body.quick, tip: "" }))];
  const logs = [...data.logs, ...mine.filter((i) => i.path === "/logs").map((i) => ({ id: i.id, ...i.body }))];
  return { ...data, meals, logs, totals: dayTotals(meals, logs) };
}
/** The last 8 weeks of days, cached for a few minutes: streaks, strength, the shot-day pattern, badges. */
async function history(force) {
  if (!force && state.hist && Date.now() - state.histAt < 180000) return state.hist;
  const to = localDay(), from = addDays(to, -55);
  const r = await api(`/summary?from=${from}&to=${to}`);
  state.hist = { goals: r.goals, days: mergeDays(r.days, state.outbox) };
  state.histAt = Date.now();
  return state.hist;
}

// ---------- the user's settings beyond the basics ----------
const DEFAULT_PREFS = { goalWeight: null, medStatus: "on", reminders: { dose: true, protein: true, weigh: true }, badges: [], pillAt: null, health: false, healthAt: 0, healthSeen: [], keepRange: null, pots: 0, book: {}, photos: [], goalDays: [], stage: null, aiOk: false };
async function loadPrefs() {
  state.prefs = { ...DEFAULT_PREFS, ...(await store.json(K("prefs"), {})) };
  // The server is the source of truth once it knows these fields.
  if (state.me?.goalWeight != null) state.prefs.goalWeight = state.me.goalWeight;
  if (state.me?.medStatus) state.prefs.medStatus = state.me.medStatus;
}
async function savePrefs(patch) { state.prefs = { ...state.prefs, ...patch }; if (state.uid) await store.put(K("prefs"), state.prefs); }
const pill = () => isPill(state.me?.medication);
const stopped = () => state.prefs.medStatus === "stopped";

// Weights: from the server when it sends them, plus any still on the phone.
function myWeights() {
  const list = (state.me?.weights || []).map((w) => ({ day: w.day, lb: Number(w.lb) }));
  for (const i of state.outbox) if (i.body.kind === "weight") list.push({ day: i.body.day, lb: i.body.amount });
  const byDay = {}; for (const w of list) byDay[w.day] = w; // one per day, the latest
  return Object.values(byDay).sort((a, b) => (a.day < b.day ? -1 : 1));
}

// ---------- subscriptions (RevenueCat) ----------
let rcReady = false;
async function rcSetup() {
  if (!native || !CFG.rcKey || !P.Purchases || !state.me) return;
  try {
    if (!rcReady) { await P.Purchases.configure({ apiKey: CFG.rcKey, appUserID: state.me.id }); rcReady = true; }
    else await P.Purchases.logIn({ appUserID: state.me.id });
  } catch (e) { console.warn("RevenueCat", e); }
}

async function showPaywall(fromSetup, page = 1) {
  const goal = state.me?.proteinGoal || 100;
  if (fromSetup && page === 1) {
    const gw = state.prefs.goalWeight, med = state.me?.medication || "";
    const p1 = openSheet(`<div class="center">${sprout("proud", 4, 104)}</div><h1 class="center">Here's your plan</h1>
      <div class="plan">
        <div><b>🌱</b><p><strong>${goal} g of protein a day</strong>, about ${proteinPerMeal(goal)} g a meal, to protect your muscle.</p></div>
        <div><b>${pill() ? "💊" : "💉"}</b><p><strong>${pill() ? `Your daily pill check-in${waitToEat(med) ? " with the 30-minute timer" : ""}` : "Your shot week"}</strong>${pill() ? "" : ", site rotation and the days that hit you hardest"}.</p></div>
        <div><b>💪</b><p><strong>Muscle shield:</strong> two strength sessions a week, tracked.</p></div>
        <div><b>📈</b><p><strong>${gw ? `A trend line to ${gw} lb` : "Your weight trend"}</strong>, then a keep-it-off range so it stays off.</p></div>
      </div>`, "Maybe later");
    const b = document.createElement("button"); b.className = "big purple"; b.textContent = "Continue"; b.style.marginTop = "6px";
    b.onclick = () => showPaywall(true, 2); p1.insertBefore(b, p1.querySelector("[data-close]"));
    return;
  }
  const panel = openSheet(`<div class="center">${sprout("proud", 4, 104)}</div>
    <h1 class="center">${fromSetup ? "Your plan is ready" : "Grow with Sprout"}</h1>
    <p class="center muted">${goal} g of protein a day, with Sprout checking every plate.</p>
    <div id="pw-body"><div class="skel" style="height:160px"></div></div>
    <p class="small muted center">Logging doses, weight, water, side effects, easy protein, your usuals and barcodes stays free, always.</p>`, fromSetup ? "Maybe later" : "Close");
  const body = panel.querySelector("#pw-body");
  if (!native || !CFG.rcKey) { body.innerHTML = `<p class="muted center">Subscriptions open when the app is in the App Store.</p>`; return; }
  try {
    const off = await P.Purchases.getOfferings();
    const cur = off.current || {};
    // Yearly first (better value, picked by default), then monthly.
    const plans = [cur.annual, cur.monthly].filter(Boolean);
    if (!plans.length && cur.availablePackages?.[0]) plans.push(cur.availablePackages[0]);
    if (!plans.length) throw new Error("No plan available right now.");
    // Only promise a free trial when Apple says this Apple ID can get one.
    const ids = plans.map((k) => k.product.identifier).filter(Boolean);
    let elig = {};
    if (plans.some((k) => k.product.introPrice?.price === 0)) {
      try { elig = (await P.Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: ids })) || {}; } catch { elig = {}; }
    }
    const info = plans.map((k) => {
      const p = k.product, intro = p.introPrice;
      const eligible = !!(intro && intro.price === 0 && elig[p.identifier]?.status === 2);
      const n = intro?.periodNumberOfUnits || 0;
      return { pkg: k, p, per: periodWord(p.subscriptionPeriod) || "month", eligible, days: eligible ? trialDays(intro) : 0,
        len: eligible ? `${n} ${String(intro.periodUnit).toLowerCase()}${n > 1 ? "s" : ""}` : "" };
    });
    const yr = info.find((x) => x.per === "year"), mo = info.find((x) => x.per === "month");
    const save = yr && mo ? yearlySaving(mo.p.price, yr.p.price) : 0;
    const monthly = (x) => x.p.pricePerMonthString || money(x.p.price / 12, x.p.currencyCode);
    let pick = 0;
    const draw = () => {
      const x = info[pick], { p, per, eligible, days, len } = x;
      body.innerHTML = `${info.length > 1 ? `<div class="plans" role="radiogroup" aria-label="Choose a plan">${info.map((y, i) => `
          <button class="plan-opt${i === pick ? " on" : ""}" role="radio" aria-checked="${i === pick}" data-i="${i}">
            ${y.per === "year" && save ? `<em>Save ${save}%</em>` : ""}
            <b>${y.per === "year" ? "Yearly" : "Monthly"}</b>
            <span>${esc(y.p.priceString)} a ${y.per}</span>
            <small>${y.per === "year" ? `${esc(monthly(y))} a month` : "Billed monthly"}</small>
          </button>`).join("")}</div>` : ""}
        ${eligible ? `<div class="timeline">
          <div><i class="on"></i><b>Today</b><span>Unlimited photo checks, typed checks and meal ideas</span></div>
          ${days > 3 ? `<div><i></i><b>Day ${days - 2}</b><span>We remind you before the trial ends</span></div>` : ""}
          <div><i></i><b>Day ${days || "end"}</b><span>Your plan starts at ${esc(p.priceString)} a ${per}. Cancel anytime before</span></div>
        </div><p class="center nopay">✓ No payment due now</p>` : `<p class="center">Unlimited photo checks, typed checks and meal ideas.</p>`}
        <button class="big purple" id="pw-buy">${eligible ? `Start my free ${esc(len)}` : `Subscribe for ${esc(p.priceString)} a ${per}`}</button>
        <p class="center small muted">${eligible ? `${esc(len)} free, then ` : ""}${esc(p.priceString)} per ${per}. Renews automatically. Cancel anytime.</p>
        <button class="link" id="pw-restore">Restore purchase</button>
        <p class="legal">Payment is charged to your Apple ID. The subscription renews automatically each ${per} unless you cancel at least 24 hours before the end of the period, in Settings → your name → Subscriptions. ${eligible ? "When the free trial ends, the paid subscription starts. " : ""}
        <a href="${CFG.site}/terms" target="_blank">Terms of Use</a> · <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a></p>`;
      body.querySelectorAll(".plan-opt").forEach((b) => b.onclick = () => { pick = +b.dataset.i; tap("LIGHT"); draw(); body.querySelector(".plan-opt.on")?.focus(); });
      body.querySelector("#pw-buy").onclick = () => buy(x.pkg, eligible ? days : 0);
      body.querySelector("#pw-restore").onclick = restore;
    };
    draw();
  } catch (e) { body.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
function money(n, cur) { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "USD" }).format(Math.floor(n * 100) / 100); } catch { return `$${(Math.floor(n * 100) / 100).toFixed(2)}`; } }
// "P1M" → "month", "P1Y" → "year", "P1W" → "week".
function periodWord(iso) { const m = /^P1([WMY])$/.exec(iso || ""); return m ? { W: "week", M: "month", Y: "year" }[m[1]] : ""; }
function trialDays(intro) { const n = intro?.periodNumberOfUnits || 0, u = String(intro?.periodUnit || "").toUpperCase(); return u.startsWith("DAY") ? n : u.startsWith("WEEK") ? n * 7 : u.startsWith("MONTH") ? n * 30 : 0; }

async function afterPurchase(trial) {
  state.me = await api("/me?refresh=1");
  closeSheet();
  if (state.me.access.subscribed) {
    tap("MEDIUM"); toast("You're all set. Welcome!");
    if (trial) trialReminder(trial);
  }
  render();
}
async function buy(pkg, trial) {
  try { await P.Purchases.purchasePackage({ aPackage: pkg }); await afterPurchase(trial); }
  catch (e) { if (!e?.userCancelled && !/cancel/i.test(e?.message || "")) toast(e.message || "Purchase didn't go through."); }
}
async function restore() {
  try { await P.Purchases.restorePurchases(); await afterPurchase(false); if (!state.me.access.subscribed) toast("No subscription found for this Apple ID."); }
  catch (e) { toast(e.message || "Couldn't restore."); }
}

// ---------- reminders (on the phone, nothing sent to a server) ----------
const LN = () => P.LocalNotifications;
const ymd = (day) => { const [year, month, d] = day.split("-").map(Number); return { year, month, day: d }; };
async function notifyAllowed(ask) {
  if (!LN()) return false;
  try {
    let p = await LN().checkPermissions();
    if (p.display !== "granted" && ask) p = await LN().requestPermissions();
    return p.display === "granted";
  } catch { return false; }
}
async function scheduleReminders() {
  if (!state.me || !(await notifyAllowed(false))) return;
  const r = state.prefs.reminders, list = [];
  try { await LN().cancel({ notifications: [{ id: 1 }, { id: 2 }, { id: 3 }] }); } catch {}
  if (r.dose && !stopped()) {
    if (pill()) list.push({ id: 1, title: "Pill time 💊", body: "Take today's pill, then log it so Sprout can keep your streak.", schedule: { on: { hour: 8, minute: 0 }, allowWhileIdle: true } });
    else {
      const last = (await myShots())[0];
      if (last) {
        const next = addDays(last.day, 7);
        if (next >= localDay()) list.push({ id: 1, title: "Shot day 💉", body: "It's been a week since your last shot. Log it and Sprout will suggest the next site.", schedule: { on: { ...ymd(next), hour: 9, minute: 0 }, allowWhileIdle: true } });
      }
    }
  }
  if (r.protein) list.push({ id: 2, title: "Protein check 🌱", body: "How's your protein today? A shake or a yogurt is an easy win.", schedule: { on: { hour: 16, minute: 0 }, allowWhileIdle: true } });
  if (r.weigh) list.push({ id: 3, title: "Weekly weigh-in", body: "Step on the scale before breakfast and tell Sprout. Trends beat single days.", schedule: { on: { weekday: 2, hour: 8, minute: 0 }, allowWhileIdle: true } });
  if (list.length) try { await LN().schedule({ notifications: list }); } catch (e) { console.warn("reminders", e); }
}
async function trialReminder(days) {
  if (!(days > 3) || !(await notifyAllowed(true))) return;
  try { await LN().schedule({ notifications: [{ id: 4, title: "Your free trial ends in 2 days", body: "Keep Sately, or cancel in Settings → your name → Subscriptions. No hard feelings from Sprout.", schedule: { on: { ...ymd(addDays(localDay(), days - 2)), hour: 10, minute: 0 } } }] }); } catch {}
}

// ---------- Apple Health: optional, off until turned on in Me. Health data is never used for ads or marketing. ----------
const healthOn = () => Boolean(state.prefs.health && P.Health && !DEMO);
async function healthConnect() {
  if (!P.Health || DEMO) { toast("Apple Health works in the iPhone app."); return false; }
  try {
    const av = await P.Health.isAvailable();
    if (!av?.available) { toast("Apple Health isn't available on this device."); return false; }
    await P.Health.requestAuthorization({ read: ["weight", "workouts"], write: ["weight"] });
    await savePrefs({ health: true });
    const n = await healthPull(true);
    toast(n ? `Apple Health connected. Brought in ${n} new entr${n === 1 ? "y" : "ies"}.` : "Apple Health connected.");
    return true;
  } catch (e) { toast(e?.message || "Couldn't connect Apple Health."); return false; }
}
async function healthSaveWeight(lb) {
  if (!healthOn()) return;
  try { await P.Health.saveSample({ dataType: "weight", value: Math.round((lb / 2.20462) * 100) / 100 }); } catch {}
}
/** New weights and strength workouts from Apple Health, at most once an hour. Returns how many came in. */
async function healthPull(force) {
  if (!healthOn() || !state.me) return 0;
  if (!force && Date.now() - (state.prefs.healthAt || 0) < 3600000) return 0;
  await savePrefs({ healthAt: Date.now() });
  try {
    const start = new Date(Date.now() - 30 * 864e5).toISOString(), end = new Date().toISOString();
    const [w, wk, h] = await Promise.all([
      P.Health.readSamples({ dataType: "weight", startDate: start, endDate: end, limit: 200 }).catch(() => ({ samples: [] })),
      P.Health.queryWorkouts({ startDate: start, endDate: end, limit: 100 }).catch(() => ({ workouts: [] })),
      history(true),
    ]);
    const r = healthImports({ samples: w?.samples || [], workouts: wk?.workouts || [], weightDays: myWeights().map((x) => x.day),
      strengthDays: h.days.filter((d) => d.strength).map((d) => d.day), seen: state.prefs.healthSeen || [] });
    for (const x of r.weights) await send("/logs", { day: x.day, kind: "weight", amount: x.lb });
    for (const x of r.strength) await send("/logs", { day: x.day, kind: "strength", amount: x.minutes, label: "Apple Health" });
    const n = r.weights.length + r.strength.length;
    if (n) {
      await savePrefs({ healthSeen: [...r.weights.map((x) => `w:${x.day}`), ...r.strength.map((x) => `s:${x.day}`), ...(state.prefs.healthSeen || [])].slice(0, 200) });
      await loadMe().catch(() => {}); state.hist = null;
    }
    return n;
  } catch { return 0; }
}

// ---------- keep it off: a weight range to hold once at goal, or when tapering or stopping ----------
const keeping = (ws) => state.prefs.medStatus !== "on" || (ws && ws.toGo != null && ws.toGo <= 0);
function keepRange(ws) {
  if (state.prefs.keepRange) return state.prefs.keepRange;
  // At goal: hold the goal. Tapering or stopped before goal: hold the lowest weight reached so far.
  const atGoal = ws && ws.toGo != null && ws.toGo <= 0;
  const mid = atGoal ? state.prefs.goalWeight : ws ? Math.round(ws.lowest) : state.prefs.goalWeight;
  return mid ? { low: mid - 3, high: mid + 3 } : null;
}
function keepPlan() {
  const ws = weightStats(myWeights(), state.prefs.goalWeight), range = keepRange(ws), g = state.me.proteinGoal;
  openSheet(`<div class="center">${sprout("proud", 4, 90)}</div><h1>Your keep-it-off plan</h1>
    <p class="muted">When people stop a GLP-1, hunger usually comes back and weight tends to follow: in one large study, people regained about two-thirds of what they lost within a year of stopping. The habits below are the part you keep.</p>
    <div class="plan">
      <div><b>1</b><p><strong>Protein first, ${g} g a day.</strong> About ${proteinPerMeal(g)} g at each meal. It keeps you full and protects muscle.</p></div>
      <div><b>2</b><p><strong>Strength twice a week.</strong> Muscle burns more than fat and keeps your shape. Sprout counts it as your muscle shield.</p></div>
      <div><b>3</b><p><strong>Weigh in weekly${range ? ` and stay between ${range.low} and ${range.high} lb` : ""}.</strong> If you drift above it, Sprout tells you early, while it's small.</p></div>
      <div><b>4</b><p><strong>Fiber, water, slow meals.</strong> Stop at comfortable, not full. It's what the medicine taught you.</p></div>
    </div>
    <p class="legal">Any change to your medicine is a decision for you and your doctor. Source: Wilding et al., STEP 1 extension, Diabetes Obes Metab 2022.</p>`, "Got it");
}
function rangeSheet() {
  const ws = weightStats(myWeights(), state.prefs.goalWeight), r = keepRange(ws) || { low: "", high: "" };
  const panel = openSheet(`<h1>Your keep-it-off range</h1><p class="muted">A few pounds of room is normal: water and salt move the scale day to day. Most people use about 3 lb either side of their goal.</p>
    <div class="row"><div><label for="lo">Low (lb)</label><input id="lo" type="number" inputmode="decimal" value="${r.low}"></div><div><label for="hi">High (lb)</label><input id="hi" type="number" inputmode="decimal" value="${r.high}"></div></div>
    <button class="big purple" id="save" style="margin-top:14px">Save range</button>`);
  panel.querySelector("#save").onclick = async () => {
    const low = +panel.querySelector("#lo").value, high = +panel.querySelector("#hi").value;
    if (!(low >= 70 && high <= 700 && high >= low && high - low <= 30)) return toast("Pick a range in pounds, up to 30 lb wide.");
    await savePrefs({ keepRange: { low, high } }); closeSheet(); toast("✓ Range saved"); render();
  };
}

// ---------- how Sately works things out (Apple guideline 1.4.1: say how, point to a doctor) ----------
function howProtein(goal = state.me?.proteinGoal || 100) {
  openSheet(`<h1>How Sately picks your protein</h1>
    <p>We use <b>1.4 g of protein per kg of your goal weight</b>, kept between <b>80 and 120 g a day</b>. That's the middle of the 1.2 to 1.6 g/kg range in a 2025 joint advisory on nutrition for people on GLP-1 medicines, which also names 80 to 120 g a day as a practical target.</p>
    <p>Spread it out: about <b>${proteinPerMeal(goal)} g at each meal</b> is easier on a small appetite than one big plate.</p>
    <p class="muted">If you have kidney disease, or your doctor or dietitian gave you a number, use theirs.</p>
    <p class="legal">Source: Mozaffarian et al., Nutritional priorities to support GLP-1 therapy for obesity, joint advisory of ACLM, ASN, OMA and TOS, 2025. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/" target="_blank">Read it</a></p>`);
}
function howLevels() {
  openSheet(`<h1>How this curve works</h1>
    <p>Each shot you log is drawn with the medicine's published half-life (about 7 days for semaglutide, about 5 days for tirzepatide), and the shots are added together. The dashed part is where it heads if you don't log another.</p>
    <p class="muted">It's a shape to help you spot your rough days, not a blood test. It can't tell you your real level, and it's never a reason to change a dose. That's for your doctor.</p>`);
}

// ---------- sheet ----------
// Bottom sheets are real dialogs: named, focus moves in and comes back, the page behind is inert, Escape closes.
let sheetReturn = null;
function openSheet(html, closeLabel = "Close") {
  const s = $("#sheet");
  if (s.hidden) sheetReturn = document.activeElement;
  s.innerHTML = `<div class="panel" role="dialog" aria-modal="true" tabindex="-1"><div class="grab"></div>${html}<button class="ghost" data-close style="margin-top:14px">${esc(closeLabel)}</button></div>`;
  s.hidden = false;
  const panel = s.querySelector(".panel"), h = panel.querySelector("h1");
  if (h) { h.id = "sheet-title"; panel.setAttribute("aria-labelledby", "sheet-title"); } else panel.setAttribute("aria-label", "Details");
  for (const el of [screen, $("#tabs")]) el.inert = true;
  s.onclick = (e) => { if (e.target === s || e.target.closest("[data-close]")) closeSheet(); };
  setTimeout(() => { if (!s.hidden && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true }); }, 30);
  return panel;
}
function closeSheet() {
  $("#sheet").hidden = true; $("#sheet").innerHTML = "";
  for (const el of [screen, $("#tabs")]) el.inert = false;
  if (sheetReturn?.isConnected) sheetReturn.focus({ preventScroll: true });
  sheetReturn = null;
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

// ---------- sign in ----------
function welcome() {
  $("#tabs").hidden = true;
  screen.innerHTML = `<section class="hero">
    <div class="logo">${esc(CFG.brand)}</div>
    ${sprout("happy", 2, 150)}
    <h1>Keep the muscle. Keep the results.</h1>
    <p class="muted">Sprout is your GLP-1 buddy for protein, strength and the days after your shot.</p>
    <ul class="bullets">
      <li>Snap your plate, see your protein in seconds</li>
      <li>Easy protein for queasy days, in one tap</li>
      <li>Your shot or pill, weight and muscle in one place</li>
    </ul>
    <button class="big purple" id="go-signup">Get started</button>
    <p class="center"><button class="link" id="go-login">I already have an account</button></p>
    <p class="legal center">Not medical advice. Always follow your doctor.</p></section>`;
  $("#go-signup").onclick = () => authForm("signup");
  $("#go-login").onclick = () => authForm("login");
}

function authForm(mode) {
  const signup = mode === "signup";
  screen.innerHTML = `<button class="link" id="back">‹ Back</button>
    <h1>${signup ? "Create your account" : "Welcome back"}</h1>
    ${signup ? `<p class="muted">Your log is saved to your account, so it's safe if you change phones.</p>` : ""}
    <form id="f" novalidate>
      ${signup ? `<label for="name">First name</label><input id="name" name="name" autocomplete="given-name">` : ""}
      <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" required>
      <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="8" required>
      <p class="err" id="err"></p>
      <button class="big purple" id="submit">${signup ? "Create account" : "Log in"}</button>
      ${signup ? `<p class="legal">By continuing you agree to the <a href="${CFG.site}/terms" target="_blank">Terms</a> and <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a>.</p>` : ""}
    </form>`;
  $("#back").onclick = welcome;
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#submit"); btn.disabled = true; $("#err").textContent = "";
    try {
      const body = Object.fromEntries(new FormData(e.target).entries());
      const r = await api(`/auth/${mode}`, { body });
      state.token = r.token; await store.set("token", r.token);
      await loadMe();
      if (signup) setup(); else { state.tab = "today"; render(); }
    } catch (err) { $("#err").textContent = err.message; btn.disabled = false; }
  };
}

// ---------- setup: four short steps, then the plan and the paywall ----------
const STATUS = [["on", "Taking it"], ["tapering", "Tapering"], ["stopped", "Stopped"]];
const seg = (name, opts, value) => `<div class="seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === value ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>`;
const medSelect = (value) => `<select id="medication" name="medication"><option value="">Choose one</option>${MEDICATIONS.map((m) => `<option ${value === m ? "selected" : ""}>${m}</option>`).join("")}</select>`;

function setup(step = 1, draft = {}) {
  $("#tabs").hidden = true;
  const me = state.me;
  const d = { medication: me.medication || "", medStatus: state.prefs.medStatus, weight: "", goalWeight: state.prefs.goalWeight || "", proteinGoal: me.proteinGoal, ...draft };
  const dots = `<div class="steps">${[1, 2, 3, 4].map((i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  const back = step > 1 ? `<button class="link" id="back">‹ Back</button>` : "";
  let html = "";
  if (step === 1) html = `<div class="center">${sprout("happy", 1, 96)}</div><h1>${me.name ? `Hi ${esc(me.name)}! ` : ""}Which medicine are you on?</h1>
    <p class="muted">Sprout tunes everything to it: shot week or daily pill, and what to eat when.</p>
    <form id="s"><label for="medication">Medicine</label>${medSelect(d.medication)}
    <label>Where are you with it?</label>${seg("medStatus", STATUS, d.medStatus)}
    <p class="err" id="err"></p><button class="big purple">Next</button></form>`;
  if (step === 2) html = `<div class="center">${sprout("happy", 2, 96)}</div><h1>Where are you now, and where to?</h1>
    <p class="muted">Pounds. Your goal weight sets your protein, the number that protects your muscle.</p>
    <form id="s"><div class="row"><div><label for="weight">Weight now</label><input id="weight" name="weight" type="number" inputmode="decimal" min="70" max="700" value="${esc(d.weight)}" placeholder="e.g. 212"></div>
    <div><label for="goalWeight">Goal weight</label><input id="goalWeight" name="goalWeight" type="number" inputmode="decimal" min="70" max="700" value="${esc(d.goalWeight)}" placeholder="e.g. 170"></div></div>
    <p class="err" id="err"></p><button class="big purple">Next</button><p class="center"><button class="link" type="button" id="skip">Skip for now</button></p></form>`;
  if (step === 3) {
    const sug = proteinFor(d.goalWeight) || d.proteinGoal || 100;
    html = `<div class="center">${sprout("proud", 4, 96)}</div><h1>Your protein goal</h1>
    <div class="card result center"><div class="num">${sug}<small> g a day</small></div>
    <p class="small muted">${d.goalWeight ? `1.4 g per kg of your ${esc(d.goalWeight)} lb goal, about ${proteinPerMeal(sug)} g a meal.` : "A practical starting point."} On GLP-1s, about a quarter of the weight lost can be muscle. Protein and strength work help keep it.</p>
    <button class="link small" type="button" id="how">How Sately picks this</button></div>
    <form id="s"><label for="proteinGoal">Daily protein (grams)</label><input id="proteinGoal" name="proteinGoal" type="number" inputmode="numeric" min="20" max="300" value="${sug}">
    <p class="small muted">Your doctor or dietitian may suggest a different number. Use theirs.</p>
    <p class="err" id="err"></p><button class="big purple">Looks good</button></form>`;
  }
  if (step === 4) html = `<div class="center">${sprout("happy", 3, 96)}</div><h1>Little nudges, only when they help</h1>
    <div class="card">
      ${toggleRow("dose", pill() || isPill(d.medication) ? "Daily pill reminder" : "Shot day reminder", true)}
      ${toggleRow("protein", "Afternoon protein check", true)}
      ${toggleRow("weigh", "Monday weigh-in", true)}
    </div>
    <button class="big purple" id="allow">Turn on reminders</button>
    <p class="center"><button class="link" id="skip">Not now</button></p>`;
  screen.innerHTML = `${dots}${back}${html}`;
  $("#back")?.addEventListener("click", () => setup(step - 1, d));
  const f = $("#s");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f).entries());
    $("#err").textContent = "";
    if (step === 1) { if (!v.medication) return ($("#err").textContent = "Choose your medicine, or Other."); return setup(2, { ...d, ...v }); }
    if (step === 2) {
      const w = +v.weight, g = +v.goalWeight;
      if ((v.weight && !(w >= 70 && w <= 700)) || (v.goalWeight && !(g >= 70 && g <= 700))) return ($("#err").textContent = "Enter pounds between 70 and 700.");
      return setup(3, { ...d, ...v });
    }
    if (step === 3) {
      const pg = Math.round(+v.proteinGoal);
      if (!(pg >= 20 && pg <= 300)) return ($("#err").textContent = "Pick a number from 20 to 300.");
      try {
        await api("/me", { method: "PUT", body: { name: me.name, medication: d.medication, proteinGoal: pg, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, goalWeight: d.goalWeight ? +d.goalWeight : null, medStatus: d.medStatus } });
        await savePrefs({ goalWeight: d.goalWeight ? +d.goalWeight : null, medStatus: d.medStatus });
        if (d.weight) await send("/logs", { day: localDay(), kind: "weight", amount: +d.weight });
        await loadMe();
        setup(4, d);
      } catch (err) { $("#err").textContent = err.message; }
    }
  };
  $("#skip")?.addEventListener("click", () => (step === 2 ? setup(3, d) : finishSetup()));
  $("#how")?.addEventListener("click", () => howProtein(+$("#proteinGoal")?.value || undefined));
  $("#allow")?.addEventListener("click", async () => {
    const r = {}; document.querySelectorAll("[data-rem]").forEach((c) => (r[c.dataset.rem] = c.checked));
    await savePrefs({ reminders: r });
    if (await notifyAllowed(true)) await scheduleReminders();
    finishSetup();
  });
}
const toggleRow = (key, label, on) => `<label class="toggle"><span>${label}</span><input type="checkbox" data-rem="${key}" ${on ? "checked" : ""}><i></i></label>`;
function finishSetup() {
  state.tab = "today"; render();
  if (!state.me.access.subscribed) setTimeout(() => showPaywall(true), 450);
}

async function loadMe() {
  const me = await api("/me");
  if (me.id != null && String(me.id) !== state.uid) await useAccount(me.id);
  state.me = me; await loadPrefs(); await rcSetup();
}
// Recent shots: from the server when it sends them, else the ones remembered on this phone.
async function myShots() {
  if (Array.isArray(state.me?.shots)) return state.me.shots;
  return store.json(K("shots"), []);
}
async function rememberShot(day, label) {
  const list = [{ day, label }, ...(await myShots())].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 20);
  if (state.uid) await store.put(K("shots"), list);
}

async function signOut(silent) {
  if (!silent) await api("/auth/logout", { body: {} }).catch(() => {});
  state.token = null; state.me = null; state.hist = null; state.data = null; state.gen++;
  state.uid = null; state.outbox = []; state.prefs = { ...DEFAULT_PREFS };
  await store.del("token"); await store.del("uid");
  try { await LN().cancel({ notifications: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }] }); } catch {}
  if (rcReady) P.Purchases.logOut().catch(() => {});
  welcome();
}

// ---------- tabs ----------
function render() {
  $("#tabs").hidden = false;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === state.tab));
  ({ today, progress, settings })[state.tab]();
}
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { state.tab = b.dataset.tab; tap(); render(); }));

// ---------- Today ----------
const FACES = [
  ["good", "Great", `<circle cx="15" cy="15" r="13" fill="#ffc83d"/><circle cx="10.5" cy="13" r="1.8" fill="#231942"/><circle cx="19.5" cy="13" r="1.8" fill="#231942"/><path d="M10 18 Q15 23 20 18" stroke="#231942" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  ["nausea", "Queasy", `<circle cx="15" cy="15" r="13" fill="#b7e4c7"/><circle cx="10.5" cy="13" r="1.8" fill="#231942"/><circle cx="19.5" cy="13" r="1.8" fill="#231942"/><path d="M10 20 Q12.5 17 15 20 Q17.5 23 20 20" stroke="#231942" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  ["no appetite", "No appetite", `<circle cx="15" cy="15" r="13" fill="#d9d2f7"/><path d="M8.5 13 h4 M17.5 13 h4 M11 20 h8" stroke="#231942" stroke-width="2" stroke-linecap="round"/>`],
];
const CAMERA_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5"/></svg>`;
const ARM_ICON = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c3 1 9 1 12-2 2-2 2-6-1-7-2-.6-3 .6-4 2-1-3-1-6 1-8-2-1-5 0-6 3-1 3 0 6 1 8"/></svg>`;
let lastLeaves = null, lastProtein = null;

async function today() {
  if (state.tab !== "today" || !state.me) return; // a late refresh from another screen
  const gen = ++state.gen, forDay = state.day;
  if (!state.data) screen.innerHTML = skeleton(4);
  let hist = null;
  try {
    const [day, h] = await Promise.all([api(`/day?day=${forDay}`), history().catch(() => null)]);
    if (gen !== state.gen || forDay !== state.day || !state.me) return; // the user moved on: drop this answer
    state.data = withLocal(day); hist = h;
  } catch (e) { if (gen !== state.gen || !state.me) return; screen.innerHTML = `<p class="err">${esc(e.message)}</p><button id="retry">Try again</button>`; $("#retry").onclick = today; return; }
  const { totals: t, goals: g, meals, logs } = state.data;
  const a = state.me.access, me = state.me;
  const isToday = state.day === localDay();
  const queasy = !!t.symptoms.nausea, lowApp = !!t.symptoms["no appetite"];
  const shots = await myShots();
  if (gen !== state.gen) return;
  const week = shotWeek(shots[0]?.day, state.day);
  const pattern = hist && !pill() ? cyclePattern(hist.days) : { days: [] };
  const roughDay = !week.due && pattern.days.includes(week.dayOfWeek);
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const pct = g.protein ? t.protein_g / g.protein : 0;
  const leaves = Math.min(5, Math.floor(pct * 5));
  const grew = lastLeaves !== null && leaves > lastLeaves; lastLeaves = leaves;
  const says = isToday
    ? sproutSays({ name: me.name, hour: new Date().getHours(), proteinLeft: g.protein - t.protein_g, queasy, lowAppetite: lowApp, week: pill() ? null : week, shotLogged: t.shot, mealsCount: meals.length, status: state.prefs.medStatus, roughDay, regain: !!ws?.regain })
    : `Here's how ${dayLabel(state.day).toLowerCase() === "yesterday" ? "yesterday" : dayLabel(state.day)} went.`;
  const feeling = queasy ? "nausea" : lowApp ? "no appetite" : "";
  const drops = Math.max(4, Math.min(12, Math.round(g.water / 8)));
  const full = Math.min(drops, Math.floor(t.water_oz / 8));
  const lastSite = parseShot(shots[0]?.label).site;
  const strength = hist ? strengthThisWeek(hist.days.map((d) => (d.day === state.day ? { ...d, strength: t.strength } : d)), state.day) : t.strength;
  const easyFirst = queasy || lowApp || roughDay;
  const easy = `<section class="card easy"><div class="weekhead"><b>Easy protein</b><span class="small muted">One tap, no photo</span></div>
      <div class="scroller">${EASY_PROTEIN.map((f, i) => `<button data-easy="${i}"><span class="e">${f.e}</span>${esc(f.name)}<b>${f.protein_g} g</b></button>`).join("")}</div></section>`;
  { let book = state.prefs.book || {}; const before = book;
    for (const m of meals) if (!String(m.id).startsWith("local-")) book = remember(book, m, { bump: false });
    if (book !== before) savePrefs({ book }); }
  const mine = usuals(state.prefs.book);
  const usualCard = mine.length ? `<section class="card easy usual"><div class="weekhead"><b>Your usuals</b><span class="small muted">Tap to log again</span></div>
      <div class="scroller">${mine.map((u, i) => `<button data-usual="${i}">${u.fav ? `<span class="star" aria-label="Favorite">★</span>` : ""}<span class="un">${esc(u.name)}</span><b>${u.protein_g} g</b></button>`).join("")}</div></section>` : "";
  const keepCard = state.prefs.medStatus !== "on" || (ws && ws.toGo != null && ws.toGo <= 0) ? (() => {
    const m = maintainStatus(myWeights(), keepRange(ws));
    return `<button class="card keep" id="keep"><div class="weekhead"><b>Keep it off</b><span class="pill ${m?.state === "above" ? "warn" : ""}">${m ? (m.state === "in" ? "In your range" : m.state === "above" ? `${m.over} lb above` : "Below range") : "Your plan"}</span></div>
      <p class="small muted">${state.prefs.medStatus === "stopped" ? "Off the medicine: protein, strength and a weekly weigh-in do the work now." : state.prefs.medStatus === "tapering" ? "Tapering: this is the time to lock in the habits." : "You reached your goal. Now the goal is staying here."} Tap for your plan.</p></button>`;
  })() : "";
  const waiting = state.outbox.length;
  const doseCard = stopped() ? "" : pill() ? pillCard(t, logs) : `<div class="card">
      <div class="weekhead"><b>${week.due ? (week.since === null ? "Your shot week" : `${week.since} days since your last shot`) : week.dayOfWeek === 1 ? "Shot day" : `Day ${week.dayOfWeek} of your shot week`}</b>
        ${t.shot ? `<span class="pill">✓ Shot logged</span>` : `<button class="small purple" id="shot">Log shot</button>`}</div>
      <div class="week">${week.days.map((d) => `<div class="${d.shot ? "shot" : ""} ${d.day === state.day ? "now" : ""} ${pattern.days.includes(d.n) ? "rough" : ""}">${d.letter}<span>${d.shot ? "💉" : d.n}</span></div>`).join("")}</div>
      ${lastSite ? `<p class="small muted" style="margin-top:8px">Last site: ${esc(lastSite)}. Next: ${esc(nextSite(shots))}.</p>` : ""}
      ${pattern.text ? `<p class="small hint">🌿 ${esc(pattern.text)}</p>` : ""}
    </div>`;
  screen.innerHTML = `
    <div class="daybar"><button id="prev" aria-label="Previous day">‹</button><h1>${dayLabel(state.day)}</h1><button id="next" aria-label="Next day" ${isToday ? "disabled" : ""}>›</button></div>
    <section class="buddy">
      ${sprout(sproutMood({ proteinPct: pct, queasy, lowAppetite: lowApp }), leaves, 96, growth().stage)}
      <div class="bubble">${esc(says)}</div>
      <div class="faces" role="group" aria-label="How do you feel?">${FACES.map(([k, l, svg]) => `<button data-f="${k}" class="${feeling === k ? "on" : ""}" aria-pressed="${feeling === k}"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">${svg}</svg>${l}</button>`).join("")}</div>
    </section>
    ${waiting ? `<p class="sync-note">⏳ ${waiting} item${waiting > 1 ? "s" : ""} saved on this phone. ${waiting > 1 ? "They sync" : "It syncs"} when you're online.</p>` : ""}
    ${easyFirst ? easy : ""}
    ${doseCard}
    ${keepCard}
    <div class="card">
      <div class="goal"><div class="t"><span class="lead">Protein <b data-count="${Math.round(t.protein_g)}" data-from="${lastProtein ?? Math.round(t.protein_g)}">${Math.round(t.protein_g)}</b> / ${g.protein} g</span><span>${pct >= 1 ? "Goal hit 🌱" : `${5 - leaves} ${5 - leaves === 1 ? "leaf" : "leaves"} to grow`}</span></div><div class="meter"><i style="width:${Math.min(100, pct * 100)}%;background:linear-gradient(90deg,#7c5cff,#a48bff)"></i></div></div>
      <div class="goal"><div class="t">Fiber ${Math.round(t.fiber_g)} / ${g.fiber} g<span>${t.fiber_g >= g.fiber ? "Done" : "Beans, berries, chia"}</span></div><div class="meter"><i style="width:${Math.min(100, (t.fiber_g / g.fiber) * 100)}%;background:#ff9f43"></i></div></div>
      <div class="goal"><div class="t">Water ${Math.round(t.water_oz)} / ${g.water} oz<span>Tap a drop for 8 oz</span></div><div class="drops" id="drops">${[...Array(drops)].map((_, i) => `<button class="${i < full ? "full" : ""}" aria-label="${i < full ? `Remove 8 ounces of water (${(i + 1) * 8} ounces logged)` : "Add 8 ounces of water"}"></button>`).join("")}</div></div>
    </div>
    <div class="duo">
      <button class="tile ${t.strength ? "done" : ""}" id="strength">${ARM_ICON}<b>${t.strength ? "Strength done" : "I did strength"}</b><span>Muscle shield ${Math.min(strength, 2)}/2 this week</span><div class="mini"><i style="width:${Math.min(100, strength * 50)}%"></i></div></button>
      <button class="tile" id="weigh"><b class="big-num">${ws ? `${ws.latest}` : "—"}<small> lb</small></b><b>${ws ? "Weigh in" : "Add your weight"}</b><span>${ws && ws.count > 1 ? `${ws.lost >= 0 ? "▼" : "▲"} ${Math.abs(ws.lost)} lb since start` : "Weekly is plenty"}</span></button>
    </div>
    <button class="big purple snap" id="snap">${CAMERA_ICON}Show Sprout your plate</button>
    <div class="row" style="margin-top:10px"><button class="ghost" id="type">Type a meal</button><button class="ghost" id="ideas">💡 What to eat</button></div>
    ${!a.subscribed ? `<p class="small muted center" style="margin-top:8px">${a.freeChecksLeft} free AI check${a.freeChecksLeft === 1 ? "" : "s"} left (photo, typed or ideas) · <button class="link small" id="upgrade">See Pro</button></p>` : ""}
    ${usualCard}
    ${easyFirst ? "" : easy}
    <h2>Meals</h2>
    <div class="card" id="meals">${meals.length ? meals.map(mealRow).join("") : `<p class="muted">Nothing yet. Snap your next plate and Sprout will read it.</p>`}</div>
    <details class="more"${Object.keys(t.symptoms).some((k) => k !== "nausea" && k !== "no appetite") ? " open" : ""}><summary>More side effects</summary>
      <p class="small muted">Tap to rate: once mild, twice moderate, three times bad.</p>
      <div class="chips" id="symptoms">${SYMPTOMS.map((s) => { const l = t.symptoms[s] || 0; return `<button class="chip l${l}" data-s="${s}">${s}${l ? " " + "•".repeat(l) : ""}</button>`; }).join("")}</div>
    </details>
    <p class="legal center">Estimates from AI can be off. Not medical advice.</p>`;
  if (grew) { tap("MEDIUM"); toast(pct >= 1 ? "Protein goal hit! You watered today's flower 🌸" : "Sprout grew a new leaf!"); }
  countUp(screen); lastProtein = Math.round(t.protein_g);
  $("#keep")?.addEventListener("click", keepPlan);
  $("#prev").onclick = () => { state.day = addDays(state.day, -1); today(); };
  $("#next").onclick = () => { if (!isToday) { state.day = addDays(state.day, 1); today(); } };
  $("#snap").onclick = snapMeal;
  $("#type").onclick = typeMeal;
  $("#ideas").onclick = ideas;
  $("#strength").onclick = () => toggleStrength(logs);
  $("#weigh").onclick = weighIn;
  document.querySelectorAll("#drops button").forEach((b, i) => (b.onclick = () => (i < full ? removeLogs(logs.filter((l) => l.kind === "water").slice(-1)) : addLog({ kind: "water", amount: 8 }, "Water added"))));
  document.querySelectorAll("[data-easy]").forEach((b) => (b.onclick = () => easyProtein(EASY_PROTEIN[+b.dataset.easy])));
  document.querySelectorAll("[data-usual]").forEach((b) => (b.onclick = () => logUsual(mine[+b.dataset.usual])));
  $("#upgrade")?.addEventListener("click", () => showPaywall());
  $("#shot")?.addEventListener("click", shotSheet);
  $("#pill")?.addEventListener("click", takePill);
  document.querySelectorAll(".faces button").forEach((b) => (b.onclick = () => setFeeling(b.dataset.f)));
  document.querySelectorAll("#symptoms button").forEach((b) => (b.onclick = () => rateSymptom(b.dataset.s)));
  document.querySelectorAll("[data-meal]").forEach((b) => (b.onclick = () => editMeal(meals.find((m) => m.id === b.dataset.meal))));
  if (hist && isToday) celebrate(hist, t, meals.length);
  if (pill() && state.prefs.pillAt && isToday) tickPillTimer();
}

// Daily pill: a check-in instead of the shot week, with the 30-minute wait for oral semaglutide.
function pillCard(t, logs) {
  const wait = waitToEat(state.me.medication);
  const at = state.prefs.pillAt && state.prefs.pillAt.day === state.day ? state.prefs.pillAt.t : null;
  return `<div class="card"><div class="weekhead"><b>${state.day === localDay() ? "Today's pill" : `Pill · ${esc(dayLabel(state.day))}`}</b>${t.shot ? `<span class="pill">✓ Taken</span>` : `<button class="small purple" id="pill">Took my pill</button>`}</div>
    ${wait ? `<p class="small muted" id="pilltimer">${at ? "" : "Follow your prescription label. For oral semaglutide that usually means an empty stomach, a small sip of water, then 30 minutes before food, drinks or other pills."}</p>` : `<p class="small muted">Same time each day keeps it simple.</p>`}</div>`;
}
let pillTimer;
function tickPillTimer() {
  clearInterval(pillTimer);
  const el = () => $("#pilltimer");
  const run = () => {
    const at = state.prefs.pillAt; if (!el() || !at || at.day !== localDay()) return clearInterval(pillTimer);
    const left = Math.ceil((at.t + 30 * 60000 - Date.now()) / 60000);
    el().innerHTML = left > 0 ? `⏳ <b>${left} min</b> until you can eat, drink or take other pills.${at.ping ? " Sprout will ping you." : ""}` : "✓ You can eat now. Start with protein.";
  };
  run(); pillTimer = setInterval(run, 30000);
}
async function takePill() {
  try {
    const r = await send("/logs", { day: state.day, kind: "shot", label: "pill" });
    await rememberShot(state.day, "pill");
    if (waitToEat(state.me.medication) && state.day === localDay()) {
      const t = Date.now();
      let ping = false;
      if (await notifyAllowed(false)) try { await LN().schedule({ notifications: [{ id: 5, title: "You can eat now 🍳", body: "30 minutes are up. Start with protein.", schedule: { at: new Date(t + 30 * 60000) } }] }); ping = true; } catch {}
      await savePrefs({ pillAt: { day: state.day, t, ping } });
    }
    tap("MEDIUM"); saved(r, "Pill logged."); today();
  } catch (e) { toast(e.message); }
}

// One tap on an easy protein food: no AI, no free check used.
async function easyProtein(f) {
  try {
    const r = await send("/meals", { day: state.day, quick: { name: f.name, protein_g: f.protein_g, fiber_g: f.fiber_g, calories: f.calories } });
    tap("MEDIUM"); saved(r, `+${f.protein_g} g protein. Nice and easy.`); today();
  } catch (e) { if (!e.quiet) toast(e.message); }
}

// One tap on a usual: logs the saved numbers again, no AI, no free check used.
async function logUsual(u) {
  if (!u) return;
  try {
    const r = await send("/meals", { day: state.day, quick: { name: u.name, protein_g: Math.min(300, u.protein_g), fiber_g: Math.min(100, u.fiber_g), calories: Math.min(5000, u.calories) } });
    await savePrefs({ book: remember(state.prefs.book, u) });
    tap("MEDIUM"); saved(r, `${u.name}: +${u.protein_g} g protein.`); today();
  } catch (e) { if (!e.quiet) toast(e.message); }
}
async function toggleUsual(name, btn) {
  const fav = !isStarred(state.prefs.book, name);
  await savePrefs({ book: starMeal(state.prefs.book, name, fav) });
  if (btn) btn.textContent = fav ? "★ In your usuals" : "☆ Pin to your usuals";
  tap(); toast(fav ? "Pinned to your usuals" : "Unpinned");
}

async function toggleStrength(logs) {
  const mine = logs.filter((l) => l.kind === "strength");
  try {
    if (mine.length) { for (const l of mine) await removeItem("/logs", l.id); toast("Strength unchecked"); }
    else { const r = await send("/logs", { day: state.day, kind: "strength", amount: 30 }); tap("MEDIUM"); saved(r, "Muscle shield up! Strength protects what you're keeping."); }
    today();
  } catch (e) { toast(e.message); }
}

function weighIn() {
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const forDay = state.tab === "today" ? state.day : localDay();
  const panel = openSheet(`<div class="center">${sprout("happy", 2, 80)}</div><h1>Weigh in${forDay !== localDay() ? ` for ${esc(dayLabel(forDay).toLowerCase() === "yesterday" ? "yesterday" : dayLabel(forDay))}` : ""}</h1>
    <p class="muted">Same time, same scale, before breakfast is best. One day never tells the story; the trend does.</p>
    <div class="row"><div><label for="lb">Weight (lb)</label><input id="lb" type="number" inputmode="decimal" min="70" max="700" value="${ws ? ws.latest : ""}"></div>
    <div><label for="waist">Waist (in, optional)</label><input id="waist" type="number" inputmode="decimal" min="15" max="90"></div></div>
    <button class="big purple" id="save" style="margin-top:14px">Save</button>`);
  panel.querySelector("#lb").focus();
  panel.querySelector("#save").onclick = async () => {
    const lb = +panel.querySelector("#lb").value, waist = +panel.querySelector("#waist").value;
    if (!(lb >= 70 && lb <= 700)) return toast("Enter pounds between 70 and 700.");
    try {
      const r = await send("/logs", { day: forDay, kind: "weight", amount: Math.round(lb * 10) / 10 });
      healthSaveWeight(lb);
      if (waist >= 15 && waist <= 90) await send("/logs", { day: forDay, kind: "waist", amount: Math.round(waist * 10) / 10 });
      await loadMe().catch(() => {});
      closeSheet(); tap("MEDIUM");
      const now = weightStats(myWeights(), state.prefs.goalWeight);
      saved(r, now && now.count > 1 && now.lost > 0 ? `Down ${now.lost} lb since you started. Proud of you!` : "Weight saved. Sprout will draw your trend.");
      render();
    } catch (e) { toast(e.message); }
  };
}

// How grown Sprout is right now (protein-goal days ever, kept on the phone).
function growth() { return growStage((state.prefs.goalDays || []).length); }

// New badges get a moment of their own, once.
async function celebrate(hist, t, mealsToday) {
  const days = hist.days.map((d) => (d.day === localDay() ? { ...d, protein_g: Math.max(d.protein_g, t.protein_g), strength: Math.max(d.strength || 0, t.strength), shot: d.shot || t.shot } : d));
  const goalDays = mergeGoalDays(state.prefs.goalDays, days, hist.goals.protein);
  if (goalDays.length !== (state.prefs.goalDays || []).length) {
    const was = state.prefs.stage, now = growStage(goalDays.length);
    await savePrefs({ goalDays, stage: now.stage });
    if (was !== null && was !== undefined && now.stage > was) return setTimeout(() => { if (!$("#sheet").hidden) return; tap("HEAVY");
      openSheet(`<div class="center celebrate">${sprout("proud", 5, 130, now.stage)}<h1>Sprout grew into a ${esc(now.name)}!</h1>
        <p class="muted">${goalDays.length} protein days so far. Every one of them helps you keep muscle while the weight comes off.${now.next ? ` ${now.toNext} more to become a ${esc(now.next)}.` : " Sprout is fully grown. Look at you!"}</p></div>`, "Yay!"); }, 600);
  } else if (state.prefs.stage === null || state.prefs.stage === undefined) await savePrefs({ stage: growStage(goalDays.length).stage });
  const pots = gardenPots(days, hist.goals.protein);
  if (pots > (state.prefs.pots || 0)) {
    const first = !state.prefs.pots && pots > 1; // a returning user on a new phone: count quietly
    await savePrefs({ pots });
    if (!first) return setTimeout(() => { if (!$("#sheet").hidden) return; tap("HEAVY");
      openSheet(`<div class="center celebrate">${sprout("proud", 5, 120)}<div class="pot">🪴</div><h1>A new pot for your garden!</h1>
        <p class="muted">Five protein days in one week. That's what keeps muscle on while the weight comes off. Pot number ${pots} is planted.</p></div>`, "Yay!"); }, 600);
  }
  const got = earnedBadges({ days, goals: hist.goals, weights: myWeights().length, meals: mealsToday });
  const seen = new Set(state.prefs.badges || []);
  const fresh = got.filter((b) => !seen.has(b));
  if (!fresh.length) return;
  await savePrefs({ badges: [...seen, ...fresh] });
  if (!seen.size && fresh.length > 1) return; // returning user on a new phone: no flood of badges
  const [id, name, how] = BADGES.find(([b]) => b === fresh[0]);
  setTimeout(() => {
    if (!$("#sheet").hidden) return;
    tap("HEAVY");
    openSheet(`<div class="center celebrate">${sprout("proud", 5, 120)}<div class="badge big on">${badgeIcon(id)}</div>
      <h1>${esc(name)}!</h1><p class="muted">${esc(how)}. It's planted in your garden on the Progress tab.</p></div>`, "Yay!");
  }, 600);
}

// The three faces: Queasy and No appetite log a mild symptom; Great clears both.
async function setFeeling(f) {
  const logs = state.data.logs.filter((l) => l.kind === "symptom" && (l.label === "nausea" || l.label === "no appetite"));
  try {
    const turnOff = f !== "good" && logs.some((l) => l.label === f);
    for (const l of logs) if (f === "good" || l.label === f) await removeItem("/logs", l.id);
    if (f !== "good" && !turnOff) await send("/logs", { day: state.day, kind: "symptom", label: f, amount: 1 });
    tap(); today();
  } catch (e) { toast(e.message); }
}

const SITE_XY = { "Left belly": [86, 150], "Right belly": [134, 150], "Left thigh": [88, 228], "Right thigh": [132, 228], "Left arm": [52, 122], "Right arm": [168, 122] };
async function shotSheet() {
  const shots = await myShots();
  const last = parseShot(shots[0]?.label);
  let site = nextSite(shots);
  const panel = openSheet(`<h1>Log your shot</h1><p class="muted">Tap where it went. Sprout suggests the next spot so you rotate.</p>
    <svg class="bodymap" width="220" height="300" viewBox="0 0 220 300" role="group" aria-label="Injection sites">
      <circle cx="110" cy="34" r="22" fill="#e4def9"/>
      <path d="M70 64 Q110 54 150 64 L160 170 Q110 182 60 170 Z" fill="#e4def9"/>
      <path d="M70 66 L44 156 M150 66 L176 156" stroke="#e4def9" stroke-width="18" stroke-linecap="round"/>
      <path d="M66 170 L74 292 L102 292 L108 186 L112 186 L118 292 L146 292 L154 170 Z" fill="#e4def9"/>
      ${SITES.map((s) => `<g class="site ${s === last.site ? "last" : ""}" data-site="${s}" tabindex="0" role="button" aria-label="${s}"><circle cx="${SITE_XY[s][0]}" cy="${SITE_XY[s][1]}" r="13"/></g>`).join("")}
    </svg>
    <div class="legend">${last.site ? `<span><i style="background:#231942"></i>Last: ${esc(last.site)}</span>` : ""}<span><i style="background:#7c5cff"></i>Today: <b id="site-name"></b></span></div>
    <label for="dose">Dose</label><input id="dose" placeholder="e.g. 5 mg" maxlength="30" value="${esc(last.dose)}">
    <p class="legal">Log the dose your prescriber gave you. Sately never works out doses or units.</p>
    <button class="big purple" id="save" style="margin-top:14px">Log shot</button>`);
  const pick = (s) => { site = s; panel.querySelectorAll(".site").forEach((g) => g.classList.toggle("on", g.dataset.site === s)); panel.querySelector("#site-name").textContent = s; };
  panel.querySelectorAll(".site").forEach((g) => { g.onclick = () => { tap(); pick(g.dataset.site); }; g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") pick(g.dataset.site); }; });
  pick(site);
  panel.querySelector("#save").onclick = async () => {
    try {
      const label = shotLabel(panel.querySelector("#dose").value, site);
      const r = await send("/logs", { day: state.day, kind: "shot", label });
      await rememberShot(state.day, label);
      closeSheet(); tap("MEDIUM"); saved(r, "Shot logged. Sprout will track your week.");
      state.me = await api("/me").catch(() => state.me);
      scheduleReminders(); today();
    } catch (e) { toast(e.message); }
  };
}

const mealRow = (m) => `<div class="meal"><div><div class="n">${esc(m.name)}</div>
  <div class="m"><span class="pill">${Math.round(m.protein_g)} g protein</span> · ${Math.round(m.fiber_g)} g fiber · ${m.calories} cal${String(m.id).startsWith("local-") ? ` · <span class="waiting">⏳ syncing</span>` : ""}</div>
  ${m.tip ? `<div class="tip">${esc(m.tip)}</div>` : ""}</div><button class="link small" data-meal="${esc(m.id)}" aria-label="Edit ${esc(m.name)}">Edit</button></div>`;

async function addLog(body, msg) {
  try { const r = await send("/logs", { day: state.day, ...body }); tap(); saved(r, msg); today(); } catch (e) { if (!e.quiet) toast(e.message); }
}
async function removeLogs(list) {
  try { for (const l of list) await removeItem("/logs", l.id); today(); } catch (e) { toast(e.message); }
}
async function rateSymptom(name) {
  const logs = state.data.logs.filter((l) => l.kind === "symptom" && l.label === name);
  const next = nextLevel(state.data.totals.symptoms[name] || 0);
  try {
    for (const l of logs) await removeItem("/logs", l.id);
    if (next) await send("/logs", { day: state.day, kind: "symptom", label: name, amount: next });
    tap(); today();
  } catch (e) { toast(e.message); }
}

// Apple 5.1.2(i): say who gets the food data and ask first. Asked once per account; changeable in Me.
const AI_WHAT = "To check a meal or suggest what to eat, Sately sends only what you choose to share (the photo or words), plus today's protein and fiber left and any side effects you logged today, to Anthropic, the company that makes the Claude AI. Anthropic works out the nutrition and sends it back. It does not use your data to train its AI, and Sately does not keep your photos.";
function aiConsent() {
  if (state.prefs.aiOk) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false; const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const panel = openSheet(`<div class="center">${sprout("happy", 2, 84)}</div><h1>Before Sprout looks at your food</h1>
      <p>${AI_WHAT}</p>
      <p class="small muted">Your doses, weight and the rest of your log are not sent. Logging stays free without AI: easy protein, your usuals, barcodes and typing numbers yourself. You can turn this off anytime in Me.</p>
      <button class="big purple" id="aiyes">Allow AI meal checks</button>`, "Not now");
    panel.querySelector("#aiyes").onclick = async () => { await savePrefs({ aiOk: true }); closeSheet(); finish(true); };
    panel.querySelector("[data-close]")?.addEventListener("click", () => finish(false));
    const obs = new MutationObserver(() => { if ($("#sheet").hidden) { obs.disconnect(); finish(false); } });
    obs.observe($("#sheet"), { attributes: true, attributeFilter: ["hidden"] });
  });
}

// Photo → shrink to 1024px JPEG on the phone → server → AI.
async function snapMeal() {
  if (!native) {
    if (!state.me.access.allowed) return showPaywall();
    if (!(await aiConsent())) return;
    const b64 = await pickFileInBrowser().catch(() => null); if (b64) await sendMeal({ image: b64 }, "Sprout is reading your plate…"); return;
  }
  const panel = openSheet(`<h1>Add a meal</h1>
    <button class="big" id="cam">📷 Take a photo</button>
    <div class="row" style="margin-top:10px"><button class="ghost" id="lib">Choose from photos</button><button class="ghost" id="bar">▥ Scan a barcode</button></div>
    <p class="muted small" style="margin-top:10px">Packaged food? Scan the barcode (free), or snap the nutrition label.</p>`);
  const gated = (fn) => async () => { closeSheet(); if (!state.me.access.allowed) return showPaywall(); if (await aiConsent()) fn(); };
  panel.querySelector("#cam").onclick = gated(() => capture("camera"));
  panel.querySelector("#lib").onclick = gated(() => capture("photos"));
  panel.querySelector("#bar").onclick = () => { closeSheet(); scanFood(); };
}

// Barcode → Open Food Facts → numbers. Free: no AI, no free check used.
async function scanFood() {
  let code;
  try {
    if (!P.Barcode) return toast("Barcode scanning needs the latest Sately.");
    const r = await P.Barcode.scanBarcode({ hint: 17, scanInstructions: "Point at the barcode", scanButton: false, scanText: " ", cameraDirection: 1, scanOrientation: 3 });
    code = String(r?.ScanResult || "").replace(/\D/g, "");
  } catch (e) {
    const msg = e?.message || "";
    if (/cancel/i.test(msg)) return;
    if (/permission|denied|authori/i.test(msg)) return toast("Sately can't use your camera. Turn it on in Settings → Sately.");
    return toast(`Couldn't scan: ${msg || "unknown error"}`);
  }
  if (code) lookupBarcode(code);
}

async function lookupBarcode(code) {
  const panel = openSheet(`<div class="center">${sprout("happy", 1, 80)}<div class="spinner"></div><p class="muted">Looking it up…</p></div>`);
  let food = null, prod = null;
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,generic_name,brands,serving_size,serving_quantity,nutriments`;
    const nativeHttp = !DEMO && Cap?.Plugins?.CapacitorHttp;
    let j;
    if (nativeHttp) {
      // Native request: no CORS, and Open Food Facts asks apps to name themselves.
      const r = await nativeHttp.get({ url, headers: { "User-Agent": "Sately/1.0 (iOS)" }, connectTimeout: 8000, readTimeout: 8000 });
      j = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
    } else {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      j = await (await fetch(url, { signal: ctl.signal })).json();
      clearTimeout(t);
    }
    if (j?.status === 1 && j.product) { prod = j.product; food = offFood(prod); }
  } catch { /* offline or slow: show the fallback below */ }
  if (!food || !food.name || !food.per) {
    panel.innerHTML = `<h1>Not found</h1><p class="muted">That barcode isn't in the food database yet. Type it in and Sprout will work it out.</p>
      <button class="big" id="typeit">Type it instead</button>`;
    panel.querySelector("#typeit").onclick = () => { closeSheet(); typeMeal(); };
    return;
  }
  let n = 1;
  const draw = () => {
    const f = offFood(prod, n);
    panel.innerHTML = `<h1>${esc(f.name)}</h1><p class="muted">${esc(f.per)}</p>
      <div class="row center" style="align-items:center;margin:12px 0"><button class="ghost" id="less" aria-label="Less">−</button>
      <div><b style="font-size:1.4em">${n}</b><div class="muted small">serving${n === 1 ? "" : "s"}</div></div>
      <button class="ghost" id="more" aria-label="More">+</button></div>
      <div class="stats"><div><b>${f.missing.includes("protein_g") ? "?" : `${f.protein_g} g`}</b><span>protein</span></div><div><b>${f.missing.includes("fiber_g") ? "?" : `${f.fiber_g} g`}</b><span>fiber</span></div><div><b>${f.missing.includes("calories") ? "?" : f.calories}</b><span>kcal</span></div></div>
      ${f.missing.length ? `<p class="small hint">The label data is missing ${f.missing.map((k) => ({ protein_g: "protein", fiber_g: "fiber", calories: "calories" })[k]).join(" and ")}. It will log as 0. Check the package, or type the meal instead.</p>` : ""}
      <button class="big purple" id="log" style="margin-top:14px">Log it</button>
      <p class="muted small" style="margin-top:8px">From Open Food Facts. Check the label if it looks off.</p>`;
    panel.querySelector("#less").onclick = () => { n = Math.max(0.5, n - 0.5); draw(); };
    const fits = (k) => { const x = offFood(prod, k); return x.protein_g <= 300 && x.fiber_g <= 100 && x.calories <= 5000; };
    panel.querySelector("#more").disabled = n >= 10 || !fits(n + 0.5);
    panel.querySelector("#more").onclick = () => { if (n < 10 && fits(n + 0.5)) { n += 0.5; draw(); } };
    panel.querySelector("#log").onclick = async () => {
      const m = { name: f.name.slice(0, 80), protein_g: f.protein_g, fiber_g: f.fiber_g, calories: f.calories };
      try {
        const r = await send("/meals", { day: state.day, quick: m });
        await savePrefs({ book: remember(state.prefs.book, m) });
        closeSheet(); tap("MEDIUM"); saved(r, `${m.name}: +${m.protein_g} g protein.`); today();
      } catch (e) { if (!e.quiet) toast(e.message); }
    };
  };
  draw();
}

async function capture(source) {
  const b64 = await pickImage(source);
  if (b64) await sendMeal({ image: b64 }, "Sprout is reading your plate…");
}

// Camera or photo library → shrunk JPEG as base64 (null if cancelled).
async function pickImage(source, max = 1024) {
  const opts = { quality: 70, targetWidth: 1024, targetHeight: 1024, correctOrientation: true };
  let b64;
  try {
    const perm = await P.Camera.requestPermissions({ permissions: [source] }).catch(() => null);
    const st = perm?.[source];
    if (st === "denied") return toast(`Sately can't use your ${source === "camera" ? "camera" : "photos"}. Turn it on in Settings → Sately.`);
    let path;
    if (source === "camera") path = (await P.Camera.takePhoto(opts)).webPath;
    else path = (await P.Camera.chooseFromGallery({ ...opts, mediaType: 0, limit: 1, allowMultipleSelection: false })).results?.[0]?.webPath;
    if (!path) return null;
    b64 = await shrink(path, max);
  } catch (e) {
    if (/cancel/i.test(e?.message || "")) return;
    // Older plugin builds: fall back to the classic call.
    try {
      const photo = await P.Camera.getPhoto({ quality: 70, width: 1024, height: 1024, resultType: "base64", source: source === "camera" ? "CAMERA" : "PHOTOS", correctOrientation: true });
      b64 = await shrink(`data:image/${photo.format || "jpeg"};base64,${photo.base64String}`, max);
    } catch (e2) {
      if (!/cancel/i.test(e2?.message || "")) toast(`Couldn't open the ${source === "camera" ? "camera" : "photos"}: ${e2?.message || e?.message || "unknown error"}`);
      return null;
    }
  }
  return b64 || null;
}

function pickFileInBrowser(max = 1024) {
  return new Promise((resolve) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.capture = "environment";
    i.onchange = () => {
      const f = i.files[0]; if (!f) return resolve(null);
      const r = new FileReader();
      r.onload = () => shrink(r.result, max).then(resolve, () => { toast("Couldn't read that photo. Try another one."); resolve(null); });
      r.onerror = () => { toast("Couldn't read that photo. Try another one."); resolve(null); };
      r.readAsDataURL(f);
    };
    i.oncancel = () => resolve(null);
    i.click();
  });
}
function shrink(dataUrl, max = 1024) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.75).split(",")[1]);
    };
    img.onerror = () => reject(new Error("Couldn't read that photo."));
    img.src = dataUrl;
  });
}

async function typeMeal() {
  if (!state.me.access.allowed) return showPaywall();
  if (!(await aiConsent())) return;
  const panel = openSheet(`<h1>What did you eat?</h1><textarea id="desc" rows="3" maxlength="500" placeholder="e.g. 2 scrambled eggs, a slice of toast and half an avocado"></textarea>
    <button class="big" id="send" style="margin-top:12px">Check it</button>`);
  panel.querySelector("#desc").focus();
  panel.querySelector("#send").onclick = () => { const text = panel.querySelector("#desc").value.trim(); if (text) { closeSheet(); sendMeal({ text }, "Sprout is checking your meal…"); } };
}

async function sendMeal(body, waitMsg) {
  const panel = openSheet(`<div class="center">${sprout("happy", 1, 90)}<div class="spinner"></div><p class="muted">${esc(waitMsg)}</p></div>`);
  try {
    const m = await api("/meals", { body: { day: state.day, ...body } });
    state.hist = null;
    if (m.name) await savePrefs({ book: remember(state.prefs.book, m) });
    tap("MEDIUM");
    panel.innerHTML = `<div class="grab"></div><div class="center">${sprout(m.protein_g >= 25 ? "proud" : "happy", Math.min(5, Math.round(m.protein_g / 10)), 90)}</div>
      <div class="card result"><div class="num"><span data-count="${Math.round(m.protein_g)}">${Math.round(m.protein_g)}</span><small> g protein</small></div><h1 style="font-size:1.3rem;margin:.4em 0 .2em">${esc(m.name)}</h1>
      <p class="muted">${Math.round(m.fiber_g)} g fiber · ${m.calories} calories · AI estimate</p>
      ${m.gentle === true ? `<p class="gentle ok">🌿 Usually gentle on a GLP-1 stomach</p>` : m.gentle === false ? `<p class="gentle heavy">⚠︎ ${esc(m.gentle_note || "This one may sit heavy. Eat slowly and stop at comfortable.")}</p>` : ""}</div>
      ${m.tip ? `<div class="bubble" style="margin:10px 0 14px">${esc(m.tip)}</div>` : ""}
      <button class="big purple" data-close>Nice!</button><p class="center"><button class="link" id="pin">☆ Pin to your usuals</button> · <button class="link" id="fix">Numbers look off? Edit</button></p>`;
    panel.querySelector("#fix").onclick = () => editMeal({ ...m });
    panel.querySelector("#pin").onclick = (ev) => { if (!isStarred(state.prefs.book, m.name)) toggleUsual(m.name, ev.target); };
    countUp(panel);
    lastLeaves = lastLeaves ?? 0;
    // The meal is saved. A failed account refresh must not hide that or invite a second, paid check.
    api("/me").then((me) => { if (state.me) state.me = me; }).catch(() => {}).finally(() => today());
  } catch (e) { if (e.quiet) return; panel.innerHTML = `<div class="grab"></div><p class="err">${esc(e.message)}</p><button data-close>OK</button>`; }
}

function editMeal(m) {
  const local = String(m.id).startsWith("local-");
  const panel = openSheet(`<h1>Edit meal</h1>${local ? `<p class="small muted">Saved on this phone. It syncs when you're back online.</p>` : `<form id="em">
    <label for="mn">Name</label><input id="mn" name="name" value="${esc(m.name)}" maxlength="80">
    <div class="row"><div><label for="mp">Protein g</label><input id="mp" name="protein_g" type="number" inputmode="decimal" value="${Math.round(m.protein_g)}"></div>
    <div><label for="mf">Fiber g</label><input id="mf" name="fiber_g" type="number" inputmode="decimal" value="${Math.round(m.fiber_g)}"></div>
    <div><label for="mc">Calories</label><input id="mc" name="calories" type="number" inputmode="numeric" value="${m.calories}"></div></div>
    <p class="err" id="err"></p><button class="big">Save</button></form>`}<button class="ghost" id="star" style="margin-top:10px">${isStarred(state.prefs.book, m.name) ? "★ In your usuals" : "☆ Pin to your usuals"}</button><button class="danger" id="del" style="margin-top:10px">Delete meal</button>`);
  panel.querySelector("#star").onclick = async (ev) => { await savePrefs({ book: remember(state.prefs.book, m, { bump: false }) }); toggleUsual(m.name, ev.target); };
  panel.querySelector("#em")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    try {
      const body = { name: f.name, protein_g: +f.protein_g, fiber_g: +f.fiber_g, calories: Math.round(+f.calories) };
      await api(`/meals/${m.id}`, { method: "PUT", body });
      const fav = isStarred(state.prefs.book, m.name) || isStarred(state.prefs.book, body.name);
      await savePrefs({ book: starMeal(remember(state.prefs.book, body), body.name, fav) });
      state.hist = null; closeSheet(); today();
    }
    catch (err) { panel.querySelector("#err").textContent = err.message; }
  });
  panel.querySelector("#del").onclick = async () => { try { await removeItem("/meals", m.id); closeSheet(); toast("Meal deleted"); today(); } catch (err) { toast(err.message); } };
}

async function ideas() {
  if (!state.me.access.allowed) return showPaywall();
  if (!(await aiConsent())) return;
  const panel = openSheet(`<div class="center">${sprout("happy", 2, 90)}<div class="spinner"></div><p class="muted">Sprout is thinking about your next bite…</p></div>`);
  try {
    const r = await api("/ideas", { body: { day: state.day } });
    panel.innerHTML = `<div class="grab"></div><div class="buddy" style="grid-template-columns:auto 1fr">${sprout("happy", 2, 70)}<div class="bubble">Here's what I'd eat next, based on today's protein, fiber and how you feel.</div></div>${r.ideas.map((i) => `<div class="card idea"><b>${esc(i.name)}</b>
      <p class="small"><span class="pill">${Math.round(i.protein_g)} g protein</span> · ${Math.round(i.fiber_g)} g fiber</p><p>${esc(i.why)}</p><p class="small muted">${esc(i.how)}</p></div>`).join("")}
      <p class="legal">General food ideas, not medical advice. If side effects are severe or don't stop, call your doctor.</p><button class="ghost" data-close>Close</button>`;
    state.me = await api("/me");
  } catch (e) { if (!e.quiet) panel.innerHTML = `<div class="grab"></div><p class="err">${esc(e.message)}</p><button data-close>OK</button>`; }
}

// ---------- Progress ----------
function lineChart(points, { goal = null, w = 320, h = 140 } = {}) {
  if (points.length < 2) return "";
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y).concat(goal ? [goal] : []);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
  const X = (x) => 8 + ((x - x0) / (x1 - x0 || 1)) * (w - 16), Y = (y) => 10 + (1 - (y - y0) / (y1 - y0 || 1)) * (h - 24);
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(" ");
  const area = `${d} L${X(x1).toFixed(1)} ${h - 14} L${X(x0).toFixed(1)} ${h - 14} Z`;
  const last = points[points.length - 1];
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Weight trend">
    <defs><linearGradient id="wg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7c5cff" stop-opacity=".28"/><stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></linearGradient></defs>
    ${goal ? `<line x1="8" x2="${w - 8}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#5cc98a" stroke-width="2" stroke-dasharray="5 5"/><text x="${w - 10}" y="${Y(goal) - 5}" text-anchor="end" class="lbl">goal ${goal}</text>` : ""}
    <path d="${area}" fill="url(#wg)"/><path d="${d}" fill="none" stroke="#7c5cff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${X(last.x)}" cy="${Y(last.y)}" r="5" fill="#7c5cff" stroke="#fff" stroke-width="2.5"/></svg>`;
}
function levelChart(shots, medication) {
  const to = addDays(localDay(), 7), from = addDays(localDay(), -21);
  const lv = medLevels(shots.filter((s) => s.day >= addDays(from, -56)), medication, addDays(from, -56), to).slice(-57);
  if (!lv.some((p) => p.v > 0)) return "";
  const w = 320, h = 110, n = lv.length - 1, X = (i) => 6 + (i / n) * (w - 12), Y = (v) => 8 + (1 - v) * (h - 26);
  const todayI = n - 14; // 7 days (14 half-days) ahead
  const path = (a, b) => lv.slice(a, b + 1).map((p, i) => `${i ? "L" : "M"}${X(a + i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(" ");
  const shotXs = shots.filter((s) => s.day >= from && s.day <= localDay()).map((s) => { const i = lv.length - 1 - 14 - ((new Date(localDay()) - new Date(s.day)) / 864e5) * 2; return X(i); });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Estimated medicine level">
    <path d="${path(0, todayI)} L${X(todayI)} ${h - 18} L${X(0)} ${h - 18} Z" fill="#ece6ff"/>
    <path d="${path(0, todayI)}" fill="none" stroke="#7c5cff" stroke-width="3" stroke-linecap="round"/>
    <path d="${path(todayI, n)}" fill="none" stroke="#7c5cff" stroke-width="3" stroke-dasharray="4 5" stroke-linecap="round" opacity=".6"/>
    ${shotXs.map((x) => `<circle cx="${x}" cy="${h - 10}" r="4" fill="#231942"/>`).join("")}
    <line x1="${X(todayI)}" x2="${X(todayI)}" y1="4" y2="${h - 16}" stroke="#231942" stroke-width="1.5" stroke-dasharray="2 3"/>
    <text x="${X(todayI)}" y="${h - 2}" text-anchor="middle" class="lbl">today</text></svg>`;
}
const FLOWER = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="5" r="4" fill="#ff9fb8"/><circle cx="15" cy="10" r="4" fill="#ff9fb8"/><circle cx="10" cy="15" r="4" fill="#ff9fb8"/><circle cx="5" cy="10" r="4" fill="#ff9fb8"/><circle cx="10" cy="10" r="3.2" fill="#ffc83d"/></svg>`;
const SPROUTLING = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17 V10" stroke="#5cc98a" stroke-width="2" stroke-linecap="round"/><path d="M10 11 C6 6 3 9 5 11 C7 13 9 12 10 11Z M10 10 C14 5 17 8 15 10 C13 12 11 11 10 10Z" fill="#7ad9a2"/></svg>`;
const BADGE_ICONS = { "first-meal": "🍽️", "first-shot": "💉", "protein-1": "🌸", "streak-3": "🔥", "streak-7": "🏆", "strong-2": "💪", "water-5": "💧", "weigh-4": "📈" };
const badgeIcon = (id) => `<span>${BADGE_ICONS[id] || "🌱"}</span>`;

async function progress() {
  const gen = ++state.gen;
  screen.innerHTML = `<h1>Progress</h1>${skeleton(3)}`;
  let h;
  try { h = await history(); if (gen !== state.gen || !state.me) return; } catch (e) { if (gen !== state.gen || !state.me) return; screen.innerHTML = `<h1>Progress</h1><p class="err">${esc(e.message)}</p>`; return; }
  const g = h.goals, days = h.days, last14 = days.slice(-14);
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const weights = myWeights().filter((w) => w.day >= addDays(localDay(), -180));
  const streak = proteinStreak(days, g.protein);
  const got = new Set(earnedBadges({ days, goals: g, weights: myWeights().length }));
  const shots = (await myShots()).filter((s) => s.label !== "pill");
  if (gen !== state.gen) return;
  const showLevel = !pill() && !stopped() && shots.length;
  const pattern = !pill() ? cyclePattern(days) : { text: "" };
  const letter = weeklyLetter(days, g, state.me.name);
  const max = Math.max(g.protein, ...last14.map((d) => d.protein_g)) || 1;
  const hit = last14.filter((d) => d.protein_g >= g.protein).length;
  const garden = days.slice(-28);
  const flowers = garden.filter((d) => d.protein_g >= g.protein).length;
  const pots = gardenPots(days, g.protein);
  const keep = keeping(ws), range = keepRange(ws), ms = keep ? maintainStatus(myWeights(), range) : null;
  screen.innerHTML = `<h1>Progress</h1>
    <div class="card">
      ${ws ? `<div class="stat"><div><div class="big-num">${ws.lost > 0 ? "−" : ws.lost < 0 ? "+" : ""}${Math.abs(ws.lost)}<small> lb</small></div><p class="small muted">${ws.count > 1 ? `${Math.abs(ws.pct)}% ${ws.lost >= 0 ? "down" : "up"} since ${dayLabel(ws.first)}${ws.perWeek > 0 ? ` · ${ws.perWeek} lb a week` : ""}` : "Your starting point. Weigh in weekly."}</p></div>
        <button class="small purple" id="weigh">Weigh in</button></div>
        ${lineChart(weights.map((w) => ({ x: new Date(w.day).getTime(), y: w.lb })), { goal: state.prefs.goalWeight })}
        ${ws.toGo != null ? `<p class="small muted">${ws.toGo > 0 ? `${ws.toGo} lb to your ${state.prefs.goalWeight} lb goal.` : "You reached your goal weight! Now protein and strength help you stay here."}</p>` : ""}
        ${ws.regain && !keep ? `<p class="small hint">Up a little from your low of ${ws.lowest} lb. Common, especially when doses change. Keep protein and strength steady, and tell your doctor if it keeps climbing.</p>` : ""}`
      : `<div class="stat"><div><b>Your weight trend</b><p class="small muted">Weigh in once a week and Sprout draws the line.</p></div><button class="small purple" id="weigh">Weigh in</button></div>`}
    </div>
    ${photosCard()}
    ${keep ? `<div class="card"><div class="weekhead"><b>Keep it off</b><button class="link small" id="range">${range ? `${range.low}–${range.high} lb` : "Set range"}</button></div>
      ${ms ? `<p><b class="${ms.state === "in" ? "good" : "warn"}">${ms.state === "in" ? "In your range" : ms.state === "above" ? `${ms.over} lb above your range` : "Below your range"}</b></p>
      <p class="small muted">In range on ${ms.inRange} of ${ms.of} weigh-in${ms.of === 1 ? "" : "s"} in the last 4 weeks.</p>
      ${ms.state === "above" ? `<p class="small hint">Small and early is the easy time to steer: protein first, two strength days, and tell your doctor if it keeps climbing.</p>` : ""}` : `<p class="small muted">Weigh in weekly and Sprout shows how often you stay in range.</p>`}
      <button class="ghost small" id="plan" style="margin-top:8px">My keep-it-off plan</button></div>` : ""}
    <div class="card"><div class="weekhead"><b>Sprout's garden</b><span class="pill">${streak ? `${streak}-day protein streak` : flowers ? `${flowers} flower${flowers > 1 ? "s" : ""} so far` : "Plant your first flower"}</span></div>
      ${(() => { const gr = growStage(mergeGoalDays(state.prefs.goalDays, days, g.protein).length); return `<div class="grow">${sprout("happy", 3, 64, gr.stage)}<div><b>Sprout is a ${esc(gr.name)}</b><p class="small muted">${gr.next ? `${gr.toNext} more protein day${gr.toNext === 1 ? "" : "s"} to grow into a ${esc(gr.next)}.` : "Fully grown. Every protein day keeps it blooming."}</p></div></div>`; })()}
      <p class="small muted">A flower for every protein day. Five in one week fills a pot: <b>${pots ? `${pots} pot${pots > 1 ? "s" : ""} grown 🪴` : "your first pot is waiting"}</b>.</p>
      <div class="garden">${garden.map((d) => `<div class="${d.protein_g >= g.protein ? "hit" : d.protein_g > 0 ? "some" : ""}" title="${d.day}">${d.protein_g >= g.protein ? FLOWER : d.protein_g > 0 ? SPROUTLING : ""}</div>`).join("")}</div>
      <div class="badges">${BADGES.map(([id, name, how]) => `<div class="badge ${got.has(id) ? "on" : ""}" title="${esc(how)}">${badgeIcon(id)}<b>${esc(name)}</b>${got.has(id) ? "" : `<small>${esc(how)}</small>`}</div>`).join("")}</div>
    </div>
    ${showLevel ? `<div class="card"><div class="weekhead"><b>Your shot cycle</b><span class="small muted">${esc(state.me.medication || "")}</span></div>
      ${levelChart(shots, state.me.medication) || `<p class="small muted">${knownDrug(state.me.medication) ? "Log a shot to see your curve." : "The curve is only drawn for Ozempic, Wegovy, Mounjaro and Zepbound, where the half-life is published."}</p>`}
      <p class="small muted">Rough estimate from your logged shots and the medicine's published half-life. Not a blood test. <button class="link small" id="howlv">How this works</button></p>
      ${pattern.text ? `<p class="small hint">🌿 ${esc(pattern.text)}</p>` : `<p class="small muted">Log how you feel for 2 shot weeks and Sprout will spot your rough days.</p>`}</div>` : ""}
    ${letter ? `<section class="letter"><div class="top">${sprout("proud", letter.leaves, 56)}<h3>Your week, from Sprout</h3></div>
      <p>${esc(letter.greeting)}</p><ul>${letter.lines.map((l) => `<li>${esc(l)}</li>`).join("")}${strengthThisWeek(days) ? `<li>${strengthThisWeek(days)} strength session${strengthThisWeek(days) > 1 ? "s" : ""} this week. Your muscles thank you.</li>` : ""}</ul>
      <p class="sig">Proud of you. Same time next week? — Sprout</p></section>` : ""}
    <div class="card"><b>Protein, last 14 days</b><p class="small muted">Goal hit on ${hit} of 14 days</p>
      <div class="bars">${last14.map((d) => `<div class="${d.protein_g >= g.protein ? "hit" : ""}" style="height:${Math.round((d.protein_g / max) * 100)}%" title="${d.day}: ${d.protein_g} g"></div>`).join("")}</div>
      <div class="bars-x">${last14.map((d) => `<span>${+d.day.slice(8)}</span>`).join("")}</div></div>
    <div class="card"><table><tr><th>Day</th><th>Protein</th><th>Water</th><th></th></tr>
      ${last14.slice().reverse().map((d) => `<tr><td>${dayLabel(d.day)}</td><td>${Math.round(d.protein_g)} g</td><td>${Math.round(d.water_oz)} oz</td><td>${d.shot ? (pill() ? "💊" : "💉") : ""}${d.strength ? " 💪" : ""}${Object.keys(d.symptoms || {}).length ? " ⚠︎" : ""}</td></tr>`).join("")}</table></div>
    <button class="big purple" id="doc">Summary for my doctor</button>
    <button class="ghost" id="csv" style="margin-top:10px">Export my data (spreadsheet)</button>
    <p class="small muted center">Both are free, always. Your data is yours.</p>`;
  countUp(screen);
  $("#range")?.addEventListener("click", rangeSheet);
  $("#plan")?.addEventListener("click", keepPlan);
  $("#howlv")?.addEventListener("click", howLevels);
  $("#csv").onclick = exportCSV;
  $("#weigh").onclick = weighIn;
  wirePhotos();
  $("#doc").onclick = () => {
    const text = doctorSummary(days.slice(-28), g, state.me.medication, { weight: ws, pattern: pattern.text });
    const panel = openSheet(`<h1>Summary for your doctor</h1><p class="small muted">Last 4 weeks.</p><textarea rows="10" readonly>${esc(text)}</textarea><button class="big purple" id="pdf" style="margin-top:10px">Save or send as PDF</button><button class="ghost" id="share" style="margin-top:8px">Share as text</button>`);
    panel.querySelector("#pdf").onclick = async () => {
      const day = localDay();
      const pdf = textPdf("My GLP-1 summary", `Made on ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}\n\n${text}`, { footer: "Made with Sately. Not medical advice" });
      const name = `GLP-1-summary-${day}.pdf`;
      try {
        if (P.Filesystem && P.Share && !DEMO) {
          const f = await P.Filesystem.writeFile({ path: name, data: btoa(pdf), directory: "CACHE" });
          await P.Share.share({ title: "My GLP-1 summary", files: [f.uri], dialogTitle: "Send to your doctor or save" });
        } else {
          const bytes = Uint8Array.from(pdf, (c) => c.charCodeAt(0));
          const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), download: name });
          document.body.append(a); a.click(); a.remove(); toast("PDF saved");
        }
      } catch (e) { if (!/cancel/i.test(e?.message || "")) toast("Couldn't make the PDF."); }
    };
    panel.querySelector("#share").onclick = async () => {
      try {
        if (P.Share) await P.Share.share({ title: "My GLP-1 log", text, dialogTitle: "Share with your doctor" });
        else if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); toast("Copied"); }
      } catch {}
    };
  };
}

// ---------- progress photos: saved on the phone only, never uploaded ----------
const photoFiles = {
  path: (id) => `photos/${id}.jpg`,
  async save(id, b64) {
    if (P.Filesystem && !DEMO) await P.Filesystem.writeFile({ path: this.path(id), data: b64, directory: "DATA", recursive: true });
    else localStorage.setItem(`ph_${id}`, b64);
  },
  async load(id) {
    try {
      const b64 = P.Filesystem && !DEMO ? (await P.Filesystem.readFile({ path: this.path(id), directory: "DATA" })).data : localStorage.getItem(`ph_${id}`);
      return b64 ? `data:image/jpeg;base64,${b64}` : null;
    } catch { return null; }
  },
  async remove(id) {
    try { if (P.Filesystem && !DEMO) await P.Filesystem.deleteFile({ path: this.path(id), directory: "DATA" }); else localStorage.removeItem(`ph_${id}`); } catch {}
  },
};
const photoDay = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function photosCard() {
  const list = state.prefs.photos || [], last = list.slice(-4).reverse(), pair = photoPair(list);
  return `<div class="card"><div class="weekhead"><b>Progress photos</b><span class="small muted">🔒 Only on this phone</span></div>
    ${list.length ? `<div class="thumbs">${last.map((p) => `<button data-ph="${esc(p.id)}" aria-label="Photo from ${esc(photoDay(p.day))}"><img alt=""><span>${esc(photoDay(p.day).replace(/,? \d{4}$/, ""))}</span></button>`).join("")}</div>`
      : `<p class="small muted">The scale misses a lot. Same spot, same light, once a month, and you'll see the change for yourself. Photos stay on this phone and are never uploaded.</p>`}
    <div class="row" style="margin-top:10px"><button class="ghost small" id="addph">📷 Add a photo</button>${pair ? `<button class="small purple" id="cmp">Before and now</button>` : ""}</div></div>`;
}

function wirePhotos() {
  for (const b of screen.querySelectorAll("[data-ph]")) {
    photoFiles.load(b.dataset.ph).then((src) => { if (src) b.querySelector("img").src = src; });
    b.onclick = () => viewPhoto(b.dataset.ph);
  }
  $("#addph")?.addEventListener("click", addProgressPhoto);
  $("#cmp")?.addEventListener("click", comparePhotos);
}

function addProgressPhoto() {
  const go = async (source) => {
    closeSheet();
    const b64 = native ? await pickImage(source, 1200) : await pickFileInBrowser(1200).catch(() => null);
    if (!b64) return;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    try {
      await photoFiles.save(id, b64);
      const lb = myWeights().slice(-1)[0]?.lb ?? null;
      await savePrefs({ photos: addPhoto(state.prefs.photos, { id, day: localDay(), lb }) });
      tap("MEDIUM"); toast(state.prefs.photos.length > 1 ? "Saved. Tap Before and now to compare." : "First photo saved. Future you will thank you.");
      if (state.tab === "progress") progress();
    } catch (e) { toast(`Couldn't save the photo: ${e?.message || "unknown error"}`); }
  };
  if (!native) return go("photos");
  const panel = openSheet(`<h1>Progress photo</h1><p class="muted">Tip: same spot, same light, same clothes each time. It stays on this phone.</p>
    <button class="big" id="cam">📷 Take a photo</button><button class="ghost" id="lib" style="margin-top:10px">Choose from photos</button>`);
  panel.querySelector("#cam").onclick = () => go("camera");
  panel.querySelector("#lib").onclick = () => go("photos");
}

async function viewPhoto(id) {
  const p = (state.prefs.photos || []).find((x) => x.id === id); if (!p) return;
  const panel = openSheet(`<h1>${esc(photoDay(p.day))}</h1>${p.lb ? `<p class="muted">${p.lb} lb that day</p>` : ""}
    <img class="photo-big" alt="Progress photo"><button class="ghost" id="delph" style="margin-top:12px">Delete this photo</button>`);
  const src = await photoFiles.load(id); if (src) panel.querySelector("img").src = src;
  const del = panel.querySelector("#delph");
  del.onclick = async () => {
    if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "Tap again to delete for good"; return; }
    await photoFiles.remove(id);
    await savePrefs({ photos: dropPhoto(state.prefs.photos, id) });
    closeSheet(); toast("Photo deleted"); progress();
  };
}

async function comparePhotos() {
  const list = state.prefs.photos || [], pair = photoPair(list); if (!pair) return;
  const opts = list.map((p, i) => `<option value="${i}">${esc(photoDay(p.day))}</option>`).join("");
  const panel = openSheet(`<h1>Before and now</h1>
    <p class="muted" id="cmpnote"></p>
    <div class="cmp"><img id="ca" alt="Before"><img id="cb" alt="Now"><div class="cmp-line"></div></div>
    <input type="range" id="slide" min="0" max="100" value="50" aria-label="Slide between before and now">
    <div class="row"><div><label for="pa">Before</label><select id="pa">${opts}</select></div><div><label for="pb">Now</label><select id="pb">${opts}</select></div></div>`);
  const pa = panel.querySelector("#pa"), pb = panel.querySelector("#pb"), cb = panel.querySelector("#cb"), line = panel.querySelector(".cmp-line");
  pa.value = "0"; pb.value = String(list.length - 1);
  const slide = () => { const v = +panel.querySelector("#slide").value; cb.style.clipPath = `inset(0 0 0 ${v}%)`; line.style.left = `${v}%`; };
  const load = async () => {
    const a = list[+pa.value], b = list[+pb.value];
    const p2 = photoPair([a, b].sort((x, y) => (x.day < y.day ? -1 : 1)));
    panel.querySelector("#cmpnote").textContent = p2 ? `${p2.days ? `${p2.days} day${p2.days === 1 ? "" : "s"} apart` : "Same day"}${p2.lost > 0 ? ` · ${p2.lost} lb down` : ""}. Slide to see the change.` : "Pick two photos.";
    const [sa, sb] = await Promise.all([photoFiles.load(a.id), photoFiles.load(b.id)]);
    if (sa) panel.querySelector("#ca").src = sa; if (sb) cb.src = sb;
  };
  panel.querySelector("#slide").oninput = slide; pa.onchange = load; pb.onchange = load;
  slide(); load();
}

// Spreadsheet of the last 3 months: a file the user can keep, send or open anywhere.
async function exportCSV() {
  try {
    const to = localDay(), from = addDays(to, -89);
    const r = await api(`/summary?from=${from}&to=${to}`);
    const csv = toCSV(mergeDays(r.days, state.outbox), myWeights());
    const name = `sately-${to}.csv`;
    if (P.Filesystem && P.Share && !DEMO) {
      const f = await P.Filesystem.writeFile({ path: name, data: csv, directory: "CACHE", encoding: "utf8" });
      await P.Share.share({ title: "My Sately data", files: [f.uri], dialogTitle: "Save or send your data" });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name; a.click();
      toast("✓ Spreadsheet saved");
    }
  } catch (e) { if (!/cancel/i.test(e?.message || "")) toast(e?.message || "Couldn't export."); }
}

// ---------- Me ----------
function settings() {
  state.gen++;
  const me = state.me, a = me.access, pr = state.prefs;
  screen.innerHTML = `<div class="buddy" style="grid-template-columns:auto 1fr">${sprout("happy", 3, 80)}<div><h1 style="margin:0">${esc(me.name || "You")}</h1><p class="small muted" style="margin:0">${esc(me.medication || "Add your medicine below")}${pr.medStatus !== "on" ? ` · ${pr.medStatus}` : ""}</p></div></div>
    <div class="card"><b>${esc(me.email)}</b><p class="small muted">${!CFG.rcKey ? "Test build: everything unlocked" : a.subscribed ? "Pro: active" : `${a.freeChecksLeft} free AI checks left`}</p>
      ${a.subscribed ? `<button class="ghost small" id="manage">Manage subscription</button>` : `<button class="small" id="sub">See Pro</button>`}
      ${native && CFG.rcKey ? `<button class="link small" id="restore">Restore purchase</button>` : ""}</div>
    <form id="g" class="card"><b>Your plan</b>
      <label for="medication">Your GLP-1 medicine</label>${medSelect(me.medication)}
      <label>Where are you with it?</label>${seg("medStatus", STATUS, pr.medStatus)}
      <div class="row"><div><label for="goalWeight">Goal weight (lb)</label><input id="goalWeight" name="goalWeight" type="number" inputmode="decimal" min="70" max="700" value="${pr.goalWeight ?? ""}"></div>
      <div><label for="proteinGoal">Protein (g/day)</label><input id="proteinGoal" name="proteinGoal" type="number" inputmode="numeric" min="20" max="300" value="${me.proteinGoal}"></div></div>
      <p class="small muted"><span id="psug"></span> <button class="link small" type="button" id="how">How</button></p>
      <div class="row"><div><label for="fiberGoal">Fiber (g/day)</label><input id="fiberGoal" name="fiberGoal" type="number" inputmode="numeric" min="5" max="80" value="${me.fiberGoal}"></div>
      <div><label for="waterGoal">Water (oz/day)</label><input id="waterGoal" name="waterGoal" type="number" inputmode="numeric" min="16" max="200" value="${me.waterGoal}"></div></div>
      <p class="err" id="err"></p><button style="margin-top:12px">Save</button></form>
    <div class="card"><b>Reminders</b>
      ${toggleRow("dose", pill() ? "Daily pill reminder (8 AM)" : "Shot day reminder (9 AM)", pr.reminders.dose)}
      ${toggleRow("protein", "Afternoon protein check (4 PM)", pr.reminders.protein)}
      ${toggleRow("weigh", "Monday weigh-in (8 AM)", pr.reminders.weigh)}</div>
    <div class="card"><b>Apple Health</b>
      <label class="toggle"><span>Sync weight and strength workouts</span><input type="checkbox" id="health" ${pr.health ? "checked" : ""}><i></i></label>
      <p class="small muted">Weights you log go to Apple Health. Weights and strength workouts from other apps fill in here. Health data stays between you and Sately, and is never used for ads or marketing.</p></div>
    <div class="card"><b>AI meal checks</b>
      <label class="toggle"><span>Let Sprout use AI (Anthropic's Claude)</span><input type="checkbox" id="aiok" ${pr.aiOk ? "checked" : ""}><i></i></label>
      <p class="small muted">${esc(AI_WHAT)}</p></div>
    <div class="card"><a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a> · <a href="${CFG.site}/terms" target="_blank">Terms of Use</a></div>
    <button class="ghost" id="out">Log out</button>
    <button class="danger" id="delete" style="margin-top:10px">Delete my account</button>
    <p class="legal center">${esc(CFG.brand)} is a food and habit tracker, not medical advice.</p>`;
  const gw = $("#goalWeight"), sug = () => { const s = proteinFor(gw.value); $("#psug").textContent = s ? `Sprout suggests about ${s} g for a ${gw.value} lb goal.` : ""; };
  gw.oninput = sug; sug();
  $("#how").onclick = () => howProtein(+$("#proteinGoal").value || undefined);
  $("#aiok").onchange = async (e) => { await savePrefs({ aiOk: e.target.checked }); toast(e.target.checked ? "AI meal checks are on." : "AI meal checks are off. Nothing is sent to the AI."); };
  $("#health").onchange = async (e) => {
    if (e.target.checked) { if (!(await healthConnect())) e.target.checked = false; }
    else { await savePrefs({ health: false }); toast("Apple Health sync is off. You can also change access in the Health app."); }
  };
  $("#sub")?.addEventListener("click", () => showPaywall());
  $("#restore")?.addEventListener("click", restore);
  $("#manage")?.addEventListener("click", () => { location.href = "itms-apps://apps.apple.com/account/subscriptions"; });
  $("#g").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    const goalWeight = f.goalWeight ? +f.goalWeight : null;
    try {
      await api("/me", { method: "PUT", body: { name: me.name, medication: f.medication, proteinGoal: +f.proteinGoal, fiberGoal: +f.fiberGoal, waterGoal: +f.waterGoal, goalWeight, medStatus: f.medStatus } });
      await savePrefs({ goalWeight, medStatus: f.medStatus });
      await loadMe(); state.hist = null; scheduleReminders(); toast("Saved"); settings();
    } catch (err) { $("#err").textContent = err.message; }
  };
  document.querySelectorAll("[data-rem]").forEach((c) => (c.onchange = async () => {
    await savePrefs({ reminders: { ...state.prefs.reminders, [c.dataset.rem]: c.checked } });
    if (c.checked && !(await notifyAllowed(true))) { toast("Turn on notifications for Sately in iPhone Settings."); }
    scheduleReminders();
  }));
  $("#out").onclick = () => signOut(false);
  $("#delete").onclick = () => {
    const panel = openSheet(`<h1>Delete your account?</h1><p>This deletes your account and every meal and log right away. It can't be undone.</p>
      ${a.subscribed ? `<p class="small"><b>Your App Store subscription is separate.</b> Cancel it in Settings → your name → Subscriptions so you aren't charged again.</p>` : ""}
      <button class="danger" id="confirm">Delete everything</button>`);
    panel.querySelector("#confirm").onclick = async () => {
      try { await api("/account", { method: "DELETE" }); for (const ph of state.prefs.photos || []) await photoFiles.remove(ph.id); for (const k of ACCOUNT_KEYS) await store.del(K(k)); state.outbox = []; closeSheet(); toast("Account deleted"); await signOut(true); } catch (err) { toast(err.message); }
    };
  };
}

// ---------- start ----------
(async function start() {
  state.prefs = { ...DEFAULT_PREFS };
  state.token = await store.get("token");
  if (!state.token) return welcome();
  const uid = await store.get("uid");
  if (uid) await useAccount(uid);
  try { await sync(); await loadMe(); render(); scheduleReminders(); } catch { return welcome(); }
  healthPull().then((n) => { if (n) render(); });
  // Coming back to the app: send anything saved offline, and jump to a new day.
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || !state.me) return;
    if (state.outbox.length) { await sync(); state.hist = null; }
    if (await healthPull()) render();
    if (state.tab === "today" && state.day !== localDay()) { state.day = localDay(); today(); }
  });
})();
