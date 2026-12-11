// The whole app: sign-in, Today, History, Settings and the paywall.
// Plain modules, no build step: Capacitor copies www/ into the iPhone project as is.
import { esc, localDay, addDays, dayLabel, SYMPTOMS, MEDICATIONS, nextLevel, doctorSummary, SITES, parseShot, shotLabel, nextSite, shotWeek, sprout, sproutMood, sproutSays, weeklyLetter } from "./lib.js";

const CFG = window.APP_CONFIG;
const Cap = window.Capacitor;
// Web previews (a Vercel preview link or ?demo) run on sample data so nothing touches real accounts.
const DEMO = !Cap?.isNativePlatform?.() && (/-git-/.test(location.hostname) || /[?&]demo\b/.test(location.search));
if (DEMO) await import("./demo.js");
const native = DEMO || Boolean(Cap?.isNativePlatform?.());
// Native plugins by name. registerPlugin works without a bundler, so the plugin's own JS isn't needed.
const plugin = (name) => (Cap?.registerPlugin ? Cap.registerPlugin(name) : Cap?.Plugins?.[name]);
const P = DEMO ? window.DEMO_P : native ? { Camera: plugin("Camera"), Haptics: plugin("Haptics"), Preferences: plugin("Preferences"), Purchases: plugin("Purchases") } : {};
const $ = (sel) => document.querySelector(sel);
const screen = $("#screen");

// ---------- storage, haptics, toast ----------
const store = {
  async get(k) { return P.Preferences ? (await P.Preferences.get({ key: k })).value : localStorage.getItem(k); },
  async set(k, v) { return P.Preferences ? P.Preferences.set({ key: k, value: v }) : localStorage.setItem(k, v); },
  async del(k) { return P.Preferences ? P.Preferences.remove({ key: k }) : localStorage.removeItem(k); },
};
const tap = (style = "LIGHT") => { try { P.Haptics?.impact({ style }); } catch {} };
let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2600);
}

// ---------- API ----------
const state = { token: null, me: null, day: localDay(), tab: "today", data: null };

async function api(path, opts = {}) {
  if (DEMO) {
    try { return await window.mockApi(path, opts); }
    catch (e) { if (e.status === 402) { showPaywall(); throw Object.assign(e, { quiet: true }); } throw e; }
  }
  const res = await fetch(CFG.api + path, {
    method: opts.method || (opts.body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(state.token ? { authorization: `Bearer ${state.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).catch(() => { throw new Error("No connection. Check your internet and try again."); });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) { await signOut(true); throw new Error("Please log in again."); }
  if (res.status === 402) { showPaywall(); throw Object.assign(new Error(data.error || "Subscription needed."), { quiet: true }); }
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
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

async function showPaywall() {
  const panel = openSheet(`<div class="center">${sprout("happy", 3, 110)}</div><h1 class="center">Grow with Sprout, free for a week</h1>
    <ul class="bullets"><li>Unlimited meal photo checks</li><li>Feel-better meal ideas for today</li><li>Shot-week tracking and site rotation</li><li>Sprout's weekly letter and your doctor summary</li></ul>
    <div id="pw-body"><div class="spinner"></div></div>`);
  const body = panel.querySelector("#pw-body");
  if (!native || !CFG.rcKey) { body.innerHTML = `<p class="muted">Subscriptions open when the app is in the App Store.</p>`; return; }
  try {
    const off = await P.Purchases.getOfferings();
    const pkg = off.current?.monthly || off.current?.availablePackages?.[0];
    if (!pkg) throw new Error("No plan available right now.");
    const p = pkg.product, intro = p.introPrice;
    const trial = intro && intro.price === 0 ? `${intro.periodNumberOfUnits} ${String(intro.periodUnit).toLowerCase()}${intro.periodNumberOfUnits > 1 ? "s" : ""} free, then ` : "";
    body.innerHTML = `<button class="big purple" id="pw-buy">${trial ? "Try it free" : "Subscribe"}</button>
      <p class="center small muted">${esc(trial)}${esc(p.priceString)} per month. Cancel anytime.</p>
      <button class="link" id="pw-restore">Restore purchase</button>
      <p class="legal">Payment is charged to your Apple ID. The subscription renews automatically each month unless you cancel at least 24 hours before the end of the period, in Settings → your name → Subscriptions. ${trial ? "When the free trial ends, the paid subscription starts. " : ""}
      <a href="${CFG.site}/terms" target="_blank">Terms of Use</a> · <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a></p>`;
    body.querySelector("#pw-buy").onclick = () => buy(pkg);
    body.querySelector("#pw-restore").onclick = restore;
  } catch (e) { body.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

async function afterPurchase() {
  state.me = await api("/me?refresh=1");
  closeSheet();
  if (state.me.access.subscribed) { tap("MEDIUM"); toast("You're all set. Welcome!"); }
  render();
}
async function buy(pkg) {
  try { await P.Purchases.purchasePackage({ aPackage: pkg }); await afterPurchase(); }
  catch (e) { if (!e?.userCancelled && !/cancel/i.test(e?.message || "")) toast(e.message || "Purchase didn't go through."); }
}
async function restore() {
  try { await P.Purchases.restorePurchases(); await afterPurchase(); if (!state.me.access.subscribed) toast("No subscription found for this Apple ID."); }
  catch (e) { toast(e.message || "Couldn't restore."); }
}

// ---------- sheet ----------
function openSheet(html) {
  const s = $("#sheet");
  s.innerHTML = `<div class="panel" role="dialog" aria-modal="true"><div class="grab"></div>${html}<button class="ghost" data-close style="margin-top:14px">Close</button></div>`;
  s.hidden = false;
  s.onclick = (e) => { if (e.target === s || e.target.closest("[data-close]")) closeSheet(); };
  return s.querySelector(".panel");
}
function closeSheet() { $("#sheet").hidden = true; $("#sheet").innerHTML = ""; }

// ---------- sign in ----------
function welcome() {
  $("#tabs").hidden = true;
  screen.innerHTML = `<section class="hero">
    <div class="logo">${esc(CFG.brand)}</div>
    ${sprout("happy", 2, 150)}
    <h1>Meet Sprout, your GLP-1 buddy</h1>
    <p class="muted">Snap your plate, hit your protein and feel better through every shot week.</p>
    <ul class="bullets">
      <li>Photo to protein and fiber in seconds</li>
      <li>Kind meal ideas for queasy or no-appetite days</li>
      <li>Your shot week, injection sites and a summary for your doctor</li>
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
      if (signup) onboarding(); else { state.tab = "today"; render(); }
    } catch (err) { $("#err").textContent = err.message; btn.disabled = false; }
  };
}

function goalsForm(me) {
  return `<label for="medication">Your GLP-1 medicine</label>
    <select id="medication" name="medication"><option value="">Choose one</option>${MEDICATIONS.map((m) => `<option ${me.medication === m ? "selected" : ""}>${m}</option>`).join("")}</select>
    <label for="proteinGoal">Daily protein goal (grams)</label><input id="proteinGoal" name="proteinGoal" type="number" inputmode="numeric" min="20" max="300" value="${me.proteinGoal}">
    <p class="small muted">Many dietitians suggest about 0.7 to 1 gram per pound of your goal weight. Ask yours what fits you.</p>
    <label for="fiberGoal">Daily fiber goal (grams)</label><input id="fiberGoal" name="fiberGoal" type="number" inputmode="numeric" min="5" max="80" value="${me.fiberGoal}">
    <label for="waterGoal">Daily water goal (oz)</label><input id="waterGoal" name="waterGoal" type="number" inputmode="numeric" min="16" max="200" value="${me.waterGoal}">`;
}
const readGoals = (form) => {
  const f = Object.fromEntries(new FormData(form).entries());
  return { name: state.me.name, medication: f.medication, proteinGoal: +f.proteinGoal, fiberGoal: +f.fiberGoal, waterGoal: +f.waterGoal };
};

function onboarding() {
  $("#tabs").hidden = true;
  screen.innerHTML = `<div class="center">${sprout("happy", 1, 90)}</div><h1>Let's set your daily goals</h1><p class="muted">Sprout grows as you hit them. You can change these anytime.</p>
    <form id="g">${goalsForm(state.me)}<p class="err" id="err"></p><button class="big purple">Save and start</button></form>`;
  $("#g").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/me", { method: "PUT", body: readGoals(e.target) }); await loadMe(); state.tab = "today"; render(); }
    catch (err) { $("#err").textContent = err.message; }
  };
}

async function loadMe() { state.me = await api("/me"); await rcSetup(); }
// Recent shots: from the server when it sends them, else the ones remembered on this phone.
async function myShots() {
  if (Array.isArray(state.me?.shots)) return state.me.shots;
  try { return JSON.parse((await store.get("shots")) || "[]"); } catch { return []; }
}
async function rememberShot(day, label) {
  const list = [{ day, label }, ...(await myShots())].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 4);
  await store.set("shots", JSON.stringify(list));
}

async function signOut(silent) {
  if (!silent) await api("/auth/logout", { body: {} }).catch(() => {});
  state.token = null; state.me = null; await store.del("token");
  if (rcReady) P.Purchases.logOut().catch(() => {});
  welcome();
}

// ---------- tabs ----------
function render() {
  $("#tabs").hidden = false;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === state.tab));
  ({ today, history, settings })[state.tab]();
}
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => { state.tab = b.dataset.tab; tap(); render(); }));

// ---------- Today ----------
const FACES = [
  ["good", "Great", `<circle cx="15" cy="15" r="13" fill="#ffc83d"/><circle cx="10.5" cy="13" r="1.8" fill="#231942"/><circle cx="19.5" cy="13" r="1.8" fill="#231942"/><path d="M10 18 Q15 23 20 18" stroke="#231942" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  ["nausea", "Queasy", `<circle cx="15" cy="15" r="13" fill="#b7e4c7"/><circle cx="10.5" cy="13" r="1.8" fill="#231942"/><circle cx="19.5" cy="13" r="1.8" fill="#231942"/><path d="M10 20 Q12.5 17 15 20 Q17.5 23 20 20" stroke="#231942" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  ["no appetite", "No appetite", `<circle cx="15" cy="15" r="13" fill="#d9d2f7"/><path d="M8.5 13 h4 M17.5 13 h4 M11 20 h8" stroke="#231942" stroke-width="2" stroke-linecap="round"/>`],
];
const CAMERA_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5"/></svg>`;
let lastLeaves = null;

async function today() {
  if (!state.data) screen.innerHTML = `<div class="spinner"></div>`;
  try { state.data = await api(`/day?day=${state.day}`); } catch (e) { screen.innerHTML = `<p class="err">${esc(e.message)}</p><button id="retry">Try again</button>`; $("#retry").onclick = today; return; }
  const { totals: t, goals: g, meals, logs } = state.data;
  const a = state.me.access;
  const isToday = state.day === localDay();
  const queasy = !!t.symptoms.nausea, lowApp = !!t.symptoms["no appetite"];
  const shots = await myShots();
  const week = shotWeek(shots[0]?.day, state.day);
  const pct = g.protein ? t.protein_g / g.protein : 0;
  const leaves = Math.min(5, Math.floor(pct * 5));
  const grew = lastLeaves !== null && leaves > lastLeaves; lastLeaves = leaves;
  const says = isToday
    ? sproutSays({ name: state.me.name, hour: new Date().getHours(), proteinLeft: g.protein - t.protein_g, queasy, lowAppetite: lowApp, week, shotLogged: t.shot, mealsCount: meals.length })
    : `Here's how ${dayLabel(state.day).toLowerCase() === "yesterday" ? "yesterday" : dayLabel(state.day)} went.`;
  const feeling = queasy ? "nausea" : lowApp ? "no appetite" : meals.length || t.water_oz ? "good" : "";
  const drops = Math.max(4, Math.min(12, Math.round(g.water / 8)));
  const full = Math.min(drops, Math.floor(t.water_oz / 8));
  const lastSite = parseShot(shots[0]?.label).site;
  screen.innerHTML = `
    <div class="daybar"><button id="prev" aria-label="Previous day">‹</button><h1>${dayLabel(state.day)}</h1><button id="next" aria-label="Next day" ${isToday ? "disabled" : ""}>›</button></div>
    <section class="buddy">
      ${sprout(sproutMood({ proteinPct: pct, queasy, lowAppetite: lowApp }), leaves, 96)}
      <div class="bubble">${esc(says)}</div>
      <div class="faces" role="group" aria-label="How do you feel?">${FACES.map(([k, l, svg]) => `<button data-f="${k}" class="${feeling === k ? "on" : ""}" aria-pressed="${feeling === k}"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">${svg}</svg>${l}</button>`).join("")}</div>
    </section>
    <div class="card">
      <div class="weekhead"><b>${week.due ? (week.since === null ? "Your shot week" : `${week.since} days since your last shot`) : week.dayOfWeek === 1 ? "Shot day" : `Day ${week.dayOfWeek} of your shot week`}</b>
        ${t.shot ? `<span class="pill">✓ Shot logged</span>` : `<button class="small purple" id="shot">Log shot</button>`}</div>
      <div class="week">${week.days.map((d) => `<div class="${d.shot ? "shot" : ""} ${d.day === state.day ? "now" : ""}">${d.letter}<span>${d.shot ? "💉" : d.n}</span></div>`).join("")}</div>
      ${lastSite ? `<p class="small muted" style="margin-top:8px">Last site: ${esc(lastSite)}. Next: ${esc(nextSite(shots))}.</p>` : ""}
    </div>
    <div class="card">
      <div class="goal"><div class="t">Protein ${Math.round(t.protein_g)} / ${g.protein} g<span>${pct >= 1 ? "Goal hit 🌱" : `${5 - leaves} ${5 - leaves === 1 ? "leaf" : "leaves"} to grow`}</span></div><div class="meter"><i style="width:${Math.min(100, pct * 100)}%;background:linear-gradient(90deg,#7c5cff,#a48bff)"></i></div></div>
      <div class="goal"><div class="t">Fiber ${Math.round(t.fiber_g)} / ${g.fiber} g<span>${t.fiber_g >= g.fiber ? "Done" : "Beans, berries, chia"}</span></div><div class="meter"><i style="width:${Math.min(100, (t.fiber_g / g.fiber) * 100)}%;background:#ff9f43"></i></div></div>
      <div class="goal"><div class="t">Water ${Math.round(t.water_oz)} / ${g.water} oz<span>Tap a drop for 8 oz</span></div><div class="drops" id="drops">${[...Array(drops)].map((_, i) => `<button class="${i < full ? "full" : ""}" aria-label="Add 8 ounces of water"></button>`).join("")}</div></div>
    </div>
    <button class="big purple snap" id="snap">${CAMERA_ICON}Show Sprout your plate</button>
    <div class="row" style="margin-top:10px"><button class="ghost" id="type">Type a meal</button><button class="ghost" id="ideas">💡 What to eat</button></div>
    ${!a.subscribed ? `<p class="small muted center" style="margin-top:8px">${a.freeChecksLeft} free check${a.freeChecksLeft === 1 ? "" : "s"} left · <button class="link small" id="upgrade">Start free week</button></p>` : ""}
    <h2>Meals</h2>
    <div class="card" id="meals">${meals.length ? meals.map(mealRow).join("") : `<p class="muted">Nothing yet. Snap your next plate and Sprout will read it.</p>`}</div>
    <details class="more"${Object.keys(t.symptoms).some((k) => k !== "nausea" && k !== "no appetite") ? " open" : ""}><summary>More side effects</summary>
      <p class="small muted">Tap to rate: once mild, twice moderate, three times bad.</p>
      <div class="chips" id="symptoms">${SYMPTOMS.map((s) => { const l = t.symptoms[s] || 0; return `<button class="chip l${l}" data-s="${s}">${s}${l ? " " + "•".repeat(l) : ""}</button>`; }).join("")}</div>
    </details>
    <p class="legal center">Estimates from AI can be off. Not medical advice.</p>`;
  if (grew) { tap("MEDIUM"); toast(pct >= 1 ? "Protein goal hit! Sprout is so proud." : "Sprout grew a new leaf!"); }
  $("#prev").onclick = () => { state.day = addDays(state.day, -1); today(); };
  $("#next").onclick = () => { if (!isToday) { state.day = addDays(state.day, 1); today(); } };
  $("#snap").onclick = snapMeal;
  $("#type").onclick = typeMeal;
  $("#ideas").onclick = ideas;
  document.querySelectorAll("#drops button").forEach((b, i) => (b.onclick = () => (i < full ? removeLogs(logs.filter((l) => l.kind === "water").slice(-1)) : addLog({ kind: "water", amount: 8 }, "Water added"))));
  $("#upgrade")?.addEventListener("click", showPaywall);
  $("#shot")?.addEventListener("click", shotSheet);
  document.querySelectorAll(".faces button").forEach((b) => (b.onclick = () => setFeeling(b.dataset.f)));
  document.querySelectorAll("#symptoms button").forEach((b) => (b.onclick = () => rateSymptom(b.dataset.s)));
  document.querySelectorAll("[data-meal]").forEach((b) => (b.onclick = () => editMeal(meals.find((m) => m.id === b.dataset.meal))));
}

// The three faces: Queasy and No appetite log a mild symptom; Great clears both.
async function setFeeling(f) {
  const logs = state.data.logs.filter((l) => l.kind === "symptom" && (l.label === "nausea" || l.label === "no appetite"));
  try {
    const turnOff = f !== "good" && logs.some((l) => l.label === f);
    for (const l of logs) if (f === "good" || l.label === f) await api(`/logs/${l.id}`, { method: "DELETE" });
    if (f !== "good" && !turnOff) await api("/logs", { body: { day: state.day, kind: "symptom", label: f, amount: 1 } });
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
    <button class="big purple" id="save" style="margin-top:14px">Log shot</button>`);
  const pick = (s) => { site = s; panel.querySelectorAll(".site").forEach((g) => g.classList.toggle("on", g.dataset.site === s)); panel.querySelector("#site-name").textContent = s; };
  panel.querySelectorAll(".site").forEach((g) => { g.onclick = () => { tap(); pick(g.dataset.site); }; g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") pick(g.dataset.site); }; });
  pick(site);
  panel.querySelector("#save").onclick = async () => {
    try {
      const label = shotLabel(panel.querySelector("#dose").value, site);
      await api("/logs", { body: { day: state.day, kind: "shot", label } });
      await rememberShot(state.day, label);
      closeSheet(); tap("MEDIUM"); toast("Shot logged. Sprout will track your week.");
      state.me = await api("/me"); today();
    } catch (e) { toast(e.message); }
  };
}

const mealRow = (m) => `<div class="meal"><div><div class="n">${esc(m.name)}</div>
  <div class="m"><span class="pill">${Math.round(m.protein_g)} g protein</span> · ${Math.round(m.fiber_g)} g fiber · ${m.calories} cal</div>
  ${m.tip ? `<div class="tip">${esc(m.tip)}</div>` : ""}</div><button class="link small" data-meal="${esc(m.id)}" aria-label="Edit ${esc(m.name)}">Edit</button></div>`;

async function addLog(body, msg) {
  try { await api("/logs", { body: { day: state.day, ...body } }); tap(); toast(msg); today(); } catch (e) { if (!e.quiet) toast(e.message); }
}
async function removeLogs(list) {
  try { for (const l of list) await api(`/logs/${l.id}`, { method: "DELETE" }); today(); } catch (e) { toast(e.message); }
}
async function rateSymptom(name) {
  const logs = state.data.logs.filter((l) => l.kind === "symptom" && l.label === name);
  const next = nextLevel(state.data.totals.symptoms[name] || 0);
  try {
    for (const l of logs) await api(`/logs/${l.id}`, { method: "DELETE" });
    if (next) await api("/logs", { body: { day: state.day, kind: "symptom", label: name, amount: next } });
    tap(); today();
  } catch (e) { toast(e.message); }
}

// Photo → shrink to 1024px JPEG on the phone → server → AI.
async function snapMeal() {
  if (!state.me.access.allowed) return showPaywall();
  if (!native) { const b64 = await pickFileInBrowser().catch(() => null); if (b64) await sendMeal({ image: b64 }, "Sprout is reading your plate…"); return; }
  const panel = openSheet(`<h1>Add a meal</h1>
    <button class="big" id="cam">📷 Take a photo</button>
    <button class="ghost" id="lib" style="margin-top:10px">Choose from photos</button>`);
  panel.querySelector("#cam").onclick = () => { closeSheet(); capture("camera"); };
  panel.querySelector("#lib").onclick = () => { closeSheet(); capture("photos"); };
}

async function capture(source) {
  const opts = { quality: 70, targetWidth: 1024, targetHeight: 1024, correctOrientation: true };
  let b64;
  try {
    const perm = await P.Camera.requestPermissions({ permissions: [source] }).catch(() => null);
    const st = perm?.[source];
    if (st === "denied") return toast(`Sately can't use your ${source === "camera" ? "camera" : "photos"}. Turn it on in Settings → Sately.`);
    let path;
    if (source === "camera") path = (await P.Camera.takePhoto(opts)).webPath;
    else path = (await P.Camera.chooseFromGallery({ ...opts, mediaType: 0, limit: 1, allowMultipleSelection: false })).results?.[0]?.webPath;
    if (!path) return;
    b64 = await shrink(path);
  } catch (e) {
    if (/cancel/i.test(e?.message || "")) return;
    // Older plugin builds: fall back to the classic call.
    try {
      const photo = await P.Camera.getPhoto({ quality: 70, width: 1024, height: 1024, resultType: "base64", source: source === "camera" ? "CAMERA" : "PHOTOS", correctOrientation: true });
      b64 = await shrink(`data:image/${photo.format || "jpeg"};base64,${photo.base64String}`);
    } catch (e2) {
      if (!/cancel/i.test(e2?.message || "")) toast(`Couldn't open the ${source === "camera" ? "camera" : "photos"}: ${e2?.message || e?.message || "unknown error"}`);
      return;
    }
  }
  if (b64) await sendMeal({ image: b64 }, "Sprout is reading your plate…");
}

function pickFileInBrowser() {
  return new Promise((resolve) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.capture = "environment";
    i.onchange = () => { const f = i.files[0]; if (!f) return resolve(null); const r = new FileReader(); r.onload = async () => resolve(await shrink(r.result)); r.readAsDataURL(f); };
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

function typeMeal() {
  if (!state.me.access.allowed) return showPaywall();
  const panel = openSheet(`<h1>What did you eat?</h1><textarea id="desc" rows="3" maxlength="500" placeholder="e.g. 2 scrambled eggs, a slice of toast and half an avocado"></textarea>
    <button class="big" id="send" style="margin-top:12px">Check it</button>`);
  panel.querySelector("#desc").focus();
  panel.querySelector("#send").onclick = () => { const text = panel.querySelector("#desc").value.trim(); if (text) { closeSheet(); sendMeal({ text }, "Sprout is checking your meal…"); } };
}

async function sendMeal(body, waitMsg) {
  const panel = openSheet(`<div class="center">${sprout("happy", 1, 90)}<div class="spinner"></div><p class="muted">${esc(waitMsg)}</p></div>`);
  try {
    const m = await api("/meals", { body: { day: state.day, ...body } });
    tap("MEDIUM");
    panel.innerHTML = `<div class="grab"></div><div class="center">${sprout(m.protein_g >= 25 ? "proud" : "happy", Math.min(5, Math.round(m.protein_g / 10)), 90)}</div>
      <div class="card result"><div class="num">${Math.round(m.protein_g)}<small> g protein</small></div><h1 style="font-size:1.3rem;margin:.4em 0 .2em">${esc(m.name)}</h1>
      <p class="muted">${Math.round(m.fiber_g)} g fiber · ${m.calories} calories</p></div>
      ${m.tip ? `<div class="bubble" style="margin:10px 0 14px">${esc(m.tip)}</div>` : ""}
      <button class="big purple" data-close>Nice!</button><p class="center"><button class="link" id="fix">Numbers look off? Edit</button></p>`;
    panel.querySelector("#fix").onclick = () => editMeal({ ...m });
    lastLeaves = lastLeaves ?? 0;
    state.me = await api("/me");
    today();
  } catch (e) { if (e.quiet) return; panel.innerHTML = `<div class="grab"></div><p class="err">${esc(e.message)}</p><button data-close>OK</button>`; }
}

function editMeal(m) {
  const panel = openSheet(`<h1>Edit meal</h1><form id="em">
    <label for="mn">Name</label><input id="mn" name="name" value="${esc(m.name)}" maxlength="80">
    <div class="row"><div><label for="mp">Protein g</label><input id="mp" name="protein_g" type="number" inputmode="decimal" value="${Math.round(m.protein_g)}"></div>
    <div><label for="mf">Fiber g</label><input id="mf" name="fiber_g" type="number" inputmode="decimal" value="${Math.round(m.fiber_g)}"></div>
    <div><label for="mc">Calories</label><input id="mc" name="calories" type="number" inputmode="numeric" value="${m.calories}"></div></div>
    <p class="err" id="err"></p><button class="big">Save</button></form><button class="danger" id="del" style="margin-top:10px">Delete meal</button>`);
  panel.querySelector("#em").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    try { await api(`/meals/${m.id}`, { method: "PUT", body: { name: f.name, protein_g: +f.protein_g, fiber_g: +f.fiber_g, calories: Math.round(+f.calories) } }); closeSheet(); today(); }
    catch (err) { panel.querySelector("#err").textContent = err.message; }
  };
  panel.querySelector("#del").onclick = async () => { try { await api(`/meals/${m.id}`, { method: "DELETE" }); closeSheet(); toast("Meal deleted"); today(); } catch (err) { toast(err.message); } };
}

async function ideas() {
  if (!state.me.access.allowed) return showPaywall();
  const panel = openSheet(`<div class="center">${sprout("happy", 2, 90)}<div class="spinner"></div><p class="muted">Sprout is thinking about your next bite…</p></div>`);
  try {
    const r = await api("/ideas", { body: { day: state.day } });
    panel.innerHTML = `<div class="grab"></div><div class="buddy" style="grid-template-columns:auto 1fr">${sprout("happy", 2, 70)}<div class="bubble">Here's what I'd eat next, based on today's protein, fiber and how you feel.</div></div>${r.ideas.map((i) => `<div class="card idea"><b>${esc(i.name)}</b>
      <p class="small"><span class="pill">${Math.round(i.protein_g)} g protein</span> · ${Math.round(i.fiber_g)} g fiber</p><p>${esc(i.why)}</p><p class="small muted">${esc(i.how)}</p></div>`).join("")}
      <p class="legal">General food ideas, not medical advice. If side effects are severe or don't stop, call your doctor.</p><button class="ghost" data-close>Close</button>`;
    state.me = await api("/me");
  } catch (e) { if (!e.quiet) panel.innerHTML = `<div class="grab"></div><p class="err">${esc(e.message)}</p><button data-close>OK</button>`; }
}

// ---------- History ----------
async function history() {
  screen.innerHTML = `<h1>History</h1><div class="spinner"></div>`;
  const to = localDay(), from = addDays(to, -13);
  let r;
  try { r = await api(`/summary?from=${from}&to=${to}`); } catch (e) { screen.innerHTML = `<h1>History</h1><p class="err">${esc(e.message)}</p>`; return; }
  const g = r.goals, max = Math.max(g.protein, ...r.days.map((d) => d.protein_g)) || 1;
  const hit = r.days.filter((d) => d.protein_g >= g.protein).length;
  const letter = weeklyLetter(r.days, g, state.me.name);
  screen.innerHTML = `<h1>History</h1>
    ${letter ? `<section class="letter"><div class="top">${sprout("proud", letter.leaves, 56)}<h3>Your week, from Sprout</h3></div>
      <p>${esc(letter.greeting)}</p><ul>${letter.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <p class="sig">Proud of you. Same time next week? — Sprout</p></section>` : `<div class="card center">${sprout("happy", 0, 70)}<p>Log a couple of days and Sprout will write you a letter about your week.</p></div>`}
    <div class="card"><b>Protein, last 14 days</b><p class="small muted">Goal hit on ${hit} of 14 days</p>
      <div class="bars">${r.days.map((d) => `<div class="${d.protein_g >= g.protein ? "hit" : ""}" style="height:${Math.round((d.protein_g / max) * 100)}%" title="${d.day}: ${d.protein_g} g"></div>`).join("")}</div>
      <div class="bars-x">${r.days.map((d) => `<span>${+d.day.slice(8)}</span>`).join("")}</div></div>
    <div class="card"><table><tr><th>Day</th><th>Protein</th><th>Fiber</th><th>Water</th><th></th></tr>
      ${r.days.slice().reverse().map((d) => `<tr><td>${dayLabel(d.day)}</td><td>${Math.round(d.protein_g)} g</td><td>${Math.round(d.fiber_g)} g</td><td>${Math.round(d.water_oz)} oz</td><td>${d.shot ? "💉" : ""}${Object.keys(d.symptoms).length ? " ⚠︎" : ""}</td></tr>`).join("")}</table></div>
    <button class="big purple" id="doc">Summary for my doctor</button>`;
  $("#doc").onclick = async () => {
    const text = doctorSummary(r.days, g, state.me.medication);
    const panel = openSheet(`<h1>Summary for your doctor</h1><textarea rows="9" readonly>${esc(text)}</textarea><button class="big" id="share" style="margin-top:10px">Share or copy</button>`);
    panel.querySelector("#share").onclick = async () => {
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Copied"); } } catch {}
    };
  };
}

// ---------- Settings ----------
function settings() {
  const me = state.me, a = me.access;
  screen.innerHTML = `<div class="buddy" style="grid-template-columns:auto 1fr">${sprout("happy", 3, 80)}<div><h1 style="margin:0">${esc(me.name || "You")}</h1><p class="small muted" style="margin:0">${esc(me.medication || "Add your medicine below")}</p></div></div>
    <div class="card"><b>${esc(me.email)}</b><p class="small muted">${!CFG.rcKey ? "Test build: everything unlocked" : a.subscribed ? "Pro: active" : `${a.freeChecksLeft} free checks left`}</p>
      ${a.subscribed ? `<button class="ghost small" id="manage">Manage subscription</button>` : `<button class="small" id="sub">Start free week</button>`}
      ${native && CFG.rcKey ? `<button class="link small" id="restore">Restore purchase</button>` : ""}</div>
    <form id="g" class="card">${goalsForm(me)}<p class="err" id="err"></p><button style="margin-top:12px">Save goals</button></form>
    <div class="card"><a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a> · <a href="${CFG.site}/terms" target="_blank">Terms of Use</a></div>
    <button class="ghost" id="out">Log out</button>
    <button class="danger" id="delete" style="margin-top:10px">Delete my account</button>
    <p class="legal center">${esc(CFG.brand)} is a food tracker, not medical advice.</p>`;
  $("#sub")?.addEventListener("click", showPaywall);
  $("#restore")?.addEventListener("click", restore);
  $("#manage")?.addEventListener("click", () => { location.href = "itms-apps://apps.apple.com/account/subscriptions"; });
  $("#g").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/me", { method: "PUT", body: readGoals(e.target) }); await loadMe(); toast("Goals saved"); } catch (err) { $("#err").textContent = err.message; }
  };
  $("#out").onclick = () => signOut(false);
  $("#delete").onclick = () => {
    const panel = openSheet(`<h1>Delete your account?</h1><p>This deletes your account and every meal and log right away. It can't be undone.</p>
      ${a.subscribed ? `<p class="small"><b>Your App Store subscription is separate.</b> Cancel it in Settings → your name → Subscriptions so you aren't charged again.</p>` : ""}
      <button class="danger" id="confirm">Delete everything</button>`);
    panel.querySelector("#confirm").onclick = async () => {
      try { await api("/account", { method: "DELETE" }); closeSheet(); toast("Account deleted"); await signOut(true); } catch (err) { toast(err.message); }
    };
  };
}

// ---------- start ----------
(async function start() {
  state.token = await store.get("token");
  if (!state.token) return welcome();
  try { await loadMe(); render(); } catch { welcome(); }
  // Coming back to the app on a new day jumps to the new day.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.me && state.tab === "today" && state.day !== localDay()) { state.day = localDay(); today(); }
  });
})();
