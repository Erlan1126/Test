// The whole app: setup, Today, Progress, Me and the paywall.
// Plain modules, no build step: Capacitor copies www/ into the iPhone project as is.
import { joinSaved, tagFood,
  esc, localDay, addDays, measureFor, toW, fromW, toV, fromV, GLASSES, dayLabel, SYMPTOMS, MEDICATIONS, nextLevel, doctorSummary, SITES, parseShot, parseMg, doseSteps, doseStepUp, shotNudges, doctorReport, doctorReportLines, activityDay, doseStrengths, shotLabel, nextSite, shotWeek, normSchedule, nextDueDay, scheduleLabel,
  statusLine, focusFor, checkinDue, gentleFirst, weekSummary, bestStreak, proteinFor, medLevels, cyclePattern, weightStats, proteinStreak, strengthThisWeek,
  BADGES, earnedBadges, milestoneDates, sunTimes, EASY_PROTEIN, dayTotals, mergeDays, isPill, waitToEat, proteinPerMeal, maintainStatus, toCSV, healthImports, remember, forgetMeal, hideUsual, starMeal, usuals, isStarred, SETTING_KEYS, pickSettings, joinSettings, weeklyGap, LONG_GAP, stampBook, sameSetting, offFood, offLabel, labelProduct, labelNotes, offUnits, offServings, AMOUNT_UNITS, addPhoto, dropPhoto, photoPair, mergeGoalDays, knownDrug, yearlySaving, textPdf, widgetSnapshot, skyBand, proWeek,
  PORTIONS, portionOf, bigMeal, sourceLabel, chatCompact, chatHistory, loggedLine, reachesGoal, countFrom, rescaleMeal, pillReminderDays, shotWeekPlan, bookKey, sameDish, renameInBook, withEdits, amountText, reminderTime, isTime, minutesOf, doseReminderDays, proteinCheckDays,
  trialReminderPlan,
} from "./lib.js";
import { ringSegments } from "./scene.js";
import { safetyReply } from "./safety.js";

const CFG = window.APP_CONFIG;
const BRAND = CFG.brand; // the product name: only www/config.js spells it out (scripts/rename.mjs changes it everywhere)
const FILE_NAME = BRAND.toLowerCase().replaceAll(" ", "-"); // files the person saves or shares
const Cap = window.Capacitor;
// Web previews (a Vercel preview link or ?demo) run on sample data so nothing touches real accounts.
const DEMO = !Cap?.isNativePlatform?.() && (/-git-/.test(location.hostname) || /[?&]demo\b/.test(location.search));
if (DEMO) await import("./demo.js");
const native = DEMO || Boolean(Cap?.isNativePlatform?.());
// Android / Google Play (his yes Dec 19 2026): one set of screens, two stores. Every word or link that names a store,
// a payment account, the phone or the health app comes from OS, so neither phone ever reads like the other one.
// Health Connect stays off on Android until Google approves the Play health declaration (CFG.androidHealth).
const ANDROID = !DEMO && Cap?.getPlatform?.() === "android";
// Android emulator pass Dec 20 (findings 4, 5): the page strip under the clock is an iPhone piece (Android draws its own
// bar), and the clock icons must follow light/dark, also when the phone switches while Sately is open.
if (ANDROID) {
  document.documentElement.classList.add("android");
}
const OS = ANDROID ? {
  store: "Google Play", acct: "Google account", payer: "Google Play", health: "Health Connect", healthApp: "Health Connect", phone: "phone",
  settings: "your phone's Settings", cancel: "in Google Play, your profile, Payments and subscriptions", cancelBy: "cancel before",
  subs: "https://play.google.com/store/account/subscriptions?package=com.erlanandco.goodserving",
  review: "market://details?id=com.erlanandco.goodserving", healthHint: `check Health Connect, App permissions, ${BRAND}`,
} : {
  store: "App Store", acct: "Apple ID", payer: "Apple", health: "Apple Health", healthApp: "Health", phone: "iPhone",
  settings: "iPhone Settings", cancel: "in Settings, your name, Subscriptions", cancelBy: "cancel at least 24 hours before",
  subs: "itms-apps://apps.apple.com/account/subscriptions",
  review: CFG.appId ? `itms-apps://itunes.apple.com/app/id${CFG.appId}?action=write-review` : "", healthHint: `check Health, Sharing, Apps, ${BRAND}`,
};
const HEALTH_OK = !ANDROID || Boolean(CFG.androidHealth);
// RevenueCat gives each store its own public key. Without the Google one, the Android app runs with Pro switched off.
if (ANDROID) CFG.rcKey = CFG.rcKeyAndroid || "";
// Native plugins by name. registerPlugin works without a bundler, so the plugin's own JS isn't needed.
const plugin = (name) => (Cap?.registerPlugin ? Cap.registerPlugin(name) : Cap?.Plugins?.[name]);
if (ANDROID) { // DARK = light icons (Capacitor's naming), for a dark page.
  const bars = plugin("SystemBars"), dark = matchMedia("(prefers-color-scheme: dark)");
  const sync = () => { try { bars?.setStyle?.({ style: dark.matches ? "DARK" : "LIGHT" })?.catch?.(() => {}); } catch {} };
  sync(); dark.addEventListener?.("change", sync);
}
const P = DEMO ? window.DEMO_P : native ? {
  Camera: plugin("Camera"), Haptics: plugin("Haptics"), Preferences: plugin("Preferences"), Purchases: plugin("Purchases"),
  LocalNotifications: plugin("LocalNotifications"), Share: plugin("Share"), Health: HEALTH_OK ? plugin("Health") : undefined, Filesystem: plugin("Filesystem"), Private: ANDROID ? undefined : plugin("SatelyPrivate"),
  Barcode: plugin("CapacitorBarcodeScanner"), KeepAwake: plugin("KeepAwake"), InAppReview: plugin("InAppReview"),
  Speech: plugin("SpeechRecognition"), Apple: ANDROID ? undefined : plugin("SignInWithApple"), Keyboard: plugin("Keyboard"),
  Google: (ANDROID ? CFG.googleWeb : CFG.googleIos) ? plugin("SocialLogin") : undefined,
} : {};
const $ = (sel) => document.querySelector(sel);
const screen = $("#screen");
// Android re-check 3 (Dec 21, live bisect on WebView 133): cards whose fill is a color-mix() (computed as color(srgb ...))
// or a gradient left stale painted copies after scrolling. On Android every such fill on screen and in sheets is rewritten
// as the same colour in plain rgba(), and gradients are dropped (app.css 70e). Same look, no color() paint path.
if (ANDROID) {
  const toRgba = (v) => { const m = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(v); if (!m) return "";
    const c = (x) => Math.round(Math.min(1, Math.max(0, +x)) * 255); // glass fills (alpha .4 and up) become solid: copies showed at .62 (re-check 4) and a seam at .92 (re-check 5); tints stay
    const a = m[4] == null ? 1 : +m[4]; return `rgba(${c(m[1])}, ${c(m[2])}, ${c(m[3])}, ${a >= 0.4 ? 1 : a})`; };
  const flatten = (root) => { for (const el of root.querySelectorAll("*")) {
    if (el instanceof SVGElement) continue;
    // A fill we set earlier is read again without its fade: mid-fade the old color came back and stuck (a button turned on stayed grey).
    const ours = el.style.getPropertyPriority("background-color") === "important", fade = ours ? el.style.transition : "";
    if (ours) el.style.setProperty("transition", "none", "important");
    el.style.removeProperty("background-color");
    const v = getComputedStyle(el).backgroundColor, r = v.startsWith("color(") ? toRgba(v) : "";
    if (r) el.style.setProperty("background-color", r, "important");
    if (ours) { el.style.removeProperty("transition"); if (fade) el.style.transition = fade; } } };
  let queued = 0;
  const run = () => { queued = 0; flatten(screen); const sh = $("#sheet"); if (sh && !sh.hidden) flatten(sh); };
  const later = () => { if (!queued) queued = requestAnimationFrame(run); };
  // Also when something changes color in place: a button turned on or off, a choice picked, a press that has faded out.
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "disabled", "aria-checked", "aria-pressed", "aria-selected"] });
  document.addEventListener("change", later);
  document.addEventListener("transitionend", (e) => { if (e.propertyName === "background-color") later(); });
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", later);
}
// Screens fade in only when you arrive somewhere new. Re-drawing the same screen after a log stays still, so nothing flickers.
let lastScreenKey = "";
new MutationObserver(() => {
  const key = `${state.tab}|${screen.querySelector("h1")?.textContent || screen.firstElementChild?.className || ""}`;
  if (key === lastScreenKey) for (const el of screen.children) el.style.animation = "none";
  lastScreenKey = key;
}).observe(screen, { childList: true });

// ---------- press feedback: iOS WebKit doesn't fire :active reliably, so buttons get .is-pressed (spec 09) ----------
document.addEventListener("touchstart", () => {}, { passive: true });
// Timing (his 1.1.0 review + Auditor cross-review): controls that never scroll (tab bar, + button, sheet footers,
// composer) show the press at once; inside scrolling content it waits 60 ms so a scroll never flashes a row,
// and moving more than 8 pt cancels it. A tap lifted before 60 ms still shows the press for about 100 ms.
{
  const FIXED = "#tabs, #fab-log, .sheet-bar, .actions, .composer, [data-close]";
  let cand = null, pressed = null, timer = 0, sx = 0, sy = 0;
  const show = (b) => { pressed = b; b.classList.add("is-pressed"); };
  const release = () => { clearTimeout(timer); timer = 0; pressed?.classList.remove("is-pressed"); pressed = null; cand = null; };
  document.addEventListener("pointerdown", (e) => {
    release();
    const b = e.target.closest?.("button, .btn");
    if (!b || b.disabled) return;
    cand = b; sx = e.clientX; sy = e.clientY;
    if (b.closest(FIXED)) show(b); else timer = setTimeout(() => { timer = 0; if (cand === b) show(b); }, 60);
  }, { passive: true });
  document.addEventListener("pointermove", (e) => { if (cand && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) release(); }, { passive: true });
  document.addEventListener("pointerup", () => {
    if (timer && cand) { const b = cand; clearTimeout(timer); timer = 0; show(b); cand = null; setTimeout(() => { if (pressed === b) release(); }, 100); return; }
    release();
  }, { passive: true });
  document.addEventListener("pointercancel", release, { passive: true });
  document.addEventListener("pointerleave", (e) => { if (e.target === cand) release(); }, { passive: true, capture: true });
}

// ---------- storage, haptics, toast ----------
const plain = {
  async get(k) { return P.Preferences ? (await P.Preferences.get({ key: k })).value : localStorage.getItem(k); },
  async set(k, v) { return P.Preferences ? P.Preferences.set({ key: k, value: v }) : localStorage.setItem(k, v); },
  async del(k) { return P.Preferences ? P.Preferences.remove({ key: k }) : localStorage.removeItem(k); },
};
// iPhone: what a person logs and says to Coach is kept in files left out of iCloud Backup (ios/App/App/SatelyPrivate.swift).
// Android leaves the whole app out of backups. Data saved by an older version moves over the first time it is read.
const isPrivate = (k) => !!P.Private && /^(outbox|shots|me|day|days|note|chat|hist):/.test(k);
const turns = new Map(); // one at a time per key, so a move can never land on top of a newer save
function oneByOne(k, work) {
  const mine = (turns.get(k) || Promise.resolve()).then(work), done = mine.catch(() => {});
  turns.set(k, done); done.then(() => { if (turns.get(k) === done) turns.delete(k); });
  return mine;
}
// A file the phone could not read is never written over: until it can be read, new saves wait beside it, and the first
// read that works joins the two. Only for what exists nowhere else; the rest is a copy of what the server sends again.
const ONLY_HERE = /^(outbox|shots|days|chat):/, unread = new Set(), late = (k) => `late:${k}`;
async function privateGet(k) {
  const read = () => P.Private.get({ key: k }), only = ONLY_HERE.test(k);
  let kept;
  try { kept = (await read().catch(read))?.value; }
  catch (e) { console.warn("private storage", e); if (only) unread.add(k); return (only ? await plain.get(late(k)) : null) ?? plain.get(k); }
  unread.delete(k);
  const waiting = only ? await plain.get(late(k)) : null;
  if (waiting != null) { const all = joinSaved(kept ?? (await plain.get(k)), waiting); await privateSet(k, all); return all; }
  if (kept != null) return kept;
  const old = await plain.get(k);
  if (old != null) await privateSet(k, old);
  return old;
}
async function privateSet(k, v) {
  if (unread.has(k)) return plain.set(late(k), v);
  try { await P.Private.set({ key: k, value: v }); }
  catch (e) { console.warn("private storage", e); await P.Private.remove({ key: k }).catch(() => {}); await plain.set(k, v); if (ONLY_HERE.test(k)) await plain.del(late(k)); return; } // a full phone: better in the old place than lost
  await plain.del(k); if (ONLY_HERE.test(k)) await plain.del(late(k));
}
/** Before a save: if the file could not be read earlier, try again and put what it holds in front of the list on screen. */
async function catchUp(name) {
  const k = K(name), uid = state.uid;
  if (!uid || !unread.has(k)) return;
  await oneByOne(k, async () => {
    if (!unread.has(k)) return;
    let kept; try { kept = (await P.Private.get({ key: k }))?.value; } catch { return; }
    if (state.uid !== uid) return;
    if (kept != null) state[name] = JSON.parse(joinSaved(kept, JSON.stringify(state[name] || [])));
    unread.delete(k);
  });
}
const store = {
  async get(k) { return isPrivate(k) ? oneByOne(k, () => privateGet(k)) : plain.get(k); },
  async set(k, v) { return isPrivate(k) ? oneByOne(k, () => privateSet(k, v)) : plain.set(k, v); },
  async del(k) { return isPrivate(k) ? oneByOne(k, async () => { unread.delete(k); await plain.del(k); await plain.del(late(k)); await P.Private.remove({ key: k }); }) : plain.del(k); },
  async json(k, d) { try { return JSON.parse((await this.get(k)) || "null") ?? d; } catch { return d; } },
  async put(k, v) { return this.set(k, JSON.stringify(v)); },
};
// Haptics follow DESIGN.md: light for a log, selection for a choice, success for a goal or milestone.
const tap = (style = "LIGHT") => { try { P.Haptics?.impact({ style }); } catch {} };
// One tick per choice (his 1.1.0 review: the old start/changed/end chain of 3 awaits felt late and doubled).
// Capacitor's selectionChanged does nothing until selectionStart made a generator, so one is started once and kept.
let selReady = null;
const select = () => { try { selReady ??= Promise.resolve(P.Haptics?.selectionStart()).catch(() => {}); selReady.then(() => P.Haptics?.selectionChanged()).catch(() => {}); } catch {} };
const notify = (type = "SUCCESS") => { try { P.Haptics?.notification({ type }); } catch {} };
/** A line icon from the sprite inlined in index.html (Lucide, see www/icons.svg). */
const ic = (name, cls = "") => `<svg class="i${cls ? ` ${cls}` : ""}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
/** The 56px accent circle that anchors a sheet, in place of a picture. */
const anchor = (name) => `<div class="anchor">${ic(name, "lg")}</div>`;
let toastTimer;
/** A toast; with {undo} it carries an Undo button. Spec 17 §3: one row, 3 s (4 s with Undo, paused while touched).
 * It never rises over a sheet that is still leaving: it waits until the sheet has gone, plus 120 ms. With {swap}, a toast
 * that is already up keeps its place and only its text changes (a second quick log doesn't animate in again). */
let toastWait = null;
let undoAt = 0;
function toast(msg, icon, opts = {}) {
  clearTimeout(toastWait);
  const left = sheetGoneAt - Date.now();
  if (left > 0) { toastWait = setTimeout(() => toast(msg, icon, opts), left + 120); return; }
  const t = $("#toast"), up = !t.hidden && opts.swap;
  t.innerHTML = `${icon ? ic(icon) : ""}<span>${esc(msg)}</span>${opts.undo ? `<button class="undo">Undo</button>` : ""}`; t.hidden = false;
  if (!up) { t.classList.remove("in"); void t.offsetWidth; t.classList.add("in"); }
  const ms = opts.ms || (opts.undo ? 8000 : 3000); // Undo stays 8 s (Android pass finding 9: 4 s was too short to reach)
  const arm = (d) => { clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), d); };
  arm(ms);
  t.onpointerdown = opts.undo ? () => clearTimeout(toastTimer) : null;
  t.onpointerup = opts.undo ? () => arm(2500) : null;
  // Swipe down to dismiss (spec 17 §3).
  let y0 = null;
  t.addEventListener("pointerdown", (e) => { y0 = e.clientY; }, { once: true });
  t.onpointermove = (e) => { if (y0 != null && e.clientY - y0 > 24) { y0 = null; clearTimeout(toastTimer); t.hidden = true; } };
  const u = t.querySelector(".undo");
  if (u) u.onclick = async () => {
    u.disabled = true; undoAt = Date.now();
    // Undo wins: pending choreography stops and the prior total comes back without replaying the count.
    clearTimeout(toastWait); state.still = true;
    try { await opts.undo(); tap("LIGHT"); toast(opts.undoneText || "Removed", "", { ms: 1500 }); } catch (e) { fail(e.message); }
  };
}
/** Undo for a one-tap log: removes exactly the items it created, then redraws. */
const undoOf = (path, ...rs) => async () => { for (const r of rs.flat()) if (r?.id != null) await removeItem(path, r.id, r); render(); };
/** Wrong input (spec 17 §6): the value stays, one short shake, a rose outline and a reason that stays; error haptic.
 * The next keystroke clears it. */
function fieldErr(input, msg) {
  // A box that sits straight in a form (sign up, Log in) gets the line right under itself, not at the form's end.
  const inForm = input.parentElement.tagName === "FORM", w = inForm ? input : input.parentElement, id = `${input.id}-err`;
  document.getElementById(id)?.remove();
  const e = document.createElement("span"); e.className = "field-err"; e.id = id; e.setAttribute("role", "alert"); e.textContent = msg; inForm ? input.after(e) : w.appendChild(e);
  const was = input.getAttribute("aria-describedby"), help = was && was !== id ? was : input.dataset.help || "";
  if (help) input.dataset.help = help;
  input.classList.add("bad"); input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", id);
  if (!reduceMotion()) { w.classList.remove("shake"); void w.offsetWidth; w.classList.add("shake"); }
  notify("ERROR"); input.focus();
  input.addEventListener("input", () => { input.classList.remove("bad"); input.removeAttribute("aria-invalid"); help ? input.setAttribute("aria-describedby", help) : input.removeAttribute("aria-describedby"); e.remove(); w.classList.remove("shake"); }, { once: true });
}
/** A failure: a warning haptic and the message. */
const fail = (msg) => { notify("WARNING"); toast(msg || "Something went wrong.", "alert"); };
/** Confirms a save, and says plainly when it is waiting on the phone for a connection. */
/** Motion rule 2: repeated taps on the same control within 3 seconds get the haptic only. The toast shows on the first
 * tap and its text is updated in place (no new animation) while it's still up, e.g. "24 oz added". */
let lastRepeat = { key: null, total: 0, at: 0 };
function repeatSaved(r, key, add, fmt, path) {
  const t = $("#toast"), now = Date.now();
  const again = lastRepeat.key === key && now - lastRepeat.at < 3000 && !t.hidden && !r?.local;
  lastRepeat = { key, total: (again ? lastRepeat.total : 0) + add, at: now, rs: [...(again ? lastRepeat.rs || [] : []), r] };
  const msg = fmt(lastRepeat.total);
  // The Undo covers the whole run of repeat taps ("24 oz added" undoes all three glasses).
  return saved(r, msg, path ? undoOf(path, lastRepeat.rs.slice()) : null);
}
const saved = (r, msg, undo) => (r?.local ? toast(state.tab === "today" ? `${msg} Saved on this phone.` : `${msg} Saved on this phone. Syncs when you're online.`, "cloud-off", { undo }) : toast(msg, "check", { undo, swap: true }));
const cap1 = (s) => String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1);
const longDate = (day) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
const shortDate = (day) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }).replace(/ /g, "\u00a0"); // "Dec 29" never splits over two lines
/** "Today", "Yesterday", or the weekday for the last week, else "Dec 2". */
function dayTitle(day) {
  const l = dayLabel(day);
  if (l === "Today" || l === "Yesterday") return l;
  const back = (new Date(`${localDay()}T12:00:00`) - new Date(`${day}T12:00:00`)) / 864e5;
  return back < 7 ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" }) : shortDate(day);
}
/** What a screen reader says for the day heading: "Today, Thursday, December 17", or the full date once
 *  for any other day (the weekday title used to be said twice: "Thursday, Thursday, December 17"). */
function daySpoken(day) {
  const full = new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const l = dayLabel(day);
  return l === "Today" || l === "Yesterday" ? `${l}, ${full}` : full;
}
/** Big text: "Today", else "Sat 12", so the day column never breaks mid-word (QA 42-sheet gate). */
const dayShort = (day) => dayLabel(day) === "Today" ? "Today" : new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The goal-hit moment (next update): the sun warms and the water sparkles once, 2.4 s (Design styles .goal-hit).
 *  Not with reduced motion; the haptic and the drawn check still say it. */
let goalTimer = 0;
function goalMoment() {
  const root = document.getElementById("screen") || document.body;
  if (reduceMotion()) return;
  clearTimeout(goalTimer); root.classList.remove("goal-hit"); void root.offsetWidth; root.classList.add("goal-hit");
  goalTimer = setTimeout(() => root.classList.remove("goal-hit"), 2400);
}
/** Numbers count up to their value once, so a new total feels earned. */
// The protein number on screen while it counts, so a second quick log retargets from there (spec 17 §3).
let shownProtein = NaN;
function countUp(root = document) {
  if (reduceMotion()) return;
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), dec = String(el.dataset.count).includes(".") ? 1 : 0;
    const ring = !!el.closest(".ring");
    if (!isFinite(to) || to === from) return;
    const step = (t) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (t - t0) / 500), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
      el.textContent = v.toFixed(dec); if (ring) shownProtein = k < 1 ? v : NaN;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
/** VoiceOver hears the final total once, never the digits in between (spec 17). */
function say(text) {
  let r = $("#sr-live");
  if (!r) { r = document.createElement("div"); r.id = "sr-live"; r.className = "sr-only"; r.setAttribute("aria-live", "polite"); document.body.appendChild(r); }
  r.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
  r.textContent = ""; setTimeout(() => { r.textContent = text; }, 60);
}
/** The light log haptic, unless this log reaches the protein goal: then the goal's success haptic plays alone. */
let lastGoal = 0;
function logTap(addProtein) {
  if (state.tab === "today" && lastRingDay === state.day && reachesGoal(lastProtein ?? 0, addProtein, lastGoal)) return;
  tap("LIGHT");
}
/** After a log from a sheet: scroll back to the ring as the sheet leaves; quiet re-render (no new cards) until the next visit. */
function afterLog() {
  // Cards stay exactly as they were on screen: none appears and none disappears during the confirmation.
  if (!state.quiet) state.quietMeet = !!$(".meet");
  state.quiet = true;
  if (state.tab === "today" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
}
const skeleton = (n = 4) => `<div class="skel h"></div>${Array.from({ length: n }, (_, i) => `<div class="skel" style="height:${[150, 96, 120, 80][i % 4]}px"></div>`).join("")}`;

// ---------- API ----------
const state = { offline: false, token: null, uid: null, me: null, day: localDay(), tab: "today", data: null, outbox: [], prefs: null, hist: null, histAt: 0, gen: 0 };
// Everything kept on the phone is filed under the account it belongs to, so two people on one phone never mix.
const K = (k) => (state.uid ? `${k}:${state.uid}` : `${k}:none`);
const ACCOUNT_KEYS = ["prefs", "outbox", "shots", "me", "day", "note", "chat", "settings", "hist"];
async function useAccount(uid) {
  state.uid = String(uid); settingsAt = 0; await store.set("uid", state.uid);
  // One-time move of data saved before accounts were separated.
  for (const k of ACCOUNT_KEYS) {
    const old = await store.get(k);
    if (old != null) { if ((await store.get(K(k))) == null) await store.set(K(k), old); await store.del(k); }
  }
  state.outbox = await store.json(K("outbox"), []);
  state.prefs = { ...DEFAULT_PREFS, ...(await store.json(K("prefs"), {})) };
  state.note = undefined; state.noteAt = 0; state.coach = null; state.chat = null; state.chatDraft = "";
}

// Limit messages (6.9 Pro plan copy): said plainly, with what still works for free, at the top of the paywall.
// Free week (next update, his "go" Dec 16): new accounts get one free AI check a day for their first week
// (server: access.freePlan "week" + freeWeekEnds); accounts from before keep the old 3 for life.
const onFreeWeek = () => state.me?.access?.freePlan === "week";
const freeWeekOver = (a) => a?.freePlan === "week" && a.freeWeekEnds && Date.now() >= Date.parse(a.freeWeekEnds);
const freeWeekEndDay = (a) => new Date(a.freeWeekEnds).toLocaleDateString("en-US", { weekday: "short" });
/** The free-checks line on Today and You: "{n} free AI check(s) today · free week ends Fri", then "Next free check tomorrow", then "Free week is over". */
function quotaLine(a) {
  if (a?.freePlan !== "week" && !(a?.freeChecksLeft > 0)) return { text: "AI is part of Pro", pro: true };
  if (a?.freePlan !== "week") return { text: `${a.freeChecksLeft} free AI check${a.freeChecksLeft === 1 ? "" : "s"} left`, pro: true };
  if (freeWeekOver(a)) return { text: "Free week is over", pro: true };
  if (a.freeChecksLeft > 0) return { text: `${a.freeChecksLeft} free AI check${a.freeChecksLeft === 1 ? "" : "s"} today · free week ends ${freeWeekEndDay(a)}`, pro: false };
  return { text: "Next free check tomorrow", pro: true };
}
// Pro plan 2 (Dec 21): all AI is Pro in this version. The number tells our server which rules this app follows, so
// 1.0 keeps its 3 checks and 3 chats. A new account starts with no free checks; checks left from 1.0 still work.
const PLAN = 2;
const PRO_LIST = ["Photo, label and typed-meal estimates", "AI coach with memory, up to 20 chats a day", "Meal ideas and a plan for your shot week", "Your full Monday note"];
const limitWhy = (path) => onFreeWeek() && freeWeekOver(state.me.access)
  ? (/^\/meals/.test(path) ? "Your free week of AI checks is over. Enter the numbers yourself for free, or go Pro for photo estimates every day."
    : /^\/ideas/.test(path) ? "Your free week of AI checks is over. Easy protein and your usuals are still free." : "")
  : onFreeWeek()
  ? (/^\/meals/.test(path) ? "That's today's free AI check. Enter the numbers yourself for free, or go Pro for photo estimates every day."
    : /^\/ideas/.test(path) ? "That's today's free AI check. Easy protein and your usuals are still free." : "")
  : /^\/meals/.test(path) ? "AI estimates are part of Pro. Searching foods and scanning barcodes stay free."
  : /^\/ideas/.test(path) ? "Meal ideas from your AI coach are part of Pro. Easy protein and your usuals stay free." : "";
async function api(path, opts = {}) {
  if (DEMO) {
    try { return await window.mockApi(path, opts); }
    catch (e) { if (e.status === 402) { showPaywall(false, 2, limitWhy(path)); throw Object.assign(e, { quiet: true }); } throw e; }
  }
  // An answer for someone who has logged out meanwhile is dropped here, before it can touch the next person's account.
  const asked = state.token, left = () => { if (asked && state.token !== asked) throw Object.assign(new Error("You logged out."), { gone: true, quiet: true }); };
  const res = await fetch(CFG.api + path, {
    method: opts.method || (opts.body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(state.token ? { authorization: `Bearer ${state.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).catch(() => { left(); throw Object.assign(new Error("No connection. Check your internet and try again."), { offline: true }); });
  const data = await res.json().catch(() => ({}));
  left();
  if (res.status === 401 && state.token) { await signOut(true); throw new Error("Please log in again."); }
  if (res.status === 402 && !opts.quietPro) { showPaywall(false, 2, limitWhy(path)); throw Object.assign(new Error(data.error || "Subscription needed."), { quiet: true, status: 402 }); }
  if (res.status === 403 && data.code === "ai_consent") { if (state.prefs?.aiOk) await savePrefs({ aiOk: false }); throw Object.assign(new Error(data.error || "Turn on AI in You to use this."), { status: 403, code: "ai_consent" }); }
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: res.status, code: data.code });
  return data;
}

// ---------- product analytics: named steps only, sent to our own server (api/events), which passes them on to PostHog.
// Only after a yes: the question at the end of setup, the same question once after an update, or "Share usage stats" in
// You, AI and privacy. prefs.usageShare is true or false once answered, and follows the account to a new phone. Until
// then no step is kept, so none can be sent later either (Apple 5.1.1(ii), Dec 24). ----------
// No health values, meal names or text ever go in an event. anon_id is a random id made on this phone.
const statsOn = () => state.prefs?.usageShare === true;
// shareStats is the switch of older versions, with other words. Someone who turned that one off is not asked again.
const askedSharing = () => typeof state.prefs?.usageShare === "boolean" || state.prefs?.shareStats === false;
async function setSharing(on) { const w = savePrefs({ usageShare: !!on }); sharingChanged(); await w; }
function sharingChanged() { if (!statsOn()) evq.length = 0; crashReports(statsOn()); }
const evq = [];
let anonId = null;
function track(name, props) {
  if (DEMO || !statsOn()) return;
  evq.push(props ? { name, props } : { name });
  if (evq.length >= 10) flushEvents();
}
/** Every meal the server has saved counts once, however it was logged. Only the way it was logged is sent, never the food. */
const mealLogged = (source) => track("meal_logged", { source: source || "quick" });
async function flushEvents() {
  if (!statsOn()) evq.length = 0;
  if (DEMO || !evq.length) return;
  try {
    if (!anonId) {
      anonId = await store.get("anon_id");
      if (!anonId) { anonId = `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`; await store.set("anon_id", anonId); }
    }
    const events = evq.splice(0, 25);
    await fetch(CFG.api + "/events", {
      method: "POST", keepalive: true,
      headers: { "content-type": "application/json", ...(state.token ? { authorization: `Bearer ${state.token}` } : {}) },
      body: JSON.stringify({ anon_id: anonId, build: String(CFG.build || "web"), share: true, optedIn: true, events }),
    });
  } catch { /* analytics never gets in the way */ }
}
setInterval(flushEvents, 15000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushEvents(); });

// ---------- saved on the phone first (offline, or a server that doesn't know a log type yet) ----------
async function saveOutbox() { await catchUp("outbox"); if (state.uid) await store.put(K("outbox"), state.outbox); }
/** Runs a save once at a time: the button is disabled until it finishes, so a double tap on a slow connection saves once. */
const guard = (fn) => async function (e) {
  const b = e?.type === "submit" ? e.submitter || e.currentTarget?.querySelector("button[type=submit], button.big") : e?.currentTarget;
  if (b?.dataset.busy) return;
  if (b) { b.dataset.busy = "1"; b.disabled = true; b.setAttribute("aria-busy", "true"); }
  const slow = b && setTimeout(() => { if (b.dataset.busy) b.dataset.slow = "1"; }, 200); // spec 17 §3: spinner after 200 ms
  try { return await fn.call(this, e); } finally { clearTimeout(slow); if (b) { delete b.dataset.busy; delete b.dataset.slow; b.disabled = false; b.removeAttribute("aria-busy"); } }
};
/** POST a log or a one-tap meal. If it can't reach the server it is kept on the phone and sent later. */
async function send(path, body0) {
  state.hist = null;
  // One id per item, sent every time, so the server keeps it once however often it is retried.
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const body = { ...body0, client_id: body0.client_id || id };
  try { return await api(path, { body }); }
  catch (e) {
    if (e.quiet) throw e;
    // Keep it on the phone only when the problem is the connection or a busy server. A 400 means the
    // server will never take it, so say so now instead of a "saved" that later disappears (Codex #3).
    const keep = e.offline || e.status === 429 || e.status >= 500;
    if (!keep) throw e;
    if (!state.uid) throw e;
    const item = { id, path, body };
    state.outbox.push(item); await saveOutbox();
    return { id: item.id, local: true, ...(body.quick || {}) };
  }
}
const goneMeals = new Set(); // deleted in this session: a screen drawn from older data never puts them back in the usuals
async function removeItem(path, id, item) {
  const meal = path === "/meals" ? { ...item, ...state.data?.meals?.find((m) => String(m.id) === String(id)) } : null;
  const r = await removeNow(path, id);
  if (meal) { goneMeals.add(String(id)); const book = forgetMeal(state.prefs.book, meal, meal.day || state.day); if (book !== state.prefs.book) await savePrefs({ book }); }
  return r;
}
async function removeNow(path, id) {
  if (String(id).startsWith("pending-")) throw new Error("Still saving. Try again in a moment.");
  state.hist = null;
  if (String(id).startsWith("local-")) { state.outbox = state.outbox.filter((i) => i.id !== id); return saveOutbox(); }
  return api(`${path}/${id}`, { method: "DELETE" });
}
let syncing = null;
async function sync() {
  if (state.uid && unread.has(K("outbox"))) await saveOutbox(); // meals the phone could not read at the start
  if (!state.token || !state.uid || !state.outbox.length) return;
  if (syncing) return syncing; // one replay at a time, so nothing is sent twice
  const uid = state.uid;
  let sent = 0;
  syncing = (async () => {
    for (const item of [...state.outbox]) {
      if (state.uid !== uid) return; // signed out mid-sync: stop
      try {
        await api(item.path, { method: item.method, body: { ...item.body, client_id: item.body.client_id || item.id } });
        state.outbox = state.outbox.filter((i) => i.id !== item.id); sent++;
        if (item.path === "/meals") mealLogged(item.body.source);
        if (state.uid === uid) await saveOutbox(); // after each item, so a closed app resends as little as possible
      }
      catch (e) {
        if (e.offline) break;
        // The server will never accept this one: drop it instead of retrying forever.
        if (e.status === 400 || e.status === 404 || e.status === 422) {
          state.outbox = state.outbox.filter((i) => i.id !== item.id);
          if (state.uid === uid && !(item.method === "PUT" && e.status === 404)) toast(`Couldn't save ${item.body.quick?.name || item.body.name || item.body.kind || "an item"}: ${e.message}`, "alert");
        }
      }
    }
    if (state.uid === uid) await saveOutbox();
    // Something uploaded: the account (shots, weights) catches up, then reminders follow it.
    if (state.uid === uid && sent) { await loadMe().catch(() => {}); if (!state.offline) scheduleReminders(); }
  })();
  try { await syncing; } finally { syncing = null; }
}
/** Today's server data plus anything still on the phone. */
// Taps still saving (Dec 16 QA): any repaint from the server keeps them until their save lands or fails.
const pendingLogs = new Map(); // temp id -> optimistic log not yet saved
const pendingMeals = new Map(); // temp id -> optimistic meal (easy protein, usuals) not yet saved
const goneLogs = new Set(); // ids whose delete is still running
const pendingGone = new Set(); // optimistic entries removed while their save was still running
function withLocal(data0) {
  const edited = withEdits(data0.meals, state.outbox, data0.day);
  const data = edited === data0.meals ? data0 : { ...data0, meals: edited, totals: dayTotals(edited, data0.logs) };
  const mine = state.outbox.filter((i) => i.body.day === data.day);
  const adds = [...pendingLogs.values()].filter((l) => l.day === data.day && !pendingGone.has(l.id));
  const addMeals = [...pendingMeals.values()].filter((m) => m.day === data.day);
  const kept = goneLogs.size ? data.logs.filter((l) => !goneLogs.has(String(l.id))) : data.logs;
  if (!mine.length && !adds.length && !addMeals.length && kept === data.logs) return data;
  const meals = [...data.meals, ...mine.filter((i) => i.path === "/meals").map((i) => ({ id: i.id, ...i.body.quick, tip: "" })), ...addMeals];
  const logs = [...kept, ...mine.filter((i) => i.path === "/logs").map((i) => ({ id: i.id, ...i.body })), ...adds];
  return { ...data, meals, logs, totals: dayTotals(meals, logs) };
}
/** The last 8 weeks of days, cached for a few minutes: streaks, strength, the shot-day pattern, badges. */
const firstLoggedDay = (days) => (days || []).find((d) => d.protein_g > 0 || d.water_oz > 0 || d.shot || d.strength)?.day;
async function history(force) {
  const uid = state.uid;
  if (!force && state.hist && Date.now() - state.histAt < 180000) return state.hist;
  const to = localDay(), from = addDays(to, -55);
  const r = await api(`/summary?from=${from}&to=${to}`);
  const h = { goals: r.goals, days: mergeDays(r.days, state.outbox) };
  if (uid !== state.uid) return h; // signed out while it loaded: another person's days are never kept
  state.hist = h; state.histAt = Date.now(); state.histLast = h; state.histWhy = "";
  if (uid && !DEMO) await store.put(K("hist"), { h, at: state.histAt }); // Progress shows these without internet (row 42)
  // The phone keeps the first logged day it has seen, so You counts right offline too. It only ever moves earlier.
  const first = firstLoggedDay(state.hist.days);
  if (first && uid === state.uid && !(state.prefs.firstLog <= first)) savePrefs({ firstLog: first });
  return state.hist;
}

// ---------- the user's settings beyond the basics ----------
const DEFAULT_PREFS = { goalWeight: null, medStatus: "on", reminders: { dose: true, protein: true, weigh: true, eve: false, after: false, month: false }, badges: [], pillAt: null, health: false, healthAt: 0, healthSeen: [], keepRange: null, book: {}, photos: [], goalDays: [], earned: {}, milestoneDay: null, aiOk: false, surveyFrom: null, surveyDone: false, pendingMilestone: null, schedule: { every: 7 }, setup: { seen: false, finished: false, hidden: false, widget: false }, checkin: null };
// A change made on screen while the account reloads in the background must not be lost: savePrefs updates memory at
// once and writes to the phone a moment later, so a reload that read the phone in between used to put the old value
// back (seen as "lb, ml" after tapping kg then ml). Writes go in order, and a reload waits for them and reads again
// if anything changed while it was reading.
let prefsWrite = Promise.resolve(), prefsVer = 0;
async function loadPrefs() {
  let stored, v;
  do { await prefsWrite.catch(() => {}); v = prefsVer; stored = await store.json(K("prefs"), {}); } while (v !== prefsVer);
  state.prefs = { ...DEFAULT_PREFS, ...stored };
  // The server is the source of truth once it knows these fields.
  if (state.me?.goalWeight != null) state.prefs.goalWeight = state.me.goalWeight;
  if (state.me?.medStatus) state.prefs.medStatus = state.me.medStatus;
  if (!state.prefs.since && state.uid) await savePrefs({ since: localDay() }); // first day on this phone; Progress starts here or at the first logged day
}
async function savePrefs(patch, { synced = false } = {}) {
  if (patch.book && !synced) patch = { ...patch, book: stampBook(state.prefs.book, patch.book) };
  state.prefs = { ...state.prefs, ...patch }; prefsVer++;
  if (!state.uid) return;
  if (!synced && SETTING_KEYS.some((k) => k in patch)) queueSettings();
  const key = K("prefs"), snap = state.prefs;
  const w = prefsWrite.catch(() => {}).then(() => store.put(key, snap));
  prefsWrite = w; await w;
}
// Rows 8 and 32: the schedule, units, reminders, weight range, usual foods, milestone dates and goal days follow the account to a new phone. The phone stays
// the working copy: offline, or with a server that doesn't know /settings yet, nothing here is ever felt.
// `settings:<account>` on the phone holds what both sides last agreed on, so a change made offline is found at the next start.
let settingsWait = null, settingsRun = null, settingsAt = 0, settingsOff = false;
function queueSettings() { if (DEMO || settingsOff) return; clearTimeout(settingsWait); settingsWait = setTimeout(() => syncSettings(), 900); }
async function syncSettings() {
  if (DEMO || settingsOff || !state.token || !state.uid || state.offline) return;
  if (settingsRun) return settingsRun.then(() => syncSettings()); // a change made during a sync gets its own turn
  const run = settingsRun = syncSettingsNow().catch(() => {}); // no signal: the next start or change tries again
  try { await run; } finally { settingsRun = null; }
}
async function syncSettingsNow() {
  const uid = state.uid, key = K("settings"), mine = () => state.uid === uid && !!state.token;
  let agreed = await store.json(key, null), got = null;
  const firstTime = !agreed; // the first screen isn't drawn yet: it will show the settings by itself
  clearTimeout(settingsWait);
  if (!agreed || Date.now() - settingsAt > 60000) {
    try { got = await api("/settings"); } catch (e) { if (e.status === 404) settingsOff = true; throw e; }
    settingsAt = Date.now();
  } else got = { rev: agreed.rev, settings: agreed.settings };
  for (let turn = 0; turn < 4; turn++) {
    if (!mine()) return;
    const now = pickSettings(state.prefs), { settings, set } = joinSettings(agreed?.settings, now, got.settings);
    const news = Object.fromEntries(SETTING_KEYS.filter((k) => !sameSetting(settings[k], now[k])).map((k) => [k, settings[k] ?? DEFAULT_PREFS[k]]));
    // What came from the account is on this phone before anything else is sent, so a stop half-way loses nothing.
    if (Object.keys(news).length) { await savePrefs(news, { synced: true }); settingsNews(news, firstTime); }
    agreed = { rev: got.rev, settings: got.settings };
    if (!mine()) return;
    if (!Object.keys(set).length) { await store.put(key, agreed); return; }
    try {
      const r = await api("/settings", { method: "PUT", body: { rev: got.rev, set } });
      got = { rev: r.rev, settings: { ...got.settings, ...Object.fromEntries(Object.entries(set).filter(([, v]) => v !== null)) } };
      for (const k of Object.keys(set)) if (set[k] === null) delete got.settings[k];
      agreed = got;
      if (mine()) await store.put(key, agreed);
    } catch (e) {
      if (e.code !== "settings_changed") { if (mine()) await store.put(key, agreed); throw e; }
      got = await api("/settings"); // another phone saved first: join again with what it saved
    }
  }
}
/** Something new came from the account: reminders follow it and the screen shows it, unless the person is busy in a sheet. */
function settingsNews(news, quiet) {
  if (["schedule", "reminders", "reminderTimes"].some((k) => k in news)) scheduleReminders();
  if ("usageShare" in news) sharingChanged();
  if (quiet || !$("#sheet").hidden || $("#daypop") || !state.me) return;
  if (state.tab === "today") today({ local: true }); else if (state.tab === "settings") settings(); else if (state.tab === "progress") render();
}
const pill = () => isPill(state.me?.medication);
const stopped = () => state.prefs.medStatus === "stopped";
// Item 30: the person's units (Settings), defaulting to the phone's region. W/V convert stored lb/oz for the screen.
const mu = () => ({ ...measureFor(navigator.language), ...(state.prefs?.measure || {}) });
const WU = () => mu().w, VU = () => mu().v;
const W = (lb) => toW(lb, WU()), V = (oz) => toV(oz, VU());
const wIn = (v) => fromW(v, WU());
const wBad = () => (WU() === "kg" ? "Enter kilograms between 32 and 317." : "Enter pounds between 70 and 700.");
// Waist is kept in inches; metric shows centimeters.
const CM_PER_IN = 2.54;
const LU = () => (WU() === "kg" ? "cm" : "in");
const L = (inch) => (inch == null ? "" : WU() === "kg" ? Math.round(inch * CM_PER_IN) : Math.round(inch * 10) / 10);
const lIn = (v) => { const x = +String(v).replace(",", "."); return WU() === "kg" ? x / CM_PER_IN : x; };
const glassOz = () => (GLASSES.includes(state.prefs?.glass) ? state.prefs.glass : 8);

// Weights: from the server when it sends them, plus any still on the phone.
function myWeights() {
  const list = (state.me?.weights || []).map((w) => ({ day: w.day, lb: Number(w.lb), waist: w.waist_in == null ? null : Number(w.waist_in), ids: w.ids || [] }));
  for (const i of state.outbox) if (i.body.kind === "weight") list.push({ day: i.body.day, lb: i.body.amount, waist: null, ids: [] });
  const byDay = {}; for (const w of list) byDay[w.day] = w; // one per day, the latest
  return Object.values(byDay).sort((a, b) => (a.day < b.day ? -1 : 1));
}

// ---------- subscriptions (RevenueCat) ----------
let rcReady = false;
async function rcSetup() {
  if (!native || !CFG.rcKey || !P.Purchases || !state.me) return;
  try {
    if (!rcReady) {
      // MANUAL_ONLY: by default the kit also sends the phone's vendor ID, which our privacy page and App Privacy don't list (Dec 24).
      await P.Purchases.configure({ apiKey: CFG.rcKey, appUserID: state.me.id, deviceIdentifierCollectionMode: "MANUAL_ONLY" }); rcReady = true;
    }
    else await P.Purchases.logIn({ appUserID: state.me.id });
  } catch (e) { console.warn("RevenueCat", e); }
}
// The "where did you hear" answer also goes to RevenueCat, where payers live, so cost per payer can be judged per channel.
// Only while "Share usage stats" is on; otherwise the answer stays on this phone.
async function rcSource(source) {
  if (!source || !statsOn()) return;
  try {
    if (!rcReady) await rcSetup();
    if (!rcReady) return;
    await P.Purchases.setAttributes({ source });
    await P.Purchases.setMediaSource({ mediaSource: source });
  } catch (e) { console.warn("RevenueCat source", e); }
}

async function showPaywall(fromSetup, page = 1, why = "", { firstMeal = null } = {}) {
  track("paywall_view", { from: firstMeal != null ? "first_meal" : fromSetup ? "setup" : why ? "limit" : "app", page });
  const goal = state.me?.proteinGoal || 100;
  if (fromSetup && page === 1) {
    const gw = state.prefs.goalWeight, med = state.me?.medication || "";
    const p1 = openSheet(`${anchor("check-circle")}<h1 class="center">Your plan is ready</h1>
      <div class="plan">
        <div><b>${ic("target")}</b><p><strong>${goal} g of protein a day</strong>About ${proteinPerMeal(goal)} g a meal, a starting point that supports muscle</p></div>
        <div><b>${ic(pill() ? "pill" : "syringe")}</b><p><strong>${pill() ? "Your daily pill" : "Your shot week"}</strong>${pill() ? (waitToEat(med) ? "With the 30-minute timer" : "A quick daily check-in") : "Site rotation and the days that tend to be harder"}</p></div>
        <div><b>${ic("dumbbell")}</b><p><strong>Two strength sessions a week</strong>Tracked on Today</p></div>
        <div><b>${ic("chart")}</b><p><strong>${gw ? `A trend line to ${W(gw)} ${WU()}` : "Your weight trend"}</strong>Then a range to stay in</p></div>
      </div>`, "Not now");
    const b = document.createElement("button"); b.className = "big"; b.textContent = "Continue";
    b.onclick = () => { select(); showPaywall(true, 2); }; p1.insertBefore(b, p1.querySelector("[data-close]"));
    return;
  }
  // Dec 22 (Codex + coordinator review): the offer comes first; the free way out sits right under the plans.
  // 6.9 Pro plan (his approval Dec 13; spec 18): Free helps you track, Pro helps you plan the week ahead.
  // An X at the top closes it (no bottom "Not now"); from setup, "Continue free" sits under the purchase line.
  const whyHtml = why ? `<div class="limit-why">${esc(why)}${/photo|searching foods/i.test(why) ? `<button class="link" id="pw-type">${ic("search", "sm")}Search foods instead</button>` : ""}</div>` : "";
  // Item 7: after the first logged meal, the sheet opens on that win and previews the person's own week with Pro.
  const wk = firstMeal != null ? proWeek({ lastShotDay: (await myShots().catch(() => []))[0]?.day || null, schedule: state.prefs.schedule, pill: pill(), stopped: stopped() }) : null;
  const TAG = { shot: "Shot", gentle: "Gentle", note: "Note" };
  const head = wk ? `<p class="nu-win">${ic("check", "sm")}First meal logged${firstMeal > 0 ? ` · ${firstMeal} g protein` : ""}</p>
    <h1>Your week with Pro</h1>
    <section class="nu-week" aria-label="Your week with Pro"><div class="strip" aria-hidden="true">${wk.days.map((d) => `<div class="${d.tag}"><span>${d.letter}</span><i>${TAG[d.tag] || ""}</i></div>`).join("")}</div>
      <ul>${wk.lines.map((l) => `<li><b>${esc(l.when)}</b>${esc(l.what)}</li>`).join("")}</ul></section>
    <ul class="pro-list">${PRO_LIST
      .map((t) => `<li>${ic("check")}<span>${t}</span></li>`).join("")}</ul>`
    : `<h1>${/^AI estimates/.test(why) ? "Easier meal logging with Pro" : `Plan your week with ${BRAND} Pro`}</h1>
    <ul class="pro-list">${PRO_LIST
      .map((t) => `<li>${ic("check")}<span>${t}</span></li>`).join("")}</ul>`;
  const panel = openSheet(`${head}
    <div id="pw-body"><div class="skel" style="height:220px"></div></div>`, "Close", { bar: true });
  const body = panel.querySelector("#pw-body");
  const tail = (trial = false) => `${fromSetup || wk ? `<button class="ghost" id="pw-free">Continue free</button>` : ""}
    <p class="center"><button class="link" id="pw-restore">Restore purchase</button>${canRedeem() ? ` · <button class="link" id="pw-redeem">Redeem a code</button>` : ""}</p>
    <p class="legal">${trial ? `Payment is charged to your ${OS.acct} when the free trial ends. When the free trial ends, the paid subscription starts.` : `Payment is charged to your ${OS.acct} when you confirm.`} The subscription renews automatically at the same price each period unless you ${OS.cancelBy} the end of the period, ${OS.cancel}.</p>
    <p class="legal"><a href="${CFG.site}/terms" target="_blank" style="white-space:nowrap">Terms of Use</a> · <a href="${CFG.site}/privacy" target="_blank" style="white-space:nowrap">Privacy Policy</a></p>
    <p class="legal">${BRAND}'s coach is AI, not a medical professional.</p>`;
  const wireTail = () => {
    body.querySelector("#pw-type")?.addEventListener("click", () => { closeSheet(); setTimeout(foodSearch, 300); });
    body.querySelector("#pw-free")?.addEventListener("click", () => { track("paywall_free"); closeSheet(); });
    body.querySelector("#pw-restore")?.addEventListener("click", restore);
    body.querySelector("#pw-redeem")?.addEventListener("click", redeem);
  };
  if (!native || !CFG.rcKey) { body.innerHTML = `${whyHtml}<div class="empty">${ic("info")}Subscriptions open when the app is ${ANDROID ? "on Google Play" : "in the App Store"}.</div>${tail()}`; wireTail(); return; }
  try {
    const off = await P.Purchases.getOfferings();
    const cur = off.current || {};
    // Yearly first (better value, picked by default), then monthly.
    const plans = [cur.annual, cur.monthly].filter(Boolean);
    if (!plans.length && cur.availablePackages?.[0]) plans.push(cur.availablePackages[0]);
    if (!plans.length) throw new Error("No plan is available right now.");
    // Only promise a free trial when Apple says this Apple ID can get one.
    const ids = plans.map((k) => k.product.identifier).filter(Boolean);
    let elig = {};
    // Google never answers the eligibility check (always "unknown"): on Android, RevenueCat puts the free phase in the
    // product's default option only when this Google account can get the trial, so that is read instead.
    if (!ANDROID && plans.some((k) => k.product.introPrice?.price === 0)) {
      try { elig = (await P.Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: ids })) || {}; } catch { elig = {}; }
    }
    const info = plans.map((k) => {
      const p = k.product, intro = p.introPrice;
      if (ANDROID) {
        const free = p.defaultOption?.freePhase, bp = free?.billingPeriod;
        const gIntro = bp ? { periodNumberOfUnits: bp.value, periodUnit: bp.unit } : intro?.price === 0 ? intro : null;
        const days = gIntro ? trialDays(gIntro) : 0;
        return { pkg: k, p, per: periodWord(p.subscriptionPeriod) || "month", eligible: days > 0, days };
      }
      const eligible = !!(intro && intro.price === 0 && elig[p.identifier]?.status === 2);
      return { pkg: k, p, per: periodWord(p.subscriptionPeriod) || "month", eligible, days: eligible ? trialDays(intro) : 0 };
    });
    const yr = info.find((x) => x.per === "year"), mo = info.find((x) => x.per === "month");
    const save = yr && mo ? yearlySaving(mo.p.price, yr.p.price) : 0;
    const monthly = (x) => money(x.p.price / 12, x.p.currencyCode); // rounded ($6.67); the store's own string cuts it to $6.66
    let pick = 0, rowSeen;
    const draw = () => {
      const x = info[pick], { p, per, days } = x;
      const trial = x.eligible && per === "year" && days > 0; // spec 18: the trial is shown for yearly only
      const dateIn = (n) => new Date(`${addDays(localDay(), n)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      // Row 12: the charge date and the last safe day to cancel. Apple needs 24 hours, so a bare date there is two days before.
      const ends = trial ? dateIn(days) : "", cancelBy = trial && days > 2 ? dateIn(days - (ANDROID ? 1 : 2)) : "";
      body.innerHTML = `${info.length > 1 ? `<div class="plans" role="radiogroup" aria-label="Choose a plan">${info.map((y, i) => `
          <button class="plan-opt${i === pick ? " on" : ""}" role="radio" aria-checked="${i === pick}" data-i="${i}"
            aria-label="${y.per === "year" ? "Yearly" : "Monthly"}, ${esc(y.p.priceString)} a ${y.per}${i === pick ? ", selected" : ""}">
            ${i === pick ? ic("check-circle", "sm") : ""}
            <b>${y.per === "year" ? "Yearly" : "Monthly"}</b>
            <span>${esc(y.p.priceString)}<i> / ${y.per}</i></span>
            <small>${y.per === "year" ? `About ${esc(monthly(y))} a month` : "Billed monthly"}</small>
            ${y.per === "year" && save ? `<em>Save ${save}%</em>` : ""}
          </button>`).join("")}</div>` : ""}
        ${whyHtml || `<p class="pro-free">${ic("check")}<span><b>Stays free:</b> food search, barcodes, your usuals, all tracking, reminders, charts, doctor summary and export.</span></p>`}
        ${trial ? `<div class="timeline">
          <div><i class="on"></i><b>Today</b><span>Start your free trial</span></div>
          ${days > 2 && canRemind ? `<div><i></i><b>Reminder</b><span>About 2 days before your trial ends</span></div>` : ""}
          <div><i></i><b>${esc(ends)}</b><span>${cancelBy ? `${esc(p.priceString)}, unless you cancel by ${esc(cancelBy).replace(" ", "\u00a0")}.` : `${esc(p.priceString)} unless you cancel ${ANDROID ? "before then" : "24+ hours before"}.`}</span></div>
        </div>` : ""}
        <div class="pw-cta"><button class="big" id="pw-buy">${trial ? `Start ${days} days free` : `Subscribe for ${esc(p.priceString)} a ${per}`}</button>
        <p class="pw-renew">${cancelBy ? `${days} days free, then ${esc(p.priceString)} a year from ${esc(ends)}.<br>Renews automatically.<br>Cancel by ${esc(cancelBy)} and you pay nothing.` : trial ? `Then ${esc(p.priceString)} a year. Renews automatically.` : `Billed today. Renews every ${per}.${per === "month" ? " No free trial." : ""}`}</p></div>
        ${tail(trial)}`;
      body.querySelectorAll(".plan-opt").forEach((b) => b.onclick = () => { if (pick === +b.dataset.i) return; pick = +b.dataset.i; select(); draw(); body.querySelector(".plan-opt.on")?.focus(); });
      body.querySelector("#pw-buy").onclick = () => buy(x.pkg, trial ? days : 0);
      wireTail();
      // The row under the button (Restore, or Continue free) never shows as a sliced line at the bottom edge or under the Home indicator (20 px): whole, or not yet (QA, Dec 22).
      const row = body.querySelector(".pw-cta+*");
      if (row && window.IntersectionObserver) { rowSeen?.disconnect(); (rowSeen = new IntersectionObserver(([e]) => row.classList.toggle("cut", e.intersectionRatio < .8), { root: panel, rootMargin: "0px 0px -20px 0px", threshold: [0, .8, 1] })).observe(row); }
    };
    // The "reminder 2 days before your trial ends" step only shows when the phone can actually remind.
    const canRemind = await notifyAllowed(false);
    draw();
  } catch (e) {
    body.innerHTML = `${whyHtml}<div class="empty">${ic("alert")}${esc(e.message || "Couldn't load the plans.")}</div><button class="ghost" id="pw-retry">Try again</button>${tail()}`;
    body.querySelector("#pw-retry").onclick = () => showPaywall(fromSetup, 2, why);
    wireTail();
  }
}
function money(n, cur) { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "USD" }).format(Math.round(n * 100) / 100); } catch { return `$${(Math.round(n * 100) / 100).toFixed(2)}`; } } // spec 18: $4.17, not $4.16
// "P1M" → "month", "P1Y" → "year", "P1W" → "week".
function periodWord(iso) { const m = /^P1([WMY])$/.exec(iso || ""); return m ? { W: "week", M: "month", Y: "year" }[m[1]] : ""; }
function trialDays(intro) { const n = intro?.periodNumberOfUnits || 0, u = String(intro?.periodUnit || "").toUpperCase(); return u.startsWith("DAY") ? n : u.startsWith("WEEK") ? n * 7 : u.startsWith("MONTH") ? n * 30 : 0; }

// Codex C7: Apple can finish before the server hears from RevenueCat. After a purchase, Sately keeps checking
// for about 8 s and says so ("Confirming"), and never closes the paywall silently while Pro is still off.
async function afterPurchase(trial, { purchased = false } = {}) {
  const btn = $("#pw-buy"); if (purchased && btn) { btn.disabled = true; btn.dataset.label ||= btn.textContent; btn.textContent = "Confirming your purchase…"; }
  state.me = await api("/me?refresh=1");
  for (let i = 0; purchased && !state.me.access.subscribed && i < 4; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    state.me = await api("/me?refresh=1");
  }
  if (state.me.access.subscribed || !purchased) {
    closeSheet();
    if (state.me.access.subscribed) { notify("SUCCESS"); toast("You're all set. Welcome to Pro.", "check"); if (trial) trialReminder(trial); }
    render(); return;
  }
  // Paid, but not confirmed yet: stay on the sheet, say what happened, keep checking quietly.
  if (btn?.isConnected) { btn.disabled = false; btn.textContent = btn.dataset.label || "Try again"; }
  const note = $("#sheet .panel #pw-wait") || Object.assign(document.createElement("p"), { id: "pw-wait", className: "hint" });
  note.setAttribute("role", "status");
  note.innerHTML = `${ic("info")}<span>${OS.payer} took your purchase. ${BRAND} is still confirming it, which can take a minute. Pro turns on by itself; you won't be charged twice. <button class="link" id="pw-wait-restore">Check again</button></span>`;
  if (!note.isConnected) $("#sheet .panel #pw-body")?.prepend(note);
  note.querySelector("#pw-wait-restore")?.addEventListener("click", restore);
  const check = async () => {
    if (state.me?.access?.subscribed) return;
    try { state.me = await api("/me?refresh=1"); } catch { return; }
    if (!state.me.access.subscribed) return;
    if ($("#sheet #pw-wait")) closeSheet(true);
    notify("SUCCESS"); toast("You're all set. Welcome to Pro.", "check"); if (trial) trialReminder(trial); render();
  };
  [15000, 45000, 90000].forEach((ms) => setTimeout(check, ms));
}
async function buy(pkg, trial) {
  const plan = String(pkg?.packageType || pkg?.identifier || "?").slice(0, 30);
  track("purchase_start", { plan, trial: Boolean(trial) });
  try { await P.Purchases.purchasePackage({ aPackage: pkg }); }
  catch (e) {
    const cancelled = e?.userCancelled || /cancel/i.test(e?.message || "");
    track(cancelled ? "purchase_cancel" : "purchase_fail", { plan });
    if (!cancelled) fail(e.message || "Purchase didn't go through.");
    return;
  }
  track("purchase_done", { plan, trial: Boolean(trial) }); flushEvents();
  try { await afterPurchase(trial, { purchased: true }); }
  catch {
    closeSheet(); notify("SUCCESS");
    toast(`Your purchase went through. Pro turns on as soon as ${BRAND} can reach its server.`, "check");
    if (trial) trialReminder(trial);
    setTimeout(() => afterPurchase(false).catch(() => {}), 15000);
  }
}
async function restore() {
  try { await P.Purchases.restorePurchases(); track("restore_done"); await afterPurchase(false); if (!state.me.access.subscribed) toast(`No subscription found for this ${OS.acct}.`); }
  catch (e) { fail(e.message || "Couldn't restore."); }
}
// 1.0.1 (his OK Dec 14): creator and promo codes open Apple's own redeem sheet (RevenueCat). Apple says nothing back when a
// code is used, so Sately checks the subscription a few times afterwards and when the person comes back to the app.
const canRedeem = () => native && !ANDROID && CFG.rcKey && typeof P.Purchases?.presentCodeRedemptionSheet === "function";
let redeemWatch = 0;
async function redeemCheck() {
  if (!redeemWatch || !state.me) return;
  try { state.me = await api("/me?refresh=1"); } catch { return; }
  if (!state.me.access.subscribed) return;
  redeemWatch = 0; track("redeem_done"); closeSheet(true); notify("SUCCESS"); toast("Your code worked. Welcome to Pro.", "check"); render();
}
async function redeem() {
  track("redeem_open");
  try { await P.Purchases.presentCodeRedemptionSheet(); }
  catch (e) { return fail(e.message || "Couldn't open the code sheet."); }
  const id = ++redeemWatch;
  for (const ms of [4000, 12000, 30000, 60000, 120000]) setTimeout(() => { if (redeemWatch === id) redeemCheck(); }, ms);
  // Stop watching after the last check, so an unused code doesn't cost a RevenueCat lookup on every return (QA note).
  setTimeout(() => { if (redeemWatch === id) redeemWatch = 0; }, 125000);
}

// ---------- reminders (on the phone, nothing sent to a server) ----------
// No reminder needs the minute (Android pass Dec 20, 2): Android would open its "Alarms & reminders" page, whose
// switch is greyed out because the app doesn't ask for exact alarms (Play limits that permission). Inexact it is.
const LN = () => P.LocalNotifications && {
  ...P.LocalNotifications,
  schedule: (o) => P.LocalNotifications.schedule(ANDROID ? { ...o, notifications: (o.notifications || []).map((n) => ({ ...n, isExactNotification: false })) } : o),
  cancel: (o) => P.LocalNotifications.cancel(o), getPending: () => P.LocalNotifications.getPending(),
  checkPermissions: () => P.LocalNotifications.checkPermissions(), requestPermissions: () => P.LocalNotifications.requestPermissions(),
};
const ymd = (day) => { const [year, month, d] = day.split("-").map(Number); return { year, month, day: d }; };
async function notifyAllowed(ask) {
  if (!LN()) return false;
  try {
    let p = await LN().checkPermissions();
    if (p.display !== "granted" && ask) p = await LN().requestPermissions();
    return p.display === "granted";
  } catch { return false; }
}
const remAt = (key) => reminderTime(state.prefs.reminderTimes, key, pill());
const clock = (t) => new Date(`2026-01-05T${t}:00`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
/** Every id a reminder can have. The pill timer (5) and the trial reminder (4) are set on their own. */
const REM_IDS = [1, 2, 3, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 21, 22, 23, ...Array.from({ length: 14 }, (_, i) => 31 + i)];
// One run at a time: a meal, a shot and a return to the app can all ask at once, and each run clears the last one first.
let remRun = Promise.resolve();
const scheduleReminders = () => (remRun = remRun.catch(() => {}).then(setReminders));
/** True when the phone won't show notifications from the app: never asked, "Not now", refused, or a new phone. */
const notifyOff = async () => !!LN() && !(await notifyAllowed(false));
async function setReminders() {
  if (!state.me || !(await notifyAllowed(false))) return;
  const r = state.prefs.reminders, list = [], now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes(), today = localDay();
  const on = (day, t) => { const [hour, minute] = t.split(":").map(Number); return { on: { ...ymd(day), hour, minute }, allowWhileIdle: true }; };
  const shots = await myShots();
  if (r.dose && !stopped()) {
    const at = remAt("dose");
    // One reminder per day for the next week, and none for a day whose pill is already logged (no streak talk on medicine).
    if (pill()) pillReminderDays(today, await pillLoggedToday(), nowMin, minutesOf(at)).forEach((d, i) => list.push({ id: 11 + i, title: "Pill time", body: "Time for today's pill. Log it when you've taken it.", schedule: on(d, at) }));
    else if (shots[0]) {
      let k = 21;
      for (const d of doseReminderDays({ last: shots[0].day, schedule: state.prefs.schedule, today, nowMin, at: minutesOf(at) }))
        list.push(d.missed ? { id: k++, title: "Your usual shot day", body: `Your last logged shot is ${shortDate(shots[0].day)}. If you took one since, add it. Not sure about the timing? Ask your pharmacist.`, schedule: on(d.day, at) }
          : { id: 1, title: "Shot day", body: "Your next shot is due today. Log it to see the next site.", schedule: on(d.day, at) });
    } else if (state.prefs.since) {
      // Nothing logged yet, so there is no shot day to remind about: one nudge the day after setup and one a week in.
      [1, 7].map((n) => addDays(state.prefs.since, n)).filter((d) => d > today || (d === today && nowMin < minutesOf(at)))
        .forEach((d, i) => list.push({ id: 21 + i, title: "Set your shot day", body: "Log your last shot, and your reminders follow it from there.", schedule: on(d, at) }));
    }
  }
  // Item 23: the night before a shot, and the gentle days and 4-week check-in after a dose step-up.
  if (!pill() && !stopped()) for (const n of shotNudges({ shots, schedule: state.prefs.schedule, reminders: r, hourNow: now.getHours(), minuteNow: now.getMinutes(), eveAt: remAt("eve") }))
    list.push({ id: n.id, title: n.title, body: n.body, schedule: { on: { ...ymd(n.day), hour: n.hour, minute: n.minute }, allowWhileIdle: true } });
  // Single days, not one that repeats: a repeating one can't leave out the day the goal is already met. Set again on every open.
  if (r.protein) proteinCheckDays({ today, metToday: state.metDay === today, nowMin, at: minutesOf(remAt("protein")) })
    .forEach((d, i) => list.push({ id: 31 + i, title: "Protein check", body: "How is your protein today? A shake or a yogurt is an easy win.", schedule: on(d, remAt("protein")) }));
  if (r.weigh) { const [hour, minute] = remAt("weigh").split(":").map(Number); list.push({ id: 3, title: "Weekly weigh-in", body: "Weigh in before breakfast. The trend matters more than any single day.", schedule: { on: { weekday: 2, hour, minute }, allowWhileIdle: true } }); }
  try { await LN().cancel({ notifications: REM_IDS.map((id) => ({ id })) }); } catch {}
  if (list.length) try { await LN().schedule({ notifications: list }); } catch (e) { console.warn("reminders", e); }
}
/** The protein goal was met or un-met today: today's protein check goes or comes back. */
function goalMetToday(met) {
  const was = state.metDay === localDay();
  state.metDay = met ? localDay() : null;
  if (met !== was) scheduleReminders();
}
// The trial reminder is timed from the trial end the store confirms (RevenueCat customer info), never from today's date:
// see trialReminderPlan in lib.js. If the end can't be confirmed, nothing timed is promised and the person is told where to look.
async function trialEnd() {
  try {
    const info = (await P.Purchases.getCustomerInfo())?.customerInfo || {};
    const ents = Object.values(info.entitlements?.active || {});
    const t = ents.find((e) => String(e?.periodType || "").toUpperCase() === "TRIAL" && e?.expirationDate) || null;
    return t ? Date.parse(t.expirationDate) || null : null;
  } catch { return null; }
}
async function trialReminder(days) {
  if (!(days > 0)) return;
  const manage = ANDROID ? "Play Store → Payments & subscriptions → Subscriptions" : "Settings → your name → Subscriptions";
  const end = await trialEnd(), plan = trialReminderPlan({ expiresAt: end, now: Date.now(), store: ANDROID ? "android" : "ios" });
  if (!plan && end) return toast(`Your trial ends too soon for a reminder. To cancel, go to ${manage}.`, "info", { ms: 8000 });
  if (!plan) return toast(`Your trial's end date is in ${manage}. ${BRAND} couldn't confirm it, so it won't send a reminder.`, "info", { ms: 6000 });
  // Never silent: whoever starts a trial either gets the reminder or is told there won't be one, and where to cancel.
  const none = (why) => toast(`${why}, so ${BRAND} can't remind you before your trial ends. To cancel, go to ${manage}.`, "info", { ms: 8000 });
  if (!(await notifyAllowed(true))) return none("Notifications are off");
  try { await LN().schedule({ notifications: [{ id: 4, title: plan.title, body: plan.body, schedule: { at: new Date(plan.at), allowWhileIdle: true } }] }); }
  catch (e) { console.warn("trial reminder", e); none("The reminder couldn't be set"); }
}

// A trial cancelled in the store (or already over) must not still get "your trial ends soon". Checked when Sately opens or comes
// back. Only acts on a clear answer from the store; when it can't be read, the reminder stays.
async function trialReminderCheck() {
  if (!LN() || !P.Purchases || !CFG.rcKey) return;
  try {
    if (!(await LN().getPending())?.notifications?.some((n) => n.id === 4)) return;
    const active = (await P.Purchases.getCustomerInfo())?.customerInfo?.entitlements?.active;
    if (!active) return;
    const t = Object.values(active).find((e) => String(e?.periodType || "").toUpperCase() === "TRIAL");
    if (!t || t.willRenew === false) await LN().cancel({ notifications: [{ id: 4 }] });
  } catch (e) { console.warn("trial reminder check", e); }
}
// Logging out clears every reminder on the phone. Logging back in sets them again: the everyday ones, and the trial one from the
// store's own end date while the trial is running and not cancelled (QA, Dec 22). trialReminder says so when it can't be set.
async function remindersBack() {
  await scheduleReminders();
  if (!P.Purchases || !CFG.rcKey) return;
  try {
    const active = (await P.Purchases.getCustomerInfo())?.customerInfo?.entitlements?.active || {};
    const t = Object.values(active).find((e) => String(e?.periodType || "").toUpperCase() === "TRIAL");
    if (t && t.willRenew !== false) await trialReminder(1);
  } catch (e) { console.warn("trial reminder", e); }
}

// ---------- Apple Health: optional, off until turned on in Me. Health data is never used for ads or marketing. ----------
const healthOn = () => Boolean(state.prefs.health && P.Health && !DEMO);
async function healthConnect() {
  if (!P.Health || DEMO) { toast(ANDROID ? `Health Connect comes to ${BRAND} in a later update.` : "Apple Health works in the iPhone app."); return false; }
  try {
    const av = await P.Health.isAvailable();
    if (!av?.available) { toast(`${OS.health} isn't available on this device.`); return false; }
    await P.Health.requestAuthorization({ read: ["weight", "workouts", "steps"], write: ["weight"] });
    await savePrefs({ healthSteps: true }); state.act = {};
    await savePrefs({ health: true });
    const n = await healthPull(true);
    toast(n ? `${OS.health} connected. Brought in ${n} new entr${n === 1 ? "y" : "ies"}.` : `${OS.health} connected.`);
    return true;
  } catch (e) { toast(e?.message || `Couldn't connect ${OS.health}.`); return false; }
}
async function healthSaveWeight(lb) {
  if (!healthOn()) return;
  try { await P.Health.saveSample({ dataType: "weight", value: Math.round((lb / 2.20462) * 100) / 100 }); } catch {}
}
// Item 6 (his ask: steps and workouts from Apple Health): Today's Activity card. Read on the phone and shown on
// the phone: steps and workouts are not sent to the server and not given to the AI. People who connected Health
// before this update are asked once, from the card, to allow steps.
const actKey = (day) => `${state.uid || ""}|${day}`;
async function allowSteps() {
  try {
    await P.Health.requestAuthorization({ read: ["weight", "workouts", "steps"], write: ["weight"] });
    await savePrefs({ healthSteps: true }); state.act = {}; tap();
    paintActivity(state.day);
  } catch (e) { fail(e?.message || `Couldn't reach ${OS.health}.`); }
}
function activityHtml(day) {
  if (!healthOn()) return "";
  if (!state.prefs.healthSteps) return `<div class="card act-card" id="act-ask"><p class="eyebrow">Activity</p><p class="act-head">See your steps and workouts here</p>
    <p class="small muted">${BRAND} reads them from ${OS.health} and keeps them on this phone.</p><div class="actions"><button class="ghost" id="act-allow">${ic("heart", "sm")}Allow steps in ${OS.health}</button></div></div>`;
  const a = state.act?.[actKey(day)]?.data;
  if (!a) return `<div class="card act-card" id="act-card" aria-busy="true"><p class="eyebrow">Activity</p><div class="skel" style="height:64px"></div></div>`;
  const max = Math.max(1, ...a.week.map((d) => d.steps));
  return `<div class="card act-card" id="act-card"><p class="eyebrow" role="heading" aria-level="2">Activity</p><p class="act-head">${esc(a.headline)}</p>
    ${a.any ? `<div class="act-stats"><div><b>${a.steps.toLocaleString("en-US")}</b><span>steps</span></div><div><b>${a.minutes ? `${a.minutes} min` : "None"}</b><span>${a.minutes ? esc(a.label) : "workouts"}</span></div></div>
    <div class="act-bars" role="img" aria-label="Steps on the last 7 days: ${a.week.map((d) => d.steps.toLocaleString("en-US")).join(", ")}">${a.week.map((d, i) => `<i${i === 6 ? ' class="on"' : ""} style="height:${Math.max(6, Math.round((d.steps / max) * 100))}%"></i>`).join("")}</div>`
      : `<p class="small muted">Nothing from ${OS.health} for the last 7 days. If you carry your ${OS.phone} or wear a watch, ${OS.healthHint}.</p>`}
    <p class="act-foot">${ic("heart", "sm")}<span>From ${OS.health}. Kept on this phone.</span></p></div>`;
}
/** Fills the Activity card for `day`: from memory at once, then from Apple Health when that is older than 5 minutes. */
async function paintActivity(day) {
  const slot = $("#activity"); if (!slot) return;
  slot.innerHTML = activityHtml(day);
  $("#act-allow")?.addEventListener("click", guard(allowSteps));
  if (!healthOn() || !state.prefs.healthSteps) return;
  const key = actKey(day), have = (state.act ||= {})[key];
  if (have && Date.now() - have.at < 300000) return;
  try {
    const [y, m, d] = day.split("-").map(Number);
    const start = new Date(y, m - 1, d - 6).toISOString(), end = new Date(y, m - 1, d + 1).toISOString();
    const [st, wk] = await Promise.all([
      P.Health.queryAggregated({ dataType: "steps", startDate: start, endDate: end, bucket: "day", aggregation: "sum" }).catch(() => ({ samples: [] })),
      P.Health.queryWorkouts({ startDate: new Date(y, m - 1, d).toISOString(), endDate: end, limit: 50 }).catch(() => ({ workouts: [] })),
    ]);
    state.act[key] = { at: Date.now(), data: activityDay({ buckets: st?.samples || [], workouts: wk?.workouts || [], day, isToday: day === localDay() }) };
  } catch { state.act[key] = { at: Date.now(), data: activityDay({ day, isToday: day === localDay() }) }; }
  const now = $("#activity");
  if (now && state.tab === "today" && state.day === day) now.innerHTML = activityHtml(day);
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
    // Four at a time instead of one by one (a month of Health data is up to ~60 saves).
    const jobs = [...r.weights.map((x) => () => send("/logs", { day: x.day, kind: "weight", amount: x.lb })),
      ...r.strength.map((x) => () => send("/logs", { day: x.day, kind: "strength", amount: x.minutes, label: OS.health }))];
    for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => j()));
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
  openSheet(`<h1>Your plan to hold steady</h1>
    <p class="muted">When people stop a GLP-1, hunger usually comes back and weight tends to follow: in one study, people regained about two-thirds of what they lost within a year of stopping. The habits below are the part you keep.</p>
    <div class="plan">
      <div><b>1</b><p><strong>Protein first, ${g} g a day</strong>About ${proteinPerMeal(g)} g at each meal. It keeps you full and helps keep muscle.</p></div>
      <div><b>2</b><p><strong>Strength twice a week</strong>Strength work helps you keep muscle as you lose weight.</p></div>
      <div><b>3</b><p><strong>Weigh in weekly${range ? `, and stay between ${W(range.low)} and ${W(range.high)} ${WU()}` : ""}</strong>If you drift above it, ${BRAND} shows it early, while it's small.</p></div>
      <div><b>4</b><p><strong>Fiber, water, slow meals</strong>Stop at comfortable, not full. It's what the medicine taught you.</p></div>
    </div>
    ${sourcesHtml([STOP_SOURCE, ...GLP1_SOURCE])}
    <p class="legal">Any change to your medicine is a decision for you and your doctor.</p>`, "Done");
}
function rangeSheet() {
  const ws = weightStats(myWeights(), state.prefs.goalWeight), r = keepRange(ws) || { low: "", high: "" };
  const panel = openSheet(`<h1>Your steady range</h1><p class="muted">A few pounds of room is normal: water and salt move the scale day to day. Most people use about ${WU() === "kg" ? "1.5 kg" : "3 lb"} either side of their goal.</p>
    <div class="row"><div><label for="lo">Low (${WU()})</label><input id="lo" type="number" inputmode="decimal" step="any" value="${W(r.low)}"></div><div><label for="hi">High (${WU()})</label><input id="hi" type="number" inputmode="decimal" step="any" value="${W(r.high)}"></div></div>
    <button class="big" id="save">Save range</button>`);
  panel.querySelector("#save").onclick = async () => {
    const low = wIn(panel.querySelector("#lo").value), high = wIn(panel.querySelector("#hi").value);
    if (!(low >= 70 && high <= 700 && high >= low && high - low <= 30.05)) return toast(WU() === "kg" ? "Pick a range in kilograms, up to 13.6 kg wide." : "Pick a range in pounds, up to 30 lb wide.");
    await savePrefs({ keepRange: { low, high } }); closeSheet(); toast("Range saved", "check"); render();
  };
}

// ---------- how Sately works things out (Apple guideline 1.4.1: say how, point to a doctor) ----------
function howProtein(goal = state.me?.proteinGoal || 100) {
  openSheet(`<h1>How ${BRAND} picks your protein</h1>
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
let sheetReturn = null, sheetTimer = null, sheetGoneAt = 0;
// For sheets the app opens on its own (milestones, the survey): they wait for a calm moment.
let lastSheetClose = 0, lastTouch = 0;
document.addEventListener("pointerdown", () => { lastTouch = Date.now(); }, true);
const calmOnToday = () => $("#sheet").hidden && state.tab === "today" && Date.now() - lastSheetClose > 2500 && Date.now() - lastTouch > 1200;
// iOS 26 sheet bar (spec 16 §5): a 44 pt glass X on the leading edge and, for forms, an ink checkmark (Save) trailing.
// It replaces the stacked bottom Cancel button. `save` names the form whose submit the checkmark triggers.
const sheetBar = (save) => `<div class="sheet-bar"><button type="button" class="round" data-close aria-label="Close">${ic("x")}</button>${save ? `<button type="submit" form="${save}" class="round ok" aria-label="Save">${ic("check")}</button>` : ""}</div>`;
let sheetSize = null;
// The keyboard covers the bottom of the layout viewport on iOS. While it is up, the sheet takes the visible
// viewport's size and place, so the focused field and Save stay reachable (audit U8).
const vv = window.visualViewport;
function fitSheet() {
  const s = $("#sheet"), root = document.documentElement;
  const kb = vv && !s.hidden && vv.height < window.innerHeight - 80;
  root.classList.toggle("kb-sheet", !!kb);
  if (kb) { s.style.top = vv.offsetTop + "px"; s.style.height = vv.height + "px"; s.style.bottom = "auto"; root.style.setProperty("--vvh", vv.height + "px"); }
  else { s.style.top = s.style.height = s.style.bottom = ""; root.style.removeProperty("--vvh"); }
}
vv?.addEventListener("resize", fitSheet); vv?.addEventListener("scroll", fitSheet);
function openSheet(html, closeLabel = "Close", opts = {}) {
  $("#daypop")?.close();
  const s = $("#sheet");
  clearTimeout(sheetTimer); s.classList.remove("closing", "leaving"); sheetGoneAt = 0;
  clearTimeout(toastTimer); clearTimeout(toastWait); $("#toast").hidden = true; // a toast still waiting for the last sheet to leave never lands on the new one
  if (s.hidden) sheetReturn = document.activeElement;
  s.innerHTML = opts.bar ? `<div class="panel" role="dialog" aria-modal="true" tabindex="-1"><div class="grab"></div>${sheetBar(opts.save)}${html}</div>`
    : `<div class="panel" role="dialog" aria-modal="true" tabindex="-1"><div class="grab"></div>${html}<button data-close>${esc(closeLabel)}</button></div>`;
  s.hidden = false;
  const panel = s.querySelector(".panel"), h = panel.querySelector("h1");
  if (h) { h.id = "sheet-title"; panel.setAttribute("aria-labelledby", "sheet-title"); } else panel.setAttribute("aria-label", "Details");
  for (const el of [screen, $("#tabs")]) el.inert = true;
  // A sheet that grows near full height docks to the bottom edge like an iOS large sheet, instead of floating with a strip under it.
  sheetSize?.disconnect();
  // Decided from the floating height alone (measured with .tall off, in the same frame, so nothing paints between):
  // the same sheet on the same phone always docks or always floats. The old 66-78% two-threshold band made it depend on
  // whether the panel had passed 78% while it filled, so the Log shot sheet sometimes floated over sand (QA, Dec 16).
  // One answer per content height also means docking can never flip it back and forth. Past 66% it docks: a floating
  // sheet that tall leaves a strip of the scene under it, which read as a gap (his Dec 15 note).
  const dock = () => { const on = panel.classList.contains("tall"); if (on) panel.classList.remove("tall"); const tall = panel.offsetHeight / window.innerHeight > 0.66; if (tall) panel.classList.add("tall"); };
  if (typeof ResizeObserver === "function") { sheetSize = new ResizeObserver(dock); sheetSize.observe(panel); } else dock();
  s.onclick = (e) => { if (e.target === s || e.target.closest("[data-close]")) closeSheet(); };
  fitSheet();
  panel.addEventListener("scroll", () => panel.classList.toggle("scrolled", panel.scrollTop > 4), { passive: true }); // the top bar turns solid (app.css 76)
  panel.addEventListener("focusin", (e) => { if (e.target.matches("input, textarea, select")) setTimeout(() => { if (document.documentElement.classList.contains("kb-sheet")) e.target.scrollIntoView({ block: "nearest" }); }, 320); });
  setTimeout(() => { if (!s.hidden && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true }); }, 30);
  return panel;
}
// Item 7: Pro opens once, after the first logged meal and never right after setup. It waits until the meal's own
// result sheet has closed, so the win is seen first (closeSheet calls proWhenFree).
let proDue = null;
function firstMealWin(protein) {
  if (!state.prefs?.proAfterMeal || state.me?.access?.subscribed) return;
  proDue = Math.max(0, Math.round(protein || 0)); savePrefs({ proAfterMeal: false, firstWinShown: true }); // this sheet is the first-meal moment
  proWhenFree();
}
// It also waits out the meal's "Logged · Undo" toast, so Pro never covers the Undo. If that Undo is tapped,
// the first meal is gone, so the Pro moment waits for the next first meal.
let proWait = null;
function proWhenFree() {
  if (proDue == null || proWait || !$("#sheet").hidden) return;
  const from = Date.now(); let freeTicks = 0;
  const step = () => {
    const t = $("#toast"), u = !t.hidden && t.querySelector(".undo");
    if (undoAt >= from) { proWait = null; proDue = null; savePrefs({ proAfterMeal: true }); return; }
    if (state.me?.access?.subscribed) { proWait = null; proDue = null; return; } // bought Pro meanwhile
    if (!t.hidden || !$("#sheet").hidden) { freeTicks = 0; proWait = setTimeout(step, 400); return; } // never over a sheet or a toast
    // Free for a full second first: a sheet just closed may be about to show its own toast (CI sweep, Dec 17).
    // Counted in 400 ms ticks, not Date.now(), so a fixed test clock (the screen tour) can't hold it forever.
    if (++freeTicks < 4) { proWait = setTimeout(step, 400); return; }
    proWait = null; const g = proDue; proDue = null;
    showPaywall(false, 1, "", { firstMeal: g });
  };
  proWait = setTimeout(step, 700);
}
/** Another view in the sheet that is already open. With `back`, every way out (the button, the dimmed page, a swipe or
 *  Android's Back) goes one step back instead of closing; closeSheet(true) still closes. */
function sheetView(panel, html, closeLabel, back) {
  if (panel.contains(document.activeElement)) document.activeElement.blur();
  panel.innerHTML = `<div class="grab"></div>${html}<button data-close>${esc(closeLabel)}</button>`;
  panel.onBack = back || null;
  const h = panel.querySelector("h1"); if (h) h.id = "sheet-title";
  panel.scrollTop = 0; panel.classList.remove("scrolled");
  panel.focus({ preventScroll: true });
  return panel;
}
function closeSheet(force) {
  const s = $("#sheet");
  if (s.hidden) return;
  if (!force && s.querySelector(".panel")?.onBack) return s.querySelector(".panel").onBack();
  // Unsaved edits on dismiss ask first (spec 16 §5).
  const panel = s.querySelector(".panel");
  if (!force && panel?.dataset.dirty === "1" && !panel.querySelector(".discard")) {
    const d = document.createElement("div"); d.className = "discard card"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-label", "Unsaved changes");
    d.innerHTML = `<p><b>Discard your changes?</b></p><div class="actions"><button class="big" data-keep>Keep editing</button><button class="ghost danger" data-discard>Discard changes</button></div>`;
    panel.prepend(d); d.querySelector("[data-keep]").focus();
    d.querySelector("[data-keep]").onclick = (e) => { e.stopPropagation(); d.remove(); };
    d.querySelector("[data-discard]").onclick = (e) => { e.stopPropagation(); closeSheet(true); };
    return;
  }
  awake(false); panel?.onGone?.();
  for (const el of [screen, $("#tabs")]) el.inert = false;
  if (sheetReturn?.isConnected) sheetReturn.focus({ preventScroll: true });
  sheetReturn = null;
  lastSheetClose = Date.now();
  const hide = () => { s.hidden = true; s.innerHTML = ""; s.classList.remove("closing", "leaving"); fitSheet(); proWhenFree(); };
  // Spec 17 §2: the panel leaves in 260 ms on the sheet curve; the toast waits for it (sheetGoneAt).
  const ms = reduceMotion() ? 180 : 260;
  s.classList.add("closing", "leaving"); sheetGoneAt = Date.now() + ms;
  clearTimeout(sheetTimer); sheetTimer = setTimeout(hide, ms);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });
// The page behind an open sheet stays still: a drag on the dimmed part, or on a sheet with nothing to scroll, moved it.
$("#sheet").addEventListener("touchmove", (e) => {
  if (e.touches.length > 1 || !e.cancelable) return;
  for (let el = e.target; el && el !== e.currentTarget; el = el.parentElement) {
    if (el.matches("input, textarea, select")) return;
    const s = getComputedStyle(el);
    if ((/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight) || (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth) || s.touchAction === "none") return;
  }
  e.preventDefault();
}, { passive: false });
// Android's back button or back swipe: close what is on top, then return to Today, then leave the app. Without this
// Capacitor treats it as a web "back", which has nowhere to go in a one-page app and shuts the app from any screen.
function androidBack() {
  if (!$("#sheet").hidden) return closeSheet();
  if ($("#daypop")) return $("#daypop").close();
  if (state.me && !$("#tabs").hidden && state.tab !== "today") return document.querySelector('#tabs [data-tab="today"]').click();
  // Sign-in, sign-up and setup steps have their own Back link: the phone's Back does the same (Android pass Dec 20, 3).
  const back = $("#tabs").hidden && screen.querySelector("#back");
  if (back) return back.click();
  plugin("App")?.minimizeApp?.()?.catch?.(() => {});
}
if (ANDROID) plugin("App")?.addListener?.("backButton", androidBack);

// ---------- sign in ----------
// The app mark: the seven sun rays from the app icon (#i-mark, inlined in index.html).
const MARK = `<svg class="mark" role="img" aria-label="${BRAND}"><use href="#i-mark"/></svg>`;
function welcome() {
  track("welcome_view");
  $("#tabs").hidden = true;
  screen.innerHTML = `<section class="hero">
    <div class="brand-lockup">${MARK.replace(`role="img" aria-label="${BRAND}"`, 'aria-hidden="true"')}<svg class="wordmark" role="img" aria-label="${BRAND}"><use href="#i-wordmark"/></svg></div>
    <h1>${BRAND} makes protein simple.</h1>
    <p class="muted">A calm AI meal coach for people taking <span class="nb">GLP-1</span> medicines. Protein, strength and your dose week, in one place.</p>
    <ul class="features">
      <li>${ic("search")}<span><b>Free</b>Food search, barcodes, and tracking for protein, shots or pills, weight and strength. No card needed.</span></li>
      <li>${ic("camera")}<span><b>With Pro</b>Photograph a meal for a protein estimate, and ask your AI coach <span class="nb">what to eat</span></span></li>
    </ul>
    <div class="cta">
      <button class="big" id="go-signup">Get started</button>
      <p class="center"><button class="link" id="go-login">I already have an account</button></p>
      <p class="legal center">Not medical advice. Follow your doctor's plan.</p>
    </div></section>`;
  $("#go-signup").onclick = () => authForm("signup");
  $("#go-login").onclick = () => authForm("login");
}

// Name and email typed on sign-in or sign-up survive Back to Welcome (never the password).
// Someone who shares no address with us has a placeholder that ends in .invalid: name the company instead of showing it.
const signedInAs = (email) => (/\.invalid$/.test(email || "") ? `Signed in with ${/@google\./.test(email) ? "Google" : "Apple"}` : email);
const authDraft = { name: "", email: "" };
function authForm(mode) {
  const signup = mode === "signup";
  if (signup) track("signup_view");
  screen.innerHTML = `<button class="link back" id="back">${ic("chevron-left", "sm")}Back</button>
    <h1>${signup ? "Create your account" : "Welcome back"}</h1>
    ${signup ? `<p class="muted">Your log is saved to your account, so it moves with you to a new phone.</p>` : ""}
    ${P.Apple ? `<button type="button" class="big apple" id="apple">${ic("apple")}Continue with Apple</button>` : ""}
    ${P.Google ? `<button type="button" class="big google" id="google"><svg class="g" aria-hidden="true"><use href="#i-google"/></svg>Continue with Google</button>` : ""}
    ${P.Apple || P.Google ? `<p class="or center small muted"><span>or with email</span></p>` : ""}
    <form id="f" novalidate>
      ${signup ? `<label for="name">First name</label><input id="name" name="name" autocomplete="given-name" value="${esc(authDraft.name)}">` : ""}
      <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" value="${esc(authDraft.email)}" required>
      <label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="8" required aria-describedby="pwhelp">
      ${signup ? `<p class="small muted" id="pwhelp">At least 8 characters.</p>` : ""}
      <p class="err" id="err" role="alert"></p>
      <button class="big" id="submit">${signup ? "Create account" : "Log in"}</button>
      ${!signup ? `<p class="center"><button type="button" class="link" id="forgot">Forgot password?</button></p>` : ""}
      ${signup ? `<p class="legal">By continuing you agree to the <a href="${CFG.site}/terms" target="_blank">Terms</a> and <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a>.</p>` : ""}
    </form>`;
  $("#back").onclick = () => { if ($("#name")) authDraft.name = $("#name").value; authDraft.email = $("#email").value; welcome(); };
  if ($("#apple")) $("#apple").onclick = guard(appleSignIn);
  if ($("#google")) $("#google").onclick = guard(googleSignIn);
  $("#forgot")?.addEventListener("click", () => resetPassword($("#email").value.trim()));
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#submit"), label = btn.textContent, em = $("#email"), pw = $("#password");
    $("#err").textContent = "";
    if (!/^\S+@\S+\.\S+$/.test(em.value.trim())) return fieldErr(em, "Enter a valid email.");
    if (signup && pw.value.length < 8) return fieldErr(pw, "Use at least 8 characters.");
    btn.disabled = true; btn.textContent = signup ? "Creating account…" : "Logging in…"; $("#err").textContent = "";
    try {
      const body = Object.fromEntries(new FormData(e.target).entries());
      const r = await api(`/auth/${mode}`, { body: { ...body, plan: PLAN } });
      state.token = r.token; await store.set("token", r.token);
      track(signup ? "signup_done" : "login_done");
      await loadMe(); await sync().catch(() => {});
      if (signup) setup(); else { state.tab = "today"; render(); remindersBack(); askSharing(); }
    } catch (err) { $("#err").textContent = err.message; btn.disabled = false; btn.textContent = label; }
  };
}

// Password reset (audit #6, Platform PR 122): email a 6-digit code (always "sent", so no one learns which emails have
// accounts), then the code and a new password sign you straight in. Every other session is signed out by the server.
function resetPassword(email = "") {
  const panel = openSheet(`<h1>Reset your password</h1><p class="lede">Enter your account email and we'll send you a <span class="nb">6-digit</span> code.</p>
    <form id="rf" novalidate><label for="r-email">Email</label><input id="r-email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" value="${esc(email)}" required>
    <p class="err" id="r-err" role="alert"></p><button class="big" id="r-send">Send code</button></form>`, "Close", { bar: true });
  const q = (x) => panel.querySelector(x);
  q("#rf").onsubmit = guard(async (e) => {
    e.preventDefault();
    const em = q("#r-email").value.trim();
    if (!/.+@.+\..+/.test(em)) { q("#r-err").textContent = "Enter a valid email."; return; }
    q("#r-send").disabled = true; q("#r-err").textContent = "";
    try { await api("/auth/reset-request", { body: { email: em } }); track("reset_request"); resetCode(em); }
    catch (err) { q("#r-err").textContent = err.status === 429 ? "Too many tries. Please wait a bit and try again." : err.message; q("#r-send").disabled = false; }
  });
}
function resetCode(email) {
  const panel = openSheet(`<h1>Check your email</h1><p class="lede">If ${esc(email)} has a ${BRAND} account, we sent a <span class="nb">6-digit</span> code. It works for 30 minutes.</p>
    <form id="rc" novalidate><label for="r-code">Code</label><input id="r-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" required>
    <label for="r-pass">New password</label><input id="r-pass" type="password" autocomplete="new-password" minlength="8" required aria-describedby="r-help"><p class="small muted" id="r-help">At least 8 characters.</p>
    <p class="err" id="r-err" role="alert"></p><button class="big" id="r-go">Set password and log in</button>
    <p class="center"><button type="button" class="link" id="r-again">Send a new code</button></p></form>`, "Close", { bar: true });
  const q = (x) => panel.querySelector(x);
  q("#r-again").onclick = () => resetPassword(email);
  q("#rc").onsubmit = guard(async (e) => {
    e.preventDefault();
    const code = q("#r-code").value.replace(/\D/g, ""), password = q("#r-pass").value;
    if (code.length !== 6) { q("#r-err").textContent = "Enter the 6-digit code from the email."; return; }
    if (password.length < 8) { q("#r-err").textContent = "Password needs at least 8 characters."; return; }
    q("#r-go").disabled = true; q("#r-err").textContent = "";
    try {
      const r = await api("/auth/reset", { body: { email, code, password } });
      state.token = r.token; await store.set("token", r.token);
      track("reset_done"); closeSheet(true);
      await loadMe(); await sync().catch(() => {});
      state.tab = "today"; render(); toast("Password changed. You're logged in.", "check"); remindersBack(); askSharing();
    } catch (err) { q("#r-err").textContent = err.code === "reset_invalid" ? "That code didn't work. It may have expired. Send a new code and try again." : err.message; q("#r-go").disabled = false; }
  });
}

// Sign in with Apple (audit #6: a way back in without a password). The server checks Apple's token and a one-time
// nonce: Apple gets its SHA-256, the server gets the raw value. It links an account with the same Apple-verified email.
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function oneTimeNonce() {
  const raw = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { raw, hashed: hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))) };
}
async function signInWith(company, body) {
  try {
    const r = await api(`/auth/${company}`, { body: { ...body, plan: PLAN } });
    state.token = r.token; await store.set("token", r.token);
    track(r.created ? "signup_done" : "login_done", { via: company });
    await loadMe(); await sync().catch(() => {});
    if (r.created) setup(); else { state.tab = "today"; render(); remindersBack(); askSharing(); }
  } catch (err) { if ($("#err")) $("#err").textContent = err.message; }
}
// Sign in with Google (row 40): only name, email and profile are asked for. Google keeps no session in the app afterwards,
// so the next person on this phone picks their own account.
let googleReady = null;
const notFinished = (company) => Object.assign(new Error(`Sign in with ${company} didn't finish. Please try again.`), { plain: true });
/** Opens the company's own sign-in sheet. Returns what our server checks, or null when the person closed it. */
async function googleProof() {
  const { raw, hashed } = await oneTimeNonce();
  let res;
  try {
    await (googleReady ??= P.Google.initialize({ google: ANDROID ? { webClientId: CFG.googleWeb } : { iOSClientId: CFG.googleIos } }).catch((e) => { googleReady = null; throw e; }));
    res = (await P.Google.login({ provider: "google", options: { nonce: hashed } })).result;
    if (!res?.idToken) throw new Error("no token");
  } catch (e) { if (/cancel/i.test(`${e?.code || ""} ${e?.message || ""}`)) return null; throw notFinished("Google"); }
  P.Google.logout({ provider: "google" })?.catch?.(() => {});
  return { identityToken: res.idToken, nonce: raw, name: (res.profile?.givenName || "").slice(0, 60) };
}
async function appleProof() {
  const { raw, hashed } = await oneTimeNonce();
  let res;
  try { res = (await P.Apple.authorize({ clientId: "com.erlenco.sately", redirectURI: `${new URL(CFG.api).origin}/`, scopes: "email name", nonce: hashed })).response; }
  catch (e) { if (/cancel|1001/i.test(`${e?.code || ""} ${e?.message || ""}`)) return null; throw notFinished("Apple"); }
  return { identityToken: res.identityToken, nonce: raw, name: res.givenName || "" };
}
async function companySignIn(company, proof) {
  $("#err").textContent = "";
  let p;
  try { p = await proof(); } catch (e) { if ($("#err")) $("#err").textContent = e.plain ? e.message : notFinished(company === "apple" ? "Apple" : "Google").message; return; }
  if (p) await signInWith(company, { identityToken: p.identityToken, nonce: p.nonce, ...(p.name ? { name: p.name } : {}) });
}
const googleSignIn = () => companySignIn("google", googleProof);
const appleSignIn = () => companySignIn("apple", appleProof);

// ---------- asks before counting (the owner's pick, Dec 24): the same words in setup's last step and in the pop-up for people who already use the app ----------
const askWords = () => `<p class="muted ask-why">It helps us find problems and fix them.</p>
    <div class="card ask-card">
      <div class="ask-row">${ic("check", "sm")}<span><b>What we collect</b><i>Steps like opening the app, logging a meal or starting Pro. We keep them and send them to PostHog.</i><i>They carry your account number, not your name or email, and show you use an app for people on <span class="nb">GLP-1</span> medicines.</i><i>App errors, with your phone model and system version, go to Sentry.</i></span></div>
      <div class="ask-row">${ic("x", "sm")}<span><b>What we leave out</b><i>What you eat, weigh or take, and anything you write.</i></span></div>
    </div>`;
const askEnd = () => `<div class="ask-two"><button type="button" class="big ask-btn" data-count="no">No thanks</button><button type="button" class="big ask-btn" data-count="yes">Yes, share</button></div>
    <p class="small muted center ask-foot">${BRAND} works the same either way. Change it any time in You, AI and privacy. <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a></p>`;
/** People who had the app before the question get it once, on Today, never on top of something else. Closing it is a no. */
let askTimer = null;
function askSharing() {
  clearTimeout(askTimer);
  const uid = state.uid, need = () => !DEMO && uid && uid === state.uid && state.token && state.me?.medication && !askedSharing();
  if (!need()) return;
  let calm = 0;
  const look = () => {
    if (!need()) return;
    const free = state.tab === "today" && !$("#tabs").hidden && $("#sheet").hidden && !$("#daypop") && $("#toast").hidden && !settingsRun && proDue == null && document.visibilityState === "visible";
    calm = free ? calm + 1 : 0;
    if (calm < 3) { askTimer = setTimeout(look, 500); return; }
    const panel = openSheet(`<h1>Share how you use the app?</h1>${askWords()}${askEnd()}`, "Close", { bar: true });
    const answer = (yes) => { if (uid === state.uid && !askedSharing()) setSharing(yes); };
    panel.onGone = () => answer(false);
    panel.querySelectorAll("[data-count]").forEach((b) => (b.onclick = () => { select(); answer(b.dataset.count === "yes"); closeSheet(true); }));
  };
  askTimer = setTimeout(look, 500);
}
// ---------- setup: five short steps, then Today ----------
const STATUS = [["on", "Taking it"], ["tapering", "Tapering"], ["stopped", "Stopped"]];
const seg = (name, opts, value) => `<div class="seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === value ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>`;
const medSelect = (value) => `<select id="medication" name="medication"><option value="">Choose one</option>${MEDICATIONS.map((m) => `<option ${value === m ? "selected" : ""}>${m}</option>`).join("")}</select>`;

function setup(step = 1, draft = {}) {
  track("setup_step", { step });
  $("#tabs").hidden = true;
  const me = state.me;
  const d = { medication: me.medication || "", medStatus: state.prefs.medStatus, weight: "", goalWeight: state.prefs.goalWeight || "", proteinGoal: me.proteinGoal, ...draft };
  const dots = `<div class="steps" role="progressbar" aria-label="Setup" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${step}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  const back = step > 1 ? `<button class="link back" id="back">${ic("chevron-left", "sm")}Back</button>` : "";
  let html = "";
  if (step === 1) html = `<h1>Which medicine are you on?</h1>
    <p class="muted">${BRAND} adjusts to it: a weekly shot or a daily pill, and <span class="nb">when to eat.</span></p>
    <form id="s"><label for="medication">Medicine</label>${medSelect(d.medication)}
    <label>Where are you with it?</label>${seg("medStatus", STATUS, d.medStatus)}
    <p class="err" id="err" role="alert"></p><button class="big">Continue</button></form>`;
  if (step === 2) html = `<h1>Where are you now?</h1>
    <p class="muted">Your goal weight sets your protein target.</p>
    <div class="seg wunit" role="radiogroup" aria-label="Weight in">${["lb", "kg"].map((u) => `<button type="button" role="radio" data-wu="${u}" aria-checked="${WU() === u}">${u}</button>`).join("")}</div>
    <form id="s"><div class="row"><div><label for="weight">Current weight (${WU()})</label><input id="weight" name="weight" type="number" inputmode="decimal" step="any" value="${esc(d.weight ? W(d.weight) : "")}" placeholder="${WU() === "kg" ? "96" : "212"}"></div>
    <div><label for="goalWeight">Goal weight (${WU()})</label><input id="goalWeight" name="goalWeight" type="number" inputmode="decimal" step="any" value="${esc(d.goalWeight ? W(d.goalWeight) : "")}" placeholder="${WU() === "kg" ? "77" : "170"}"></div></div>
    <p class="err" id="err" role="alert"></p><button class="big">Continue</button><p class="center"><button class="link" type="button" id="skip">Skip for now</button></p></form>`;
  if (step === 3) {
    const sug = proteinFor(d.goalWeight) || d.proteinGoal || 100;
    html = `<h1>Your protein goal</h1>
    <div class="card result"><div class="num">${sug}<small>g a day</small></div>
    <p class="small muted">${d.goalWeight ? `1.4 g per kg of your ${esc(W(d.goalWeight))} ${WU()} goal, about ${proteinPerMeal(sug)} g a meal.` : "A practical starting point."}</p>
    <p class="small muted">On GLP-1 medicines up to a quarter of weight lost can be muscle. Protein and strength work help keep it.${sourceLink(GLP1_SOURCE)}</p>
    <button class="link small" type="button" id="how">How this is calculated</button></div>
    <form id="s"><label for="proteinGoal">Daily protein (grams)</label><input id="proteinGoal" name="proteinGoal" type="number" inputmode="numeric" min="20" max="300" value="${d.pgSet && d.proteinGoal ? d.proteinGoal : sug}" aria-describedby="phelp">
    <p class="small muted" id="phelp">Your doctor or dietitian may suggest a different number. Use theirs.</p>
    <p class="err" id="err" role="alert"></p><button class="big">Use this goal</button></form>`;
  }
  if (step === 4) html = `<h1>Reminders, only when useful</h1>
    <div class="card">
      ${toggleRow("dose", pill() || isPill(d.medication) ? "Daily pill" : "Shot day", true, pill() || isPill(d.medication) ? "8 AM" : "9 AM")}
      ${toggleRow("protein", "Protein check", true, "4 PM")}
      ${toggleRow("weigh", "Weigh-in", true, "Mondays, 8 AM")}
    </div>
    <button class="big" id="allow">Turn on reminders</button>
    <p class="center"><button class="link" id="skip">Not now</button></p>`;
  if (step === 5) html = `<h1>Share how you use the app?</h1>${askWords()}${askEnd()}`;
  screen.innerHTML = `${dots}${back}${html}`;
  screen.querySelectorAll("[data-count]").forEach((b) => (b.onclick = () => { select(); setSharing(b.dataset.count === "yes"); finishSetup(); }));
  // Back keeps what was typed on this step (Codex review of the Android candidate, PR 145): weights in pounds, an edited goal.
  $("#back")?.addEventListener("click", () => {
    const f2 = $("#s"), v = f2 ? Object.fromEntries(new FormData(f2).entries()) : {}, kept = {};
    if (step === 2) {
      const w = wIn(v.weight), g = wIn(v.goalWeight);
      if (v.weight && w > 0) kept.weight = w;
      if (v.goalWeight && g > 0) { kept.goalWeight = g; if (String(g) !== String(d.goalWeight)) kept.pgSet = false; }
    }
    if (step === 3 && +v.proteinGoal > 0) { kept.proteinGoal = Math.round(+v.proteinGoal); kept.pgSet = true; }
    setup(step - 1, { ...d, ...kept });
  });
  screen.querySelectorAll(".seg input").forEach((r) => r.addEventListener("change", () => select()));
  const f = $("#s");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f).entries());
    $("#err").textContent = "";
    if (step === 1) { if (!v.medication) return ($("#err").textContent = "Choose your medicine, or Other."); select(); return setup(2, { ...d, ...v }); }
    if (step === 2) {
      const w = wIn(v.weight), g = wIn(v.goalWeight);
      if ((v.weight && !(w >= 70 && w <= 700)) || (v.goalWeight && !(g >= 70 && g <= 700))) return ($("#err").textContent = wBad());
      const goalSame = String(v.goalWeight ? g : "") === String(d.goalWeight || "");
      select(); return setup(3, { ...d, weight: v.weight ? w : "", goalWeight: v.goalWeight ? g : "", ...(goalSame ? {} : { pgSet: false }) }); // kept in pounds
    }
    if (step === 3) {
      const pg = Math.round(+v.proteinGoal);
      if (!(pg >= 20 && pg <= 300)) return ($("#err").textContent = "Pick a number from 20 to 300.");
      const btn = f.querySelector("button.big"); btn.disabled = true;
      try {
        await api("/me", { method: "PUT", body: { name: me.name, medication: d.medication, proteinGoal: pg, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, goalWeight: d.goalWeight ? +d.goalWeight : null, medStatus: d.medStatus } });
        await savePrefs({ goalWeight: d.goalWeight ? +d.goalWeight : null, medStatus: d.medStatus });
        if (d.weight) await send("/logs", { day: localDay(), kind: "weight", amount: +d.weight });
        await loadMe();
        select(); setup(4, d);
      } catch (err) { $("#err").textContent = err.message; btn.disabled = false; }
    }
  };
  $("#skip")?.addEventListener("click", async () => {
    if (step === 2) return setup(3, d);
    // "Not now" means none, also on a phone that already lets the app send them (a second account, a reinstall).
    await savePrefs({ reminders: Object.fromEntries(Object.keys(state.prefs.reminders).map((k) => [k, false])) });
    askedSharing() ? finishSetup() : setup(5, d);
  });
  document.querySelectorAll("[data-wu]").forEach((b) => (b.onclick = async () => { select(); await savePrefs({ measure: { ...(state.prefs.measure || {}), w: b.dataset.wu } }); setup(2, d); }));
  $("#how")?.addEventListener("click", () => howProtein(+$("#proteinGoal")?.value || undefined));
  // The big number follows what is typed (Android pass, Dec 21); the "1.4 g per kg" line only fits the suggestion.
  const pgIn = $("#proteinGoal"), num = screen.querySelector(".card.result .num"), why = num?.nextElementSibling;
  if (pgIn && num) {
    const sugText = why?.textContent || "";
    const show = () => { const n = Math.round(+pgIn.value);
      if (!(n >= 20 && n <= 300)) return;
      num.innerHTML = `${n}<small>g a day</small>`;
      if (why) why.textContent = n === sugIn ? sugText : `Your own number, about ${proteinPerMeal(n)} g a meal.`; };
    const sugIn = proteinFor(d.goalWeight) || d.proteinGoal || 100;
    pgIn.addEventListener("input", show); show();
  }
  $("#allow")?.addEventListener("click", async () => {
    const r = {}; document.querySelectorAll("[data-rem]").forEach((c) => (r[c.dataset.rem] = c.checked));
    await savePrefs({ reminders: r });
    if (await notifyAllowed(true)) await scheduleReminders();
    askedSharing() ? finishSetup() : setup(5, d);
  });
}
const toggleRow = (key, label, on, sub = "") => `<label class="toggle"><span>${label}${sub ? `<small>${sub}</small>` : ""}</span><input type="checkbox" data-rem="${key}" ${on ? "checked" : ""}><i></i></label>`;
// Where people heard about Sately (1.0.1, his OK Dec 14), to judge ad and creator channels. Next update item 9:
// it left setup and is asked once on Today after the first logged meal (one optional tap, with an X).
const SOURCES = [["tiktok", "TikTok"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["creator", "A creator"], ["appstore", ANDROID ? "Google Play" : "App Store"], ["friend", "A friend"], ["other", "Other"]];
// Next update items 7 and 9: setup ends on Today, with no plan sheet. Pro shows once after the first logged meal
// (proAfterMeal), then the source question and the widget come back as one card at a time on Today (afterWin).
function finishSetup() {
  track("setup_done");
  savePrefs({ afterWin: true, proAfterMeal: !state.me.access.subscribed });
  state.tab = "today"; render();
}
async function pickSource(v) {
  await savePrefs({ source: v || null, sourceAsked: true });
  if (v) { track("source_picked", { source: v }); rcSource(v); }
}

async function loadMe() {
  let me;
  try { me = await api("/me"); state.offline = false; }
  catch (e) {
    // No signal: keep going with the account as it was last seen on this phone.
    const cached = e.offline && state.uid ? await store.json(K("me"), null) : null;
    if (!cached) throw e;
    me = cached; state.offline = true;
  }
  if (me.id != null && String(me.id) !== state.uid) await useAccount(me.id);
  state.me = me; if (!state.offline && state.uid) await store.put(K("me"), me);
  await loadPrefs();
  // The first time on this phone the account's settings come before the first screen; after that they catch up behind it.
  if (!state.offline && !DEMO) { const known = await store.json(K("settings"), null); if (known) syncSettings(); else await Promise.race([syncSettings(), new Promise((ok) => setTimeout(ok, 4000))]); }
  await rcSetup();
  // A consent change that didn't reach the server last time goes first (Codex C2).
  // Only a "no" waits like this: a yes counts once the server has it (allowAi).
  if (!state.offline && state.prefs.consentPending === false) await syncConsent(false);
  // People who agreed on this phone before the server kept consent (server state unset): tell it once (audit #1).
  // A "no" on the server is never overwritten from here: the phone follows it instead (Codex C2).
  else if (!state.offline && aiAllowed() && me.aiConsent === null) syncConsent(true);
  else if (!state.offline && state.prefs.aiOk && me.aiConsent === false) await savePrefs({ aiOk: false });
}
// Recent shots: from the server when it sends them, else the ones remembered on this phone.
async function myShots() {
  const base = Array.isArray(state.me?.shots) ? state.me.shots : await store.json(K("shots"), []);
  // Codex C4: a shot logged offline counts for the schedule and reminders before it uploads.
  const queued = state.outbox.filter((i) => i.path === "/logs" && i.body.kind === "shot").map((i) => ({ day: i.body.day, label: i.body.label || "" }));
  if (!queued.length) return base;
  const seen = new Set(base.map((x) => `${x.day}|${x.label}`));
  return [...queued.filter((x) => !seen.has(`${x.day}|${x.label}`)), ...base].sort((a, b) => (a.day < b.day ? 1 : -1));
}
const pillLoggedToday = async () => (await myShots()).some((x) => x.day === localDay() && x.label === "pill");
async function forgetShot(day, label) {
  if (Array.isArray(state.me?.shots)) { const j = state.me.shots.findIndex((x) => x.day === day && x.label === label); if (j >= 0) state.me.shots.splice(j, 1); return; }
  const list = await myShots(), i = list.findIndex((x) => x.day === day && x.label === label);
  if (i >= 0 && state.uid) { list.splice(i, 1); await store.put(K("shots"), list); }
}
async function rememberShot(day, label) {
  const list = [{ day, label }, ...(await myShots())].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 20);
  if (state.uid) await store.put(K("shots"), list);
}

// Home Screen widget (spec 08): the app hands Today's numbers to the widget through the shared keychain.
// Only when something changed, so a re-render doesn't reload the widget for nothing. Never blocks Today.
let widgetLast = "";
function pushWidget(snap) {
  if (!Cap?.isNativePlatform?.() || ANDROID) return; // the Home Screen widget is iPhone-only for now
  const key = JSON.stringify({ ...snap, updatedAt: 0 });
  if (key === widgetLast) return;
  widgetLast = key;
  plugin("SatelyWidget")?.update({ snapshot: JSON.stringify(snap) }).catch(() => { widgetLast = ""; });
}
/** Log out: nothing about this person stays in memory for the next one on this phone. What is saved on the phone is
    filed under their account (K) and comes back only when they log in again. */
function forgetPerson() {
  state.note = undefined; state.noteAt = 0; state.coach = null; state.act = {}; state.revealId = null;
  state.day = shownToday = localDay(); state.goalDay = state.welcomeDay = state.enterDay = null; state.welcomeFrom = 0; state.greetIn = false; state.quiet = false;
  for (const kept of [pendingLogs, pendingMeals, goneLogs, pendingGone, goneMeals, noteGone]) kept.clear();
  lastProtein = lastPct = lastRingDay = null; shownProtein = NaN; lastGoal = 0; lastRepeat = { key: null, total: 0, at: 0 }; feelNext = null;
  clearTimeout(proWait); proWait = proDue = null; redeemWatch = 0;
  clearTimeout(settingsWait); settingsAt = 0;
  evq.length = 0;
  coachBusy = coachNote = false; authDraft.name = authDraft.email = "";
}
async function signOut(silent) {
  if (!silent) await api("/auth/logout", { body: {} }).catch(() => {});
  const charts = K("hist");
  state.token = null; state.me = null; state.hist = null; state.histLast = null; state.histAt = 0; state.histWhy = ""; state.data = null; state.gen++;
  forgetPerson();
  state.uid = null; state.outbox = []; state.prefs = { ...DEFAULT_PREFS }; state.chat = null; state.chatDraft = ""; state.tab = "today";
  await store.del("token"); await store.del("uid"); await store.del(charts); // the next person on this phone never sees these charts
  if ((await store.get(AGE_KEY)) !== "under18") await store.del(AGE_KEY); // the next person is asked for themselves
  try { await LN().cancel({ notifications: [...REM_IDS, 4, 5].map((id) => ({ id })) }); } catch {} // every reminder we ever set
  widgetLast = ""; if (Cap?.isNativePlatform?.() && !ANDROID) plugin("SatelyWidget")?.clear().catch(() => {});
  if (rcReady) P.Purchases.logOut().catch(() => {});
  welcome();
}

// ---------- Log meal tab-bar accessory (spec 10, update) ----------
// A round button in the tab bar row on every main tab. It sits beside the tabs, never over content, so it never hides on scroll; only the keyboard or a hidden tab bar removes it.
let kbUp = false;
function fabShow() {
  const f = $("#fab-log"), on = !kbUp && !!state.me && !$("#tabs").hidden;
  f.classList.toggle("in", on); f.tabIndex = on ? 0 : -1; f.setAttribute("aria-hidden", String(!on));
}
// The + button always opens the Log meal menu (photo, barcode, words, numbers). His 1.1.0 review: the camera must
// never open first, because many people want to scan or type instead.
$("#fab-log").addEventListener("contextmenu", (e) => e.preventDefault());
$("#fab-log").onclick = () => { if ($("#fab-log").classList.contains("in")) { tap(); snapMeal(); } };
// Coach message box: while the keyboard is up the tab bar steps aside and the composer sits 8 px above the keyboard.
// On the phone the native keyboard events give the real height (his 1.1.0 build: in the app the visible viewport
// is scrolled, not shrunk, so the old viewport maths saw no keyboard and the tab bar stayed above it). In a browser
// the visual viewport stands in. Nothing moves on focus alone, before a keyboard rises (his "it glitches out").
let nativeKb = 0, kbNative = false;
function fitCoachKb() {
  const root = document.documentElement, v = window.visualViewport;
  const covered = nativeKb || (v ? Math.max(0, Math.round(window.innerHeight - v.height)) : 0); // how much a keyboard covers
  const on = (covered > 80 || (ANDROID && kbNative)) && document.activeElement?.id === "cmsg";
  // Where the composer must sit, from the bottom of the layout: the native height, or what the visible area leaves.
  const lift = nativeKb || (v ? Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) : 0);
  root.classList.toggle("kb-coach", on);
  if (on) root.style.setProperty("--kb", lift + "px"); else root.style.removeProperty("--kb");
}
// Every other field: the app keeps its full height under the keyboard (resize "none", so Coach never jumps), so the
// keyboard height is published as html[data-kb] + --kb-h. Sheets and screens make room for it, and the field you
// are typing in scrolls into the space above (QA simulator run: the weigh-in Save sat under the keypad).
function fitKb() {
  const root = document.documentElement;
  if (nativeKb > 80) { root.dataset.kb = ""; root.style.setProperty("--kb-h", nativeKb + "px"); }
  else { delete root.dataset.kb; root.style.removeProperty("--kb-h"); return; }
  setTimeout(() => {
    const f = document.activeElement;
    if (!f || f.id === "cmsg" || !f.matches?.("input, textarea, select")) return;
    const room = window.innerHeight - nativeKb, r = f.getBoundingClientRect();
    if (r.bottom > room - 16 || r.top < 0) f.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 60);
}
window.visualViewport?.addEventListener("resize", fitCoachKb); window.visualViewport?.addEventListener("scroll", fitCoachKb);
if (P.Keyboard) {
  // The dark "< > Done" bar iOS puts over the keyboard for web fields: the black line he saw over the Coach box.
  P.Keyboard.setAccessoryBarVisible?.({ isVisible: false })?.catch?.(() => {});
  // Android shrinks the web view for the keyboard by itself, so the app must not add the keyboard's height on top
  // (Android pass Dec 20, 1: the Coach box and the sheets' buttons were pushed up twice, off the screen).
  P.Keyboard.addListener?.("keyboardWillShow", (info) => { nativeKb = ANDROID ? 0 : Math.round(info?.keyboardHeight || 0); kbNative = true; kbUp = isField(document.activeElement); fabShow(); fitKb(); fitCoachKb(); });
  P.Keyboard.addListener?.("keyboardWillHide", () => { nativeKb = 0; kbNative = false; kbUp = false; fabShow(); fitKb(); fitCoachKb(); }); // Android's back button hides the keyboard and keeps the focus
}
document.addEventListener("focusin", (e) => { if (e.target.matches?.("input, textarea, select")) { kbUp = true; fabShow(); } });
document.addEventListener("focusout", () => { kbUp = false; setTimeout(() => { fabShow(); fitCoachKb(); }, 50); });
// Putting the keyboard away (his simulator note, Dec 19: "once I pull the keyboard up, I'm not able to put it down.
// No way whatsoever. The only way is closing the app"). The app hides iOS's "Done" bar and Coach's Return key sends,
// so nothing was left to dismiss it. Now, on every screen: a tap outside the field, or a drag or scroll that starts
// outside it, puts the keyboard away. Taps on buttons, links and other fields do their own job and leave it up.
const isField = (el) => !!el?.matches?.("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select");
function kbDown() {
  const f = document.activeElement;
  if (isField(f)) f.blur();
  try { P.Keyboard?.hide?.()?.catch?.(() => {}); } catch {}
}
// Inside the field being typed in, a drag moves the caret; on any other field it is a scroll like anywhere else
// (iPhone pass, Dec 22: "Time you ate it" kept the keyboard up). A slider keeps its own drag.
let kbDrag = null;
document.addEventListener("touchstart", (e) => {
  const t = e.touches?.[0];
  kbDrag = t && isField(document.activeElement) && !document.activeElement.contains(e.target) && !e.target.closest?.("input[type=range]") ? { x: t.clientX, y: t.clientY } : null;
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  const t = e.touches?.[0];
  if (!kbDrag || !t) return;
  const far = Math.hypot(t.clientX - kbDrag.x, t.clientY - kbDrag.y);
  if (far > 24) { kbDrag = null; kbDown(); } else if (far >= 8) kbDrag.moved = true;
}, { passive: true });
// Once a drag scrolls the page, iOS often stops sending touchmove (at about 20 pt, iPhone check Dec 24), so 24 pt never
// came and the keyboard stayed. A scroll that follows a moving finger counts too. Capture: sheets and the chat scroll
// inside themselves. The app's own scrolling has no moving finger, so it never closes the keyboard while you type.
document.addEventListener("scroll", () => { if (kbDrag?.moved) { kbDrag = null; kbDown(); } }, { capture: true, passive: true });
// A quick flick can start its scroll just after the finger lifts; a finger that never moved is done at once.
const kbLift = () => { const d = kbDrag; if (d?.moved) setTimeout(() => { if (kbDrag === d) kbDrag = null; }, 250); else kbDrag = null; };
for (const end of ["touchend", "touchcancel"]) document.addEventListener(end, kbLift, { passive: true });
// A desktop browser blurs the field on mouse-down by itself; the phone does not. Remember what was focused when the
// press began, so both end the same way (field blurred, native keyboard told to hide).
let kbHad = false;
document.addEventListener("pointerdown", () => { kbHad = isField(document.activeElement); }, true);
document.addEventListener("click", (e) => {
  kbDrag = null; // it was a tap after all (Send with a shaky finger scrolls the chat by itself)
  const had = kbHad || isField(document.activeElement); kbHad = false;
  if (!had) return;
  if (e.target.closest?.("input, textarea, select, label, button, a, summary, [role=button], [role=radio], [role=tab], .composer")) return;
  kbDown();
});
// Largest accessibility text sizes: tiles stack and tabs go icon-only (spec 10 §6).
const bigType = () => document.documentElement.toggleAttribute("data-big-type", parseFloat(getComputedStyle(document.documentElement).fontSize) >= 23);
bigType(); addEventListener("resize", bigType);

// iPhone pass Dec 16 (finding 5): the status-bar strip frosts over once the page scrolls (app.css body::before).
let scrolledOn = false;
addEventListener("scroll", () => { const on = window.scrollY > 6; if (on !== scrolledOn) { scrolledOn = on; document.documentElement.classList.toggle("scrolled", on); } }, { passive: true });

// ---------- tabs ----------
/** Crash reports (Platform, Dec 17), only in the iPhone app and only while "Share usage stats" is on. Errors only:
 *  no replay, no tracing, no user, no breadcrumbs, no request bodies, no query strings, no app state. */
let sentryOn = false;
const noQuery = (u) => String(u || "").split(/[?#]/)[0].replace(/\/\d+(?=\/|$)/g, "/:id");
/** An error's own words can repeat what a person typed (a food in a failed answer), so they are never sent: only the kind
 *  of error and its place in our code. */
function crashReports(on) {
  const S = window.Sentry;
  if (!S || DEMO || !Cap?.isNativePlatform?.() || !CFG.sentryDsn) return;
  if (on && !sentryOn) {
    sentryOn = true;
    S.init({
      dsn: CFG.sentryDsn, release: `sately@${CFG.version || "dev"}+${CFG.build || "0"}`, environment: "app",
      sendDefaultPii: false, tracesSampleRate: 0, maxBreadcrumbs: 30,
      integrations: (all) => all.filter((i) => !["Breadcrumbs", "BrowserSession"].includes(i.name)),
      beforeSend: (e) => {
        delete e.request; delete e.user; delete e.extra;
        if (e.contexts) e.contexts = { os: e.contexts.os, device: e.contexts.device, app: e.contexts.app };
        for (const ex of e.exception?.values || []) {
          for (const f of ex.stacktrace?.frames || []) f.filename = noQuery(f.filename);
          ex.value = "";
        }
        delete e.message; delete e.logentry;
        return e;
      },
    });
  } else if (!on && sentryOn) { sentryOn = false; S.close(); }
}
/** Night everywhere, not just on Today (his note, Dec 16 8 PM: Today showed the moon while the Coach and
 *  Progress tabs still showed the sun). Same phase as the Today sky, from the real sunset when known. */
function markNight() { const n = skyBand({ sun: todaySun() }).tod === "night"; document.documentElement.toggleAttribute("data-night", n); }
function render() {
  $("#daypop")?.close();
  $("#tabs").hidden = false;
  markNight();
  if (state.prefs) crashReports(statsOn());
  if (state.uid && state.prefs && !state.prefs.firstOpen) savePrefs({ firstOpen: Date.now() });
  fabShow();
  document.querySelectorAll("#tabs button").forEach((b) => { const on = b.dataset.tab === state.tab; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  state.gen++; // every render drops late answers of the screen it replaces (a slow /day must not paint over Coach)
  // A tab tap never leaves the last tab on screen while the server answers (his 1.1.0 review: up to 3 s, Coach
  // chat still showing on Today). Today paints at once from what the phone has, then refreshes behind it.
  if (state.tab === "today" && state.data?.day === state.day) { today({ local: true }).then(() => { if (state.tab === "today") today(); }); return; }
  ({ today, coach, progress, settings })[state.tab]();
}
// iPhone pass Dec 16: every tab opens at its top (Progress opened at the bottom after a long Coach chat, because all
// tabs share one page scroll), Coach then scrolls itself to its newest message. Today always opens on today, even
// after looking back at yesterday; tapping the tab you're already on scrolls it back to the top, as iOS does.
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => {
  const t = b.dataset.tab, same = state.tab === t, back = t === "today" && state.day !== localDay();
  if (same && !back) { window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }); return; }
  if (back) state.day = localDay();
  state.tab = t; state.quiet = false; clearTimeout(toastWait); window.scrollTo(0, 0); render();
}));

// ---------- Coach (Sately 6.6, spec 16 §2) ----------
// The conversation lives on this phone, per account (never shared between accounts on one phone). The server gets
// only the last turns as context and reads everything else (goals, today's meals, preferences) from this account.
const nbsp = (t) => esc(t).replace(/(\d+(?:\.\d+)?) (g|oz|lb|cal|min)\b/g, '<span class="nb">$1 $2</span>');
const chatTime = (at) => { const d = new Date(at); const day = localDay(d) === localDay() ? "Today" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); return `${day} ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`; };
async function loadChat() {
  if (!state.chat) state.chat = (await store.json(K("chat"), [])) || [];
  if (unread.has(K("chat"))) await saveChat();
  return state.chat;
}
/** {fresh}: the person cleared the chat, so what the phone could not read goes too. */
async function saveChat(fresh) { if (fresh) unread.delete(K("chat")); else await catchUp("chat"); state.chat = state.chat.slice(-60); if (state.uid) await store.put(K("chat"), state.chat); }
let coachBusy = false, coachFocus = false, coachMealAsk = false, undoTimer = 0, coachSize = null;
function openCoach(opts = {}) {
  coachFocus = !!opts.focus; coachMealAsk = !!opts.meal;
  state.tab = "coach"; render();
}
const SUGGEST = [["utensils", "Ideas for 30 g protein"], ["message", "Log a meal by telling me"], ["heart", "Gentle food ideas"], ["chart", "How was my week?"]];
/** Where health advice comes from (Apple 1.4.1): the server attaches these from its checked list; the AI never writes a link. */
const cleanSources = (list) => (Array.isArray(list) ? list : []).filter((x) => x && x.title && /^https:\/\//i.test(String(x.url || ""))).slice(0, 3)
  .map((x) => ({ id: String(x.id || ""), title: String(x.title), publisher: String(x.publisher || ""), url: String(x.url) }));
/** The advisory behind the app's own fixed lines about protein, muscle, portions and strength (the server sends sources for the rest). */
const GLP1_SOURCE = [{ title: "Nutritional priorities to support GLP-1 therapy for obesity", publisher: "ACLM, ASN, OMA and The Obesity Society, 2025", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/" }];
/** The study behind "about two-thirds of what they lost" on the plan for reaching the goal. */
const STOP_SOURCE = { title: "Weight regain and cardiometabolic effects after withdrawal of semaglutide: The STEP 1 trial extension", publisher: "Wilding et al., Diabetes, Obesity and Metabolism, 2022", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9542252/" };
/** One short "Source" link for a single line of advice on Today; the full list is in the meal's own sheet. */
const sourceLink = (list) => cleanSources(list).slice(0, 1).map((x) => ` <a class="src" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="Source: ${esc(x.title)}">Source</a>`).join("");
const sourcesHtml = (list) => { const l = cleanSources(list); return l.length ? `<div class="sources"><b>${l.length === 1 ? "Source" : "Sources"}</b><ul>${l.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener"><u>${esc(x.title)}</u>${x.publisher ? `<span>${esc(x.publisher)}</span>` : ""}</a></li>`).join("")}</ul></div>` : ""; };
function bubble(m, i) {
  if (m.role === "user") return `<div class="bubble me">${esc(m.text)}</div>`;
  if (m.role === "note") {
    const unsent = (x) => x.role === "note" && (x.kind === "error" || x.kind === "offline"); // Try again only on the newest unsent message
    const retry = unsent(m) && state.chat.some((x, j) => j > i && unsent(x)) ? "" : unsent(m) ? `<br><button class="retry" data-retry="${i}">Try again</button>` : m.kind === "pro" && isPro() ? `<br><button class="retry" data-retry="${i}">Try again</button>` : (m.kind === "limit" || m.kind === "pro") && !state.me?.access?.subscribed ? `<br><button class="retry" data-pro>See Pro</button>` : "";
    return `<div class="bubble ai note"><b>${esc(m.title)}</b>${esc(m.text)}${retry}</div>`;
  }
  const meal = m.meal;
  // iPhone pass Dec 16: a 5-second Undo vanished while he read the reply, so the tap removed nothing. Undo now
  // stays on the newest coach reply until the next message is sent (or for 10 minutes), then only Edit stays.
  const newest = (state.chat || []).reduce((last, x, j) => (x.role === "coach" ? j : last), -1) === i;
  const live = meal && !meal.undone && newest && Date.now() - (m.at || 0) < 600000;
  const logged = !meal ? "" : meal.undone ? `<div class="logged">${ic("x")}<span>Removed</span></div>`
    : `<div class="logged">${ic("check-circle")}<span>Logged: <b>about <span class="nb">${Math.round(meal.protein_g)} g</span></b></span><button class="undo" data-edit="${i}">Edit</button>${live ? `<button class="undo" data-undo="${i}">Undo</button>` : ""}</div>`;
  return `<div class="bubble ai">${nbsp(m.text)}${sourcesHtml(m.sources)}${logged}</div>${m.fixed ? "" : m.reported ? `<p class="report-row">Reported. Thank you.</p>` : `<button class="report-row" data-report="${i}">Report this answer</button>`}`;
}
/** Google asks AI chat apps for this. Only the one answer and the reason go to our own server, never the person's messages. */
const REPORT_WHY = [["wrong", "It's wrong"], ["unsafe", "It could be unsafe"], ["unkind", "It's unkind"], ["other", "Something else"]];
function reportAnswer(m) {
  const panel = openSheet(`<h1>Report this answer</h1><p class="muted" id="rp-l">What's wrong with it?</p>
    <div class="report-why" role="radiogroup" aria-labelledby="rp-l">${REPORT_WHY.map(([v, l]) => `<label><input type="radio" name="why" value="${v}"><span>${l}</span></label>`).join("")}</div>
    <p class="field-label">What you send</p><div class="report-quote">${nbsp(m.text)}</div>
    <p class="small muted">Only this answer and your reason go to the ${BRAND} team. Your own messages don't.</p>
    <p class="err" id="rp-err" role="alert"></p><button class="big" id="rp-send" disabled>Send report</button>`, "Cancel");
  const btn = panel.querySelector("#rp-send"), why = () => panel.querySelector("[name=why]:checked")?.value;
  panel.querySelectorAll("[name=why]").forEach((x) => (x.onchange = () => { select(); btn.disabled = false; }));
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      await api("/feedback", { body: { kind: "answer", text: m.text.slice(0, 2000), reason: why(), screen: "coach", build: appBuild() } });
      m.reported = true; await saveChat(); closeSheet(); notify("SUCCESS"); toast("Thanks. Your report was sent.", "check");
      if (state.tab === "coach") coach();
    } catch (e) { if (e.gone) return; panel.querySelector("#rp-err").textContent = e.message; btn.disabled = false; btn.textContent = "Send report"; }
  };
}
async function coach() {
  const msgs = await loadChat();
  if (state.tab !== "coach") return;
  const first = String(state.me?.name || "").trim().split(/\s+/)[0];
  const compact = chatCompact(msgs), locked = !isPro();
  let day = "";
  const rows = msgs.map((m, i) => { const d = chatTime(m.at || Date.now()).replace(/ \d.*$/, ""); const stamp = d !== day ? `<span class="chat-day">${esc(chatTime(m.at || Date.now()))}</span>` : ""; day = d; return stamp + bubble(m, i); }).join("");
  const chatHtml = rows + (coachBusy ? `<div class="bubble ai typing" role="status" aria-label="AI coach is responding"><i></i><i></i><i></i></div>` : "");
  const live = $("#cmp"), top = screen.querySelector(".coach-top");
  if (live && screen.contains(live) && top && top.classList.contains("compact") === compact && (compact || !!screen.querySelector(".coach-pro") === locked)) {
    // In place (his 1.1.0 review, Auditor HIGH): a reply, a busy change or an Undo expiring only redraws the chat.
    // The composer, its text, its focus and the keyboard are never rebuilt, so nothing jumps.
    top.querySelector(".presence")?.classList.toggle("thinking", compact && coachBusy);
    screen.querySelector(".chat").innerHTML = chatHtml;
    $("#csend").disabled = coachBusy;
  } else {
    screen.innerHTML = (compact ? `<div class="coach-top compact"><div class="presence${coachBusy ? " thinking" : ""}" aria-hidden="true"></div><h1>Coach</h1>${AI_TAG}<button type="button" class="icon newchat" id="newchat" aria-label="New chat">${ic("pencil")}</button></div>`
      : `<div class="coach-top"><div class="presence" aria-hidden="true"></div><h1>${first ? `Hi ${esc(first)}` : "Hi there"}</h1>${locked ? "" : `<p>I'm your AI coach. I use your goals and the meals you log to help you choose <span class="nb">what to eat.</span></p>`}<p class="small muted ai-note">${BRAND}'s coach is AI, not a person or a medical professional.</p>${locked ? "" : `<button type="button" class="link small ai-what" id="ai-what">What is shared</button>`}</div>
        ${locked ? `<div class="pro-strip coach-pro"><div class="grow1"><b>Your AI coach is part of Pro</b><span>It knows your goals and meals. Up to 20 chats a day.</span></div><button type="button" data-coach-pro>See Pro</button></div>` : ""}
        <div class="suggest">${SUGGEST.map(([icn, t], i) => `<button data-suggest="${i}">${ic(icn)}<span>${t}</span>${ic("chevron-right", "chev")}</button>`).join("")}</div>`)
      + `<div class="chat" aria-live="polite">${chatHtml}</div>
      <div class="chat-pad" aria-hidden="true"></div>${compact ? `<div class="coach-fade" aria-hidden="true"></div>` : ""}
      <form class="composer" id="cmp"><textarea id="cmsg" rows="1" maxlength="600" enterkeyhint="send" aria-label="Ask your AI coach" placeholder="Ask your AI coach"></textarea>
        <button type="button" class="icon" id="mic" aria-label="Dictate">${ic("mic")}</button>
        <button type="submit" class="icon send" id="csend" aria-label="Send" hidden>${ic("arrow-up")}</button></form>`;
    const box = $("#cmsg"), micB = $("#mic"), sendB = $("#csend");
    coachSize?.disconnect();
    if (typeof ResizeObserver === "function") {
      const cmp = $("#cmp"), root = document.documentElement;
      coachSize = new ResizeObserver(() => {
        const atEnd = window.innerHeight + window.scrollY >= root.scrollHeight - 48;
        root.style.setProperty("--composer-h", cmp.offsetHeight + "px");
        if (atEnd && window.scrollY > 0) window.scrollTo(0, root.scrollHeight);
      });
      coachSize.observe(cmp);
    }
    const sync = () => { const has = box.value.trim().length > 0; sendB.hidden = !has; micB.hidden = has; sendB.disabled = coachBusy; box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 5 * 22 + 22) + "px"; };
    box.value = state.chatDraft || ""; sync();
    box.oninput = () => { state.chatDraft = box.value; sync(); };
    box.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("#cmp").requestSubmit(); } };
    $("#cmp").onsubmit = (e) => { e.preventDefault(); const t = box.value.trim(); if (t && !coachBusy) askCoach(t); };
    micB.onclick = () => dictate(box, sync);
    // New chat (his ask, Dec 16): back to the start screen. The chat lives on the phone only; what the coach remembers
    // about you (Pro, You > AI coach memory) is separate and stays. Undo brings the conversation back.
    const fresh = $("#newchat");
    if (fresh) fresh.onclick = guard(async () => {
      if (coachBusy) return;
      await catchUp("chat");
      const old = state.chat, draft = state.chatDraft;
      state.chat = []; state.chatDraft = ""; await saveChat(true);
      if (state.tab === "coach") { await coach(); window.scrollTo(0, 0); }
      toast("New chat started", "check", { undoneText: "Chat back", undo: async () => { state.chat = old; state.chatDraft = draft; await saveChat(); if (state.tab === "coach") await coach(); } });
    });
    screen.querySelector("#ai-what")?.addEventListener("click", aiSheet);
    screen.querySelector("[data-coach-pro]")?.addEventListener("click", () => { track("pro_tap", { from: "coach" }); showPaywall(); });
    screen.querySelectorAll("[data-suggest]").forEach((b) => (b.onclick = () => {
      const i = +b.dataset.suggest;
      if (!isPro()) { track("pro_tap", { from: "coach" }); return showPaywall(); }
      if (i === 1) { box.placeholder = "Tell me what you ate"; box.focus(); return; }
      askCoach(SUGGEST[i][1], undefined, true);
    }));
  }
  const chat = screen.querySelector(".chat");
  chat.querySelectorAll("[data-retry]").forEach((b) => (b.onclick = () => retryCoach(+b.dataset.retry)));
  chat.querySelector("[data-pro]")?.addEventListener("click", () => showPaywall());
  chat.querySelectorAll("[data-undo]").forEach((b) => (b.onclick = guard(async () => {
    const m = state.chat[+b.dataset.undo];
    if (!m?.meal || m.meal.undone) return;
    await removeItem("/meals", m.meal.id, { day: localDay(new Date(m.at || Date.now())), ...m.meal }); m.meal.undone = true; await saveChat(); tap();
    if (state.data?.meals) { const meals = state.data.meals.filter((x) => String(x.id) !== String(m.meal.id)); state.data = { ...state.data, meals, totals: dayTotals(meals, state.data.logs) }; }
    toast("Meal removed", "check"); coach();
  })));
  chat.querySelectorAll("[data-report]").forEach((b) => (b.onclick = () => { const m = state.chat[+b.dataset.report]; if (m) reportAnswer(m); }));
  chat.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { const m = state.chat[+b.dataset.edit]; if (m?.meal) editMeal({ tip: "", ...m.meal }); }));
  clearTimeout(undoTimer);
  requestAnimationFrame(() => {
    if (!compact && !coachBusy && !coachNote) return;
    coachNote = false;
    window.scrollTo(0, document.body.scrollHeight);
    // A new answer taller than the room starts at its first line, just under the header: a safety answer opens with what to do now.
    const last = coachBusy ? null : [...chat.querySelectorAll(":scope > .bubble")].pop();
    const over = last?.matches(".ai") ? last.getBoundingClientRect().top - parseFloat(getComputedStyle(last).scrollMarginTop) : 0; // the room for the clock, app.css
    if (over < 0) window.scrollBy(0, over);
  });
  // iPhone pass Dec 16 (finding 8): from "Describe a meal" the box asks for the meal, not a general question.
  if (coachMealAsk) { coachMealAsk = false; const b = $("#cmsg"); if (b) { b.placeholder = "What did you eat, and how much?"; b.setAttribute("aria-label", "What did you eat, and how much?"); } }
  if (coachFocus) { coachFocus = false; $("#cmsg")?.focus(); }
}
/** Words checked by Platform and QA (Dec 24 2026). Written on the phone; nothing was sent. */
let coachNote = false; // bring the new note into view on the start screen, once
const AI_OFF_HELP = { title: "AI is off", text: "Coach can't answer this without AI. If you feel very unwell, call your doctor, or 911 in an emergency. If you're thinking about hurting yourself, call or text 988 any time." };
async function askCoach(text, retryOf, ours) { // ours: one of our own suggested questions, not the person's words
  await loadChat();
  const again = retryOf != null ? state.chat[retryOf] : null;
  // Without Pro nothing reaches the AI, so there is no consent to ask for. The message still goes to our own server,
  // which answers urgent symptoms, crisis, eating and dose questions for everyone before it says "Pro".
  const locked = !isPro();
  // Help comes first: urgent symptoms, crisis, eating and dose messages are answered here on the phone, with the server's
  // own words, for every plan and AI setting, also offline. Nothing is sent, so there is no AI question to ask.
  const help = safetyReply(again ? again.text : text);
  if (!help && !locked && !(await aiConsent())) {
    if (text) state.chatDraft = text;
    // A serious message in words the fixed answers don't know must not end in silence: say how to reach a person.
    if (!aiAllowed() && !ours) {
      state.chat = [...state.chat.filter((m) => m.kind !== "off"), { role: "note", kind: "off", ...AI_OFF_HELP, at: Date.now() }];
      coachNote = true; await saveChat();
    }
    if (state.tab === "coach") await coach();
    const b = $("#cmsg"); if (text && b && !b.value) { b.value = text; b.dispatchEvent(new Event("input")); }
    return;
  }
  state.chat = state.chat.filter((m) => m.kind !== "off");
  if (retryOf == null) { state.chat.push({ role: "user", text, at: Date.now(), day: localDay(), cid: crypto.randomUUID?.() || String(Date.now()) }); state.chatDraft = ""; const b = $("#cmsg"); if (b) { b.value = ""; b.dispatchEvent(new Event("input")); } }
  const userMsg = again || state.chat[state.chat.length - 1];
  // Notes about an earlier failure for this message go away once it is sent again.
  state.chat = state.chat.filter((m) => !(m.role === "note" && m.for === userMsg.cid));
  if (help) {
    const local = aiAllowed() ? {} : { local: true }; // written while AI is off: it never joins a later chat with the AI
    Object.assign(userMsg, local);
    state.chat.push({ role: "coach", text: help.reply, fixed: true, at: Date.now(), meal: null, sources: cleanSources(help.sources), ...local });
    tap(); await saveChat(); if (state.tab === "coach") coach();
    return;
  }
  const uid = state.uid, away = () => state.uid !== uid; // logged out while the answer was on its way
  coachBusy = true; await saveChat(); if (state.tab === "coach") coach();
  const history = locked ? [] : chatHistory(state.chat.slice(0, state.chat.indexOf(userMsg)));
  try {
    // The day the message was written, so a meal described at 11:58 PM and sent after midnight lands on that day.
    // Past about 20 hours the server would refuse that day (it allows 36 h around UTC noon), so an old retry goes to today.
    const day = userMsg.day && Date.now() - (userMsg.at || 0) < 20 * 3600e3 ? userMsg.day : localDay();
    const r = await api("/coach", { body: { day, message: userMsg.text, history, client_id: userMsg.cid, plan: PLAN }, quietPro: true });
    state.chat.push({ role: "coach", text: r.reply, at: Date.now(), meal: r.meal || null, ...(r.safety ? { fixed: true } : {}), ...(r.sources?.length ? { sources: cleanSources(r.sources) } : {}) });
    if (r.meal) { mealLogged("coach"); state.hist = null; notify(); } else tap();
  } catch (e) {
    if (away()) return;
    const note = e.status === 402 ? { kind: "pro", title: "Your AI coach is part of Pro", text: "Logging stays free: search foods, scan a barcode or tap one of your usuals." }
      : e.code === "ai_consent" ? { kind: "error", title: "AI is off", text: "Turn on AI in You, AI and privacy, to chat with your AI coach." }
      : e.code === "ai_daily_cap" ? { kind: "limit", title: "That's a lot of AI for one day", text: e.message }
      : e.status === 429 ? { kind: "limit", title: "That's today's coach chats", text: "You can still log meals any way you like. Chats come back at midnight." }
      : e.offline ? { kind: "offline", title: "You're offline", text: `${BRAND} will send this when you're back online, if the app is open. You can also tap Try again.` }
      : e.status === 503 ? { kind: "error", title: "Your AI coach is taking a short break", text: "Please try again in a little while." }
      : { kind: "error", title: "I couldn't reach your AI coach", text: e.status && e.status < 500 && e.message ? e.message : "Check your connection and try again." };
    if (e.status === 402 && !locked) await loadMe().catch(() => {}); // Pro ended on another device: the screen catches up
    state.chat.push({ role: "note", ...note, for: userMsg.cid, at: Date.now() });
    notify("WARNING");
  } finally {
    if (!away()) {
      coachBusy = false; await saveChat();
      if (state.tab === "coach") coach();
    }
  }
}
function retryCoach(i) { const note = state.chat[i]; const u = state.chat.findIndex((m) => m.cid && m.cid === note?.for); if (u >= 0 && !coachBusy) askCoach(null, u); }
// Back online: answer the message that waited.
addEventListener("online", () => {
  const last = state.chat?.[state.chat.length - 1];
  if (last?.role === "note" && last.kind === "offline" && !coachBusy && (aiAllowed() || !isPro())) retryCoach(state.chat.length - 1);
});
// Dictation (spec 16 §2): native speech on the phone; the words land in the box to check, never sent on their own.
let listening = false;
/** Android's own question has no reason in it, and Google wants health apps to say what is used and why first. Shown once
 *  for each, before the system question; "Not now" asks nothing and shows it again next time. iPhone's question has our words. */
const WHY_FIRST = {
  mic: ["Use your microphone?", `${BRAND} uses your microphone to turn your words into text. Your phone's speech service, usually Google's, does this. Nothing goes to Coach until you tap send.`],
  camera: ["Use your camera?", `${BRAND} uses your camera to scan barcodes and food labels, and to take the photos you choose.`],
};
async function explainFirst(kind) {
  if (!ANDROID || !native || (await store.get(`why:${kind}`))) return true;
  const [title, text] = WHY_FIRST[kind];
  const yes = await new Promise((resolve) => {
    const panel = openSheet(`<h1>${title}</h1><p>${text}</p><button class="big" id="why-go">Continue</button>`, "Not now");
    const gone = new MutationObserver(() => { if (!panel.isConnected) { gone.disconnect(); resolve(false); } });
    gone.observe($("#sheet"), { childList: true });
    panel.querySelector("#why-go").onclick = () => { gone.disconnect(); closeSheet(); resolve(true); };
  });
  if (yes) await store.set(`why:${kind}`, "1");
  return yes;
}
async function dictate(box, sync) {
  const S = P.Speech;
  if (!S || DEMO) { box.focus(); return toast("Use the microphone on your keyboard to talk to your AI coach.", "mic"); }
  if (listening) { listening = false; await S.stop().catch(() => {}); $("#mic")?.classList.remove("on"); return; }
  try {
    if (!(await explainFirst("mic"))) return;
    const perm = await S.requestPermissions();
    if (perm?.speechRecognition !== "granted") return toast(ANDROID ? `${BRAND} can't use the microphone. Turn it on in Settings, Apps, ${BRAND}, Permissions.` : `${BRAND} can't use the microphone. Turn on Microphone and Speech Recognition in Settings → ${BRAND}.`, "mic");
    const base = box.value ? box.value.replace(/\s*$/, " ") : "";
    listening = true; $("#mic")?.classList.add("on"); $("#mic")?.setAttribute("aria-label", "Stop dictation");
    await S.removeAllListeners().catch(() => {});
    await S.addListener("partialResults", (d) => { const t = d?.matches?.[0]; if (t != null) { box.value = (base + t).slice(0, 600); state.chatDraft = box.value; sync(); } });
    await S.addListener("listeningState", (d) => { if (d?.status === "stopped") { listening = false; $("#mic")?.classList.remove("on"); $("#mic")?.setAttribute("aria-label", "Dictate"); box.focus(); } });
    await S.start({ language: "en-US", partialResults: true, popup: false });
  } catch (e) {
    listening = false; $("#mic")?.classList.remove("on");
    toast("Dictation didn't start. You can type, or use the microphone on your keyboard.", "mic");
  }
}

// ---------- Today ----------
/** Meals grouped into Breakfast / Lunch / Snack / Dinner by the time they were logged, in order, for the ring arcs. */
function mealSlots(meals) {
  const slot = (m) => { const d = m.created_at ? new Date(m.created_at) : new Date(), h = d.getHours() + d.getMinutes() / 60;
    return h < 10.5 ? "Breakfast" : h < 15 ? "Lunch" : h < 17 ? "Snack" : "Dinner"; };
  const out = [];
  for (const m of meals) { const name = slot(m), last = out[out.length - 1];
    if (last && last.name === name) last.g += Number(m.protein_g) || 0; else out.push({ name, g: Number(m.protein_g) || 0 }); }
  return out;
}
const FEELINGS = [["fine", "Fine"], ["nausea", "Queasy"], ["rough", "Rough"]];
let lastFocus = null;
// Real sunrise and sunset for the sky (next update): from the time zone, worked out once a day.
let sunMemo = { day: "", sun: null };
/** Quiet Sately sign-off at the end of Today and Progress, like You (his idea, Dec 16; Design 51). */
const TAB_FOOT = `<div class="tab-foot" aria-hidden="true"><svg class="wordmark"><use href="#i-wordmark"/></svg></div>`;
function todaySun() { const d = localDay(); if (sunMemo.day !== d) sunMemo = { day: d, sun: sunTimes(new Date()) }; return sunMemo.sun; }
let lastProtein = null, lastPct = null, lastRingDay = null;

/** Codex C8: the last 14 days opened are kept on the phone, so going back a day offline shows that day, not zeros. */
async function keepDay(day) {
  if (!state.uid || !day?.day) return;
  const all = await store.json(K("days"), {}); all[day.day] = day;
  const keys = Object.keys(all).sort(); while (keys.length > 14) delete all[keys.shift()];
  await store.put(K("days"), all).catch(() => {});
}
/** One food tile, the same on Today and in Log a meal. The spoken name holds the words you see, so Voice Control can tap it by them (WCAG 2.5.3); the space before the grams keeps them apart. */
const foodTile = (attr, f) => `<button ${attr} aria-label="${esc(f.name)}, ${f.protein_g} g protein${f.fav ? ", pinned" : ""}">${f.fav ? `<span class="star" aria-hidden="true">${ic("star-fill")}</span>` : ""}<span class="un">${esc(f.name)}</span> <b>${f.protein_g} g</b></button>`;
const usualTiles = (list) => list.map((u, i) => foodTile(`data-usual="${i}"`, u)).join("");
// ---------- choosing a day (big update, rows 1 and 2) ----------
const dayAbbr = (day) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const daysAgo = (day) => Math.round((Date.parse(`${localDay()}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 864e5);
const pastTitle = (day) => (daysAgo(day) === 1 ? "Yesterday" : longDate(day));
const pastEyebrow = (day) => (daysAgo(day) === 1 ? dayAbbr(day) : `${daysAgo(day)} days ago`);
const mondayOf = (day) => addDays(day, -((new Date(`${day}T12:00:00`).getDay() + 6) % 7));
function goDay(day) { select(); state.day = day; window.scrollTo(0, 0); today(); }
/** The calendar button's panel. It floats over Today, so nothing moves: one week first, the whole month on request.
 *  `by` is protein by day from the 8 weeks already on the phone (`from` on); an older month is loaded when it opens. */
function dayPicker(by, goal, from) {
  if ($("#daypop")) return $("#daypop").close();
  const now = localDay(), thisMonth = now.slice(0, 7), loaded = new Set(), pop = document.createElement("div");
  let month = false, m = state.day.slice(0, 7), wk = 0;
  pop.id = "daypop"; pop.innerHTML = `<div class="dp-back"></div><div class="dp-card" role="dialog" aria-modal="true" aria-label="Choose a day" tabindex="-1"><div class="dp-in"></div></div>`;
  const card = pop.querySelector(".dp-card"), box = pop.querySelector(".dp-in");
  card.style.setProperty("--dp-top", `${Math.max(8, $("#cal").getBoundingClientRect().bottom + 8)}px`);
  document.body.append(pop); document.documentElement.classList.add("cal-open");
  for (const el of [screen, $("#tabs")]) el.inert = true;
  $("#cal").setAttribute("aria-expanded", "true");
  pop.close = () => {
    pop.remove(); document.documentElement.classList.remove("cal-open"); if ($("#sheet").hidden) for (const el of [screen, $("#tabs")]) el.inert = false;
    $("#cal")?.setAttribute("aria-expanded", "false"); $("#cal")?.focus({ preventScroll: true });
  };
  pop.querySelector(".dp-back").onclick = pop.close;
  pop.onkeydown = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); pop.close(); }
    if (e.key !== "Tab") return;
    // Focus goes round inside the panel; everything behind it is inert.
    const all = [...pop.querySelectorAll("button:not(:disabled)")], at = document.activeElement, [first, last] = [all[0], all[all.length - 1]];
    if (e.shiftKey ? at === first || at === card || at === box : at === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  };
  const mark = (d) => (d > now || !(by[d] > 0) ? "" : goal > 0 && by[d] >= goal ? "hit" : "some");
  const spoken = (d) => `${longDate(d)}${d > now ? "" : { hit: ", goal reached", some: `, ${Math.round(by[d])} g protein`, "": d in by ? ", nothing logged" : "" }[mark(d)]}`;
  const cell = (d) => `<button type="button" data-d="${d}" class="${d === state.day ? "on" : ""}${d === now ? " now" : ""} ${mark(d)}"${d > now ? " disabled" : ""}${d === state.day ? ' aria-current="date"' : ""} aria-label="${esc(spoken(d))}"><b>${+d.slice(8)}</b><i></i></button>`;
  const named = (k) => new Date(`${k}-01T12:00:00`).toLocaleDateString("en-US", k.slice(0, 4) === now.slice(0, 4) ? { month: innerWidth < 385 ? "short" : "long" } : { month: "short", year: "numeric" });
  const letters = "MTWTFSS".split("").map((l) => `<small aria-hidden="true">${l}</small>`);
  // Days older than the phone's 8 weeks: ask once per range, then only the marks change, so nothing jumps under a finger.
  const fill = async (a, b) => {
    const end = b > now ? now : b;
    if (a > end || (from && a >= from) || loaded.has(a)) return;
    loaded.add(a);
    try {
      const r = await api(`/summary?from=${a}&to=${end}`);
      for (const d of r.days) if (!(d.day in by)) by[d.day] = d.protein_g;
      box.querySelectorAll("[data-d]").forEach((c) => { const k = mark(c.dataset.d); c.classList.toggle("hit", k === "hit"); c.classList.toggle("some", k === "some"); c.setAttribute("aria-label", spoken(c.dataset.d)); });
    } catch { loaded.delete(a); const k = box.querySelector(".dp-key"); if (k) k.textContent = "Marks for these days show when you're online."; }
  };
  const draw = (focus) => {
    const first = `${m}-01`, d0 = new Date(`${first}T12:00:00`), n = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), pad = (d0.getDay() + 6) % 7;
    // The week row covers the 8 weeks on the phone. From an older day it covers the weeks around that day.
    const older = from && state.day < from, w0 = mondayOf(older ? addDays(state.day, -28) : from || addDays(now, -49)), w1 = mondayOf(older ? addDays(state.day, 28) : now), weeks = [];
    for (let w = w0; w <= w1; w = addDays(w, 7)) weeks.push(w);
    box.innerHTML = `<div class="dp-h"><b aria-live="polite">${named(m)}</b><span class="nav"><button class="icon" data-m="-1" aria-label="Previous ${month ? "month" : "week"}">${ic("chevron-left", "sm")}</button><button class="icon" data-m="1" aria-label="Next ${month ? "month" : "week"}"${month && m >= thisMonth ? " disabled" : ""}>${ic("chevron-right", "sm")}</button><button class="small" id="dp-t" aria-label="Show the ${month ? "week" : "month"}">${month ? "Week" : "Month"}</button></span></div>
      ${month ? `<div class="dp-m">${letters.join("")}${"<span></span>".repeat(pad)}${Array.from({ length: n }, (_, i) => cell(addDays(first, i))).join("")}</div>`
        : `<div class="dp-w">${weeks.map((w) => `<div>${letters.map((l, i) => `<span>${l}${cell(addDays(w, i))}</span>`).join("")}</div>`).join("")}</div>`}
      <p class="small muted dp-key"><i class="hit"></i><span>Goal reached</span><i class="some"></i><span>Some protein</span></p>`;
    const strip = box.querySelector(".dp-w");
    if (strip) {
      strip.scrollLeft = strip.querySelector(".on")?.closest(".dp-w>div").offsetLeft ?? strip.scrollWidth;
      const [prev, next] = box.querySelectorAll("[data-m]"), ends = () => { prev.disabled = wk <= 0; next.disabled = wk >= weeks.length - 1; };
      wk = Math.max(0, weeks.indexOf(mondayOf(state.day))); ends();
      strip.onscroll = () => { const at = Math.round(strip.scrollLeft / strip.clientWidth), w = weeks[at]; if (!w) return; wk = at; ends(); const k = [addDays(w, 3).slice(0, 7), thisMonth].sort()[0], h = box.querySelector(".dp-h b"); if (h.textContent !== named(k)) h.textContent = named(k); };
      fill(w0, addDays(w1, 6));
    } else fill(first, addDays(first, n - 1));
    box.querySelectorAll("[data-d]").forEach((b) => { b.onclick = () => { pop.close(); goDay(b.dataset.d); }; });
    box.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => { select(); if (!month) { strip.scrollTo({ left: strip.children[wk + +b.dataset.m]?.offsetLeft ?? strip.scrollLeft, behavior: reduceMotion() ? "auto" : "smooth" }); return; } const d = new Date(d0); d.setMonth(d.getMonth() + +b.dataset.m); m = localDay(d).slice(0, 7); draw(`[data-m="${b.dataset.m}"]`); }; });
    box.querySelector("#dp-t").onclick = () => { select(); month = !month; m = state.day.slice(0, 7); draw("#dp-t"); };
    const to = box.querySelector(focus); (to && !to.disabled ? to : box.querySelector("button")).focus({ preventScroll: true });
  };
  draw(".on");
}
async function today(opts) {
  if (state.tab !== "today" || !state.me) return; // a late refresh from another screen
  const gen = ++state.gen, forDay = state.day;
  // local: repaint from what's already on the phone, no /day round trip (instant feedback after a tap).
  const useLocal = opts?.local === true && state.data?.day === forDay;
  if (!state.data) screen.innerHTML = `<div class="skel h"></div><div class="skel" style="height:320px"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:160px"></div>`;
  let hist = null;
  try {
    // First paint never waits on 8 weeks of history: use the last copy now and redraw when the fresh one lands (Codex #8).
    const fresh = state.hist && Date.now() - state.histAt < 180000;
    const hp = fresh ? Promise.resolve(state.hist) : history().catch(() => null);
    const stale = !fresh && state.histLast;
    const [day, h] = await Promise.all([useLocal ? null : api(`/day?day=${forDay}`), stale ? state.histLast : hp]);
    if (gen !== state.gen || forDay !== state.day || !state.me) return; // the user moved on: drop this answer
    if (!useLocal) { state.offline = false; state.data = withLocal(day); }
    hist = h;
    if (stale) hp.then((nh) => { if (nh && gen === state.gen && forDay === state.day && state.tab === "today") today(); });
    if (state.uid && !useLocal) { store.put(K("day"), day).catch(() => {}); keepDay(day); }
  } catch (e) {
    if (gen !== state.gen || !state.me) return;
    if (e.offline) {
      // No signal: show the last copy of this day plus anything saved on the phone, never a blank error.
      const cached = await store.json(K("day"), null), kept = (await store.json(K("days"), {}))[forDay];
      const base = cached?.day === forDay ? cached : kept?.day === forDay ? kept : { day: forDay, meals: [], logs: [], totals: dayTotals([], []), unseen: true,
        goals: cached?.goals || { protein: state.me.proteinGoal, fiber: state.me.fiberGoal, water: state.me.waterGoal } };
      if (gen !== state.gen || forDay !== state.day) return;
      state.offline = true; state.data = withLocal(base); hist = state.hist;
    } else {
    screen.innerHTML = `<div class="card"><div class="empty">${ic("cloud-off")}${esc(e.message)}</div><button class="ghost" id="retry">Try again</button></div>`;
    $("#retry").onclick = today; return;
    }
  }
  const { totals: t0, goals: g, meals, logs, plan } = state.data;
  if (state.note === undefined) state.note = await store.json(K("note"), null);
  if (gen !== state.gen) return;
  const strLogs = logs.filter((l) => l.kind === "strength"), strCount = strLogs.filter((l) => l.label).length;
  const strMarked = !strCount && strLogs.length > 0; // tapped without details (spec 10 §4): shown, never counted
  const t = { ...t0, strength: strCount };
  const a = state.me.access;
  const isToday = state.day === localDay();
  const queasy = !!t.symptoms.nausea, lowApp = !!t.symptoms["no appetite"];
  const shots = await myShots();
  if (gen !== state.gen) return;
  const upTo = isToday ? shots : shots.filter((x) => x.day <= state.day); // a past day counts from the shot before it
  const week = shotWeek(upTo[0]?.day, state.day, state.prefs.schedule);
  const pattern = hist && !pill() ? cyclePattern(hist.days) : { days: [] };
  const roughDay = !week.due && pattern.days.includes(week.dayOfWeek);
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const pct = g.protein ? t.protein_g / g.protein : 0;
  const left = Math.max(0, g.protein - t.protein_g);
  const status = statusLine({ isToday, dayName: dayTitle(state.day), proteinLeft: g.protein - t.protein_g, perMeal: proteinPerMeal(g.protein), queasy, lowAppetite: lowApp,
    week: pill() ? null : week, shotLogged: t.shot, mealsCount: meals.length, status: state.prefs.medStatus, roughDay, roughDays: pattern.days, regain: !!ws?.regain, hour: new Date().getHours() });
  const ck = state.prefs.checkin;
  // The latest check-in wins for today's advice; symptoms logged another way still count when there's no check-in.
  const feeling = ck?.day === state.day && ck.f ? ck.f : queasy ? "nausea" : lowApp ? "rough" : null;
  const gentle = isToday && (feeling === "nausea" || feeling === "rough");
  if (isToday && !DEMO) pushWidget(widgetSnapshot({ day: state.day, protein: t.protein_g, goal: g.protein, pill: pill(), stopped: stopped(), lastDoseDay: shots[0]?.day, nextDoseDay: week.nextDue, doseLoggedToday: !!t.shot, gentle }));
  const pillDays = pill() && shots.length ? Math.max(0, Math.round((new Date(`${state.day}T12:00:00`) - new Date(`${shots[shots.length - 1].day}T12:00:00`)) / 864e5)) : 0;
  const askNow = isToday && !stopped() && !feeling && checkinDue({ pill: pill(), dayOfWeek: week.dayOfWeek, pillDays, gentleBefore: !!state.prefs.gentleBefore });
  // iPhone pass Dec 16 (finding 6): the header already says "Day 2 of your shot week"; a second count here
  // ("Day 1 after your shot") read as a different number, so the question carries no count.
  const feelLabel = "How is your appetite today?";
  const drops = Math.max(4, Math.min(12, Math.round(g.water / glassOz())));
  const full = Math.min(drops, Math.floor(t.water_oz / glassOz()));
  const lastSite = parseShot(upTo[0]?.label).site;
  const strength = hist ? strengthThisWeek(hist.days.map((d) => (d.day === state.day ? { ...d, strength: t.strength } : d)), state.day) : t.strength;
  // Setup checklist (spec 07 A): first meal, shot day (or pill reminder), widget when the app has one.
  const su = state.prefs.setup || {};
  const steps = [
    { id: "cl-meal", label: "Log your first meal", done: meals.length > 0 || !!hist?.days.some((d) => d.protein_g > 0) },
    pill() ? { id: "cl-pill", label: "Check your pill reminder", sub: "Same time each day keeps it simple", done: !!su.pill || shots.length > 0 }
      : { id: "cl-shot", label: "Set your shot day", sub: "So reminders and your shot week line up", done: shots.length > 0 },
  ]; // item 9: the widget left day 1; it is offered on Today after the first win (afterWin)
  const nDone = steps.filter((x) => x.done).length, allDone = nDone === steps.length;
  if (isToday && !su.finished && !su.hidden && allDone && !su.seen) savePrefs({ setup: { ...su, finished: true } }); // set up before Sately 5: never shown
  const showList = isToday && !su.finished && !su.hidden && (!allDone || su.seen);
  if (showList && !allDone && !su.seen) savePrefs({ setup: { ...su, seen: true } });
  const checklist = !showList ? "" : allDone ? `<section class="card checklist" id="checklist"><p class="focus-text">${ic("check", "sm")} You're set up.</p></section>` : `<section class="card checklist" id="checklist" aria-labelledby="cl-h">
      <div class="weekhead"><b id="cl-h">Get set up</b><button class="icon" id="cl-close" aria-label="Hide setup steps">${ic("x", "sm")}</button></div>
      <p class="small muted">${nDone} of ${steps.length} done</p><div class="meter"><i style="width:${Math.round((nDone / steps.length) * 100)}%"></i></div>
      <ol class="steps-list">${steps.map((x) => x.done ? `<li class="done"><span class="tick">${ic("check", "sm")}</span><span class="grow1">${x.label}</span></li>`
        : `<li><button id="${x.id}"><span class="tick"></span><span class="grow1">${x.label}${x.sub ? `<small>${x.sub}</small>` : ""}</span>${ic("chevron-right", "sm chev")}</button></li>`).join("")}</ol></section>`;
  // Today's one focus (spec 07 C). The checklist's first-meal step covers the "first meal" focus.
  const pa = state.prefs.pillAt;
  const pillWaitMin = pa && pa.day === localDay() && waitToEat(state.me.medication) ? Math.max(0, Math.ceil((pa.t + 30 * 60000 - Date.now()) / 60000)) : 0;
  const focus = focusFor({ isToday, shotDue: !pill() && !stopped() && week.dueToday, shotLogged: t.shot, gapDays: !pill() && !stopped() && week.due ? weeklyGap(week.since, state.prefs.schedule) : 0, gentle, pillWaitMin, roughDay, roughDays: pattern.days, dayOfWeek: week.dayOfWeek,
    protein: t.protein_g, goal: g.protein, perMeal: proteinPerMeal(g.protein), mealsCount: meals.length, strengthWeek: strength, weekday: new Date().getDay(), hour: new Date().getHours(),
    skip: ["strength", ...(showList && !allDone ? [...(!steps[0].done ? ["first"] : []), ...(steps[1].id === "cl-shot" && !steps[1].done ? ["shot"] : [])] : [])] });
  const ACT = { shot: ["focus-act", "Log shot"], past: ["focus-act", "Add a past shot"], easy: ["focus-act", "Easy protein"], meal: ["focus-act", "Log a meal"], strength: ["focus-act", "Log strength"] };
  const easyList = gentle ? gentleFirst(EASY_PROTEIN) : EASY_PROTEIN;
  // Monday note (spec 11 §1): right after the focus card, while unseen or kept. Never replaces the focus card.
  const n = state.note, showNote = noteShows(n, isToday), noteFull = isPro(); // spec 18: a Pro user always sees the full note
  // Shot-week plan (6.9, Pro): small, simple meal ideas on days 2-4 of the shot week. Food only, never dose advice.
  const swDay = isToday && !pill() && !stopped() && !week.due ? week.dayOfWeek : 0;
  if (swDay >= 2 && swDay <= 4 && isPro() && !state.coach) { await loadCoach(); if (gen !== state.gen) return; }
  const sw = swDay ? shotWeekPlan({ dayOfWeek: swDay, likes: state.coach?.likes, avoid: state.coach?.avoid }) : null;
  // Row 5: with Pro the ideas sit in the focus card, so the day of the shot week is said once on Today.
  const focusCard = focus ? `<section class="card focus"><span class="eyebrow">Today's focus</span><p class="focus-text" aria-live="polite"${lastFocus && lastFocus !== focus.text && !reduceMotion() ? ' style="opacity:0"' : ""}>${esc(focus.text)}</p>${focus.act && focus.act !== "easy" ? `<button class="small" id="focus-act">${ACT[focus.act][1]}</button>` : ""}
      ${sw && isPro() ? `<ul class="sw-ideas" aria-label="Meal ideas for today">${sw.ideas.map((f) => `<li><span>${esc(f.name)}</span><b>${f.protein_g} g</b></li>`).join("")}</ul><button class="small" id="sw-ask">More meal ideas</button>` : ""}</section>` : "";
  // Row 21: one Pro prompt at a time on Today. The coach card (first day only), then a new Monday note, then the
  // shot-week card, then the "AI is part of Pro" line. Checks left over from 1.0 always show their count.
  const free = !isPro(), firstDay = (state.prefs.since || localDay()) === localDay();
  const meetDue = isToday && !state.prefs.metCoach && (!free || firstDay);
  const noteNew = showNote && state.prefs.noteKeep !== n.week_start;
  const proAsk = !free ? "" : meetDue ? "meet" : noteNew ? "note" : sw ? "shotplan" : "quota";
  const noteCard = showNote ? `<section class="card note${noteFull ? "" : " locked"}" id="note"${n.seen ? "" : " data-unseen"}${noteFull ? "" : ' role="button" tabindex="0" data-see-pro="note"'} aria-labelledby="note-h"><span class="eyebrow">Monday note</span>
      <h3 class="note-head" id="note-h" aria-level="2">${esc(n.headline)}</h3>
      ${noteFull || proAsk !== "note" ? "" : `<p class="note-lock"><span>Read your weekly review and plan ahead.</span>${ic("chevron-right")}</p>`}
      <dl class="note-rows"${noteFull ? "" : " hidden"}><dt>Win</dt><dd>${esc(n.win || "")}</dd><dt>Watch</dt><dd>${esc(n.watch || "")}</dd><dt>This week</dt><dd>${focus && sameIdea(focus.text, n.focus) ? "" : esc(n.focus || "")}</dd></dl>${noteFull ? sourcesHtml(n.sources) : ""}
      <div class="note-actions"><button class="small" id="note-ok">Got it</button>${state.prefs.noteKeep === n.week_start ? "" : `<button class="link" id="note-keep">Keep on Today</button>`}</div></section>` : "";
  const swCard = proAsk !== "shotplan" ? "" : `<section class="card shotplan locked" role="button" tabindex="0" data-see-pro="shotplan" aria-labelledby="sw-h sw-p"><span class="eyebrow">Shot week</span>
      <h3 id="sw-h" aria-level="2">Meal ideas for today</h3><p class="small"><span id="sw-p">Small, simple meals with protein.</span>${ic("chevron-right")}</p></section>`;
  // Shot-aware plan line (spec 11 §2): one shot or gentle message on screen at a time.
  // Today's check-in wins over the server's symptom-based phase: "Fine" after a queasy morning means no gentle line.
  const phase = !plan ? null : gentle ? "gentle" : plan.phase === "gentle" ? "steady" : plan.phase;
  const planShown = isToday && phase && phase !== "steady" && !gentle && !(focus && ["shot", "gentle", "rough"].includes(focus.key));
  const planLine = planShown ? `<p class="plan-line" data-phase="${esc(phase)}">${ic(phase === "gentle" ? "drop" : "calendar")}<span><b>${esc(plan.label)}:</b> ${esc(plan.note)}${sourceLink(plan.sources)}</span></p>` : "";
  const perMealCap = pct < 1 && isToday && phase && phase !== "steady" && plan.phase === phase && plan.max_protein_per_meal ? (phase === "gentle" ? "<small>small 15–20 g bites</small>" : `<small>${Math.round(plan.max_protein_per_meal)} g a meal today</small>`) : "";
  // The ring animates from where it was on this day, so a new meal fills it in place. Motion rule: only a change of
  // 10% of the goal or more moves it; small taps (a sip, a string cheese) update quietly with haptics alone.
  const off = 100 - Math.min(100, pct * 100);
  const bigMove = !reduceMotion() && !state.still && lastRingDay === state.day && lastPct !== null && Math.abs(Math.min(1, pct) - Math.min(1, lastPct)) >= 0.1;
  // Retarget from what is on screen: the arc's current offset and the number mid-count (spec 17 §3).
  const liveOff = bigMove ? parseFloat(getComputedStyle(screen.querySelector(".ring .val") || document.body).strokeDashoffset) : NaN;
  const fromOff = bigMove ? (Number.isFinite(liveOff) ? liveOff : 100 - Math.min(100, lastPct * 100)) : off;
  const countStart = bigMove ? Math.round(countFrom(shownProtein, lastProtein, Math.round(t.protein_g))) : Math.round(t.protein_g);
  // Goal reached plays once a day, guarded against re-renders (spec 17 §5).
  const reached = isToday && pct >= 1 && lastRingDay === state.day && lastPct !== null && lastPct < 1 && state.goalDay !== state.day;
  if (reached) state.goalDay = state.day;
  { let book = state.prefs.book || {}; const before = book;
    for (const m of meals) if (!String(m.id).startsWith("local-") && !goneMeals.has(String(m.id))) book = remember(book, m, { bump: false });
    if (book !== before) savePrefs({ book }); }
  const mine = usuals(state.prefs.book);
  // Row 5: usuals and easy protein are one row, right under Meals. A gentle day still puts the cool, easy foods first.
  const quickEasy = easyList.map((f, i) => (mine.some((u) => bookKey(u.name) === bookKey(f.name)) ? "" : foodTile(`data-easy="${i}"`, f))).join(""); // a pinned one is already among the usuals
  const quickCard = `<section class="card easy usual" aria-labelledby="qa-h"><div class="weekhead"><b id="qa-h">Quick add</b><span class="small muted">Two taps, no photo</span></div>
      <div class="scroller">${gentle ? quickEasy + usualTiles(mine) : usualTiles(mine) + quickEasy}</div></section>`;
  const keepCard = state.prefs.medStatus !== "on" || (ws && ws.toGo != null && ws.toGo <= 0) ? (() => {
    const m = maintainStatus(myWeights(), keepRange(ws));
    return `<button class="card keep" id="keep" ><div class="weekhead"><b>Holding steady</b><span class="row-end"><span class="pill ${m?.state === "above" ? "warn" : m ? "" : "neutral"}">${m ? (m.state === "in" ? "In your range" : m.state === "above" ? `${W(m.over)} ${WU()} above` : "Below range") : "Your plan"}</span>${ic("chevron-right", "sm chev")}</span></div>
      <p class="small muted">${state.prefs.medStatus === "stopped" ? "Off the medicine, protein, strength and a weekly weigh-in do the work." : state.prefs.medStatus === "tapering" ? "Tapering is the time to lock in the habits." : "You reached your goal. Now the goal is staying here."}</p></button>`;
  })() : "";
  const waiting = state.outbox.length;
  const weekly = normSchedule(state.prefs.schedule).every === 7;
  // Today names the next shot day; the sky line already counts the day of the shot week.
  const shotTitle = isToday && !week.due ? `Next shot ${addDays(state.day, 1) === week.nextDue ? "tomorrow" : innerWidth < 430 ? dayAbbr(week.nextDue) : longDate(week.nextDue)}` : week.due ? (week.since === null ? "Your shot week" : `${week.since} days since your last shot`) : week.dayOfWeek === 1 ? "Shot day" : weekly ? `Day ${week.dayOfWeek} of your shot week` : `Day ${week.dayOfWeek} since your shot`;
  // Row 16: in a long gap the card asks for nothing: no days 1 to 7, no "log it today" and no next site beside "ask your prescriber".
  const longGap = week.due && weeklyGap(week.since, state.prefs.schedule) >= LONG_GAP;
  const doseCard = stopped() ? "" : pill() ? pillCard(t) : `<div class="card">
      <div class="weekhead"><b>${shotTitle}</b>
        ${t.shot ? `<button class="pill pill-btn" id="shot-edit" aria-label="Shot logged. Change or delete it">${ic("check", "sm")}Logged</button>` : `<button class="small" id="shot">Log shot</button>`}</div>
      ${longGap ? "" : `<div class="week${week.due && week.since !== null ? " wait" : ""}">${week.days.map((d) => `<div class="${d.shot ? "shot" : ""} ${d.next ? "next" : ""} ${d.day === state.day ? "now" : ""} ${pattern.days.includes(d.n) ? "rough" : ""}">${d.letter}<span${d.shot ? ` role="img" aria-label="Shot day"` : d.next ? ` role="img" aria-label="Next dose"` : ""}>${d.shot ? ic("check", "sm") : d.n}</span></div>`).join("")}</div>`}
      ${week.due && week.since !== null && !longGap ? `<p class="small muted">Log it today and today is day 1.</p>` : ""}
      ${lastSite ? `<p class="small muted">Last site: ${esc(lastSite.toLowerCase())}.${longGap ? "" : ` Next: ${esc(nextSite(upTo).toLowerCase())}.`}</p>` : ""}
      ${pattern.text ? `<p class="hint">${ic("info")}<span>${esc(pattern.text)}</span></p>` : ""}
    </div>`;
  const waterRow = `<div class="goal" data-k="water"><div class="t"><span class="lead">${gentle ? "Fluids" : "Water"} ${V(t.water_oz)} / ${V(g.water)} ${VU()}</span><span>${gentle ? "Small sips all day" : `${full} of ${drops} glasses`}</span></div><div class="water-row"><button class="icon" id="water-less" aria-label="Remove the last water you added" ${t.water_oz > 0 ? "" : "disabled"}>${ic("minus", "sm")}</button><div class="meter"><i style="width:${Math.min(100, Math.round((t.water_oz / (g.water || 64)) * 100))}%"></i></div><button class="small" id="water-more" aria-label="Add ${VU() === "ml" ? `${V(glassOz())} ml` : `${glassOz()} oz`} of water">${ic("plus", "sm")}${VU() === "ml" ? `${V(glassOz())} ml` : `${glassOz()} oz`}</button></div></div>`;
  const goalsCard = `<div class="card">${gentle ? waterRow : ""}
      <div class="goal" data-k="fiber"><div class="t"><span class="lead">Fiber ${Math.round(t.fiber_g)} / ${g.fiber} g</span><span>${t.fiber_g >= g.fiber ? "Done" : "Beans, berries, chia"}</span></div><div class="meter"><i style="width:${Math.min(100, (t.fiber_g / g.fiber) * 100)}%"></i></div></div>
      ${gentle ? "" : waterRow}
    </div>`;
  // Welcome band (spec 12): greeting by the clock; the line leads with protein left (spec 14), never weight.
  const lastOpen = isToday ? await store.json(K("lastOpen"), 0) : 0;
  if (gen !== state.gen) return;
  if (isToday && state.welcomeDay !== localDay()) { state.welcomeDay = localDay(); state.welcomeFrom = lastOpen; state.greetIn = !lastOpen || localDay(new Date(lastOpen)) !== localDay(); }
  const sky = skyBand({ isToday, name: state.me?.name, lastOpen: state.welcomeFrom || 0, gentle, pill: pill() && !stopped(), medication: state.me?.medication,
    weekDay: !pill() && !stopped() ? week.dayOfWeek : 0, pillDay: pill() && shots.length ? pillDays + 1 : 0, protein: t.protein_g, goal: g.protein,
    anyLogged: meals.length > 0 || shots.length > 0 || !!hist?.days.some((d) => d.protein_g > 0), sun: todaySun() });
  // First run (spec 16 §3): once, the first time Today shows after setup, one card introduces the coach.
  // No card appears during a confirmation: after a log the re-render stays quiet until the next visit (spec 17).
  const meetCard = meetDue && (!state.quiet || state.quietMeet) ? `<section class="card meet" aria-label="Meet your AI coach"><div class="presence sm" aria-hidden="true"></div>
    <div class="grow1"><b>Meet your AI coach</b><p class="muted">Ask what to eat, or tell it what you had and it logs it for you.${isPro() ? "" : " Part of Pro."}</p></div>
    <button class="small" id="sayhi">Say hi</button><button class="icon" id="meetx" aria-label="Dismiss">${ic("x", "sm")}</button></section>` : "";
  // Next update items 3 and 4: on day 1 Today leads with the ring, one Log a meal button, Get set up and the
  // appetite check; the rest sits lower. The appetite check is its own card and says what a gentle day changes.
  // Spec 17: no card appears or moves on the quiet re-render after a log, so the day-1 layout holds until the next visit.
  const noData = isToday && !(meals.length > 0 || shots.length > 0 || !!hist?.days.some((d) => d.protein_g > 0));
  const day1 = noData || (isToday && state.quiet && state.day1On === localDay());
  state.day1On = day1 ? localDay() : null;
  const moodCard = isToday ? `<section class="nu-check checkin" aria-labelledby="feel-l"><b id="feel-l" class="feel-label">${esc(feelLabel)}</b>
    <p class="sub">${BRAND} adjusts today's foods and goals to it.</p>
    <div class="seg" role="radiogroup" aria-labelledby="feel-l">${FEELINGS.map(([k, l]) => `<button role="radio" data-f="${k}" aria-checked="${feeling === k}">${l}</button>`).join("")}</div>
    ${gentle ? `<div class="what">${ic("drop", "sm")}<div><b>Gentle day on. Today ${BRAND}:</b><ul><li>puts cool, easy foods first</li><li>moves fluids to the top</li><li>suggests small 15–20 g bites</li></ul></div></div>` : ""}</section>` : "";
  // Item 9: after the first logged meal, one optional card at a time: where did you hear about Sately, then the widget.
  // Like every card, it never appears on the quiet re-render after a log (spec 17); one already on screen stays.
  const won = meals.length > 0 || !!hist?.days.some((d) => d.protein_g > 0);
  const winKind = !isToday || !state.prefs.afterWin || !won ? "" : statsOn() && !state.prefs.sourceAsked && !state.prefs.source ? "src" : CFG.widget && !ANDROID && !su.widget && !state.prefs.widgetAsked ? "widget" : "";
  const winCard = !winKind || (state.quiet && !$(`#afterwin[data-k="${winKind}"]`)) ? ""
    : winKind === "src" ? `<section class="nu-card nu-src" id="afterwin" data-k="src" aria-labelledby="src-h"><button class="icon nu-x" id="winx" aria-label="Dismiss">${ic("x", "sm")}</button>
      <span class="eyebrow">One quick question</span><h3 id="src-h" aria-level="2">Where did you hear about ${BRAND}?</h3>
      <div class="chips" role="group" aria-labelledby="src-h">${SOURCES.map(([v, l]) => `<button type="button" class="chip" data-src="${v}">${l}</button>`).join("")}</div>
      <p class="src">Optional. We keep your answer and send it to RevenueCat, the company that handles our subscriptions.</p></section>`
    : `<section class="nu-card nu-src" id="afterwin" data-k="widget" aria-labelledby="wid-h"><button class="icon nu-x" id="winx" aria-label="Dismiss">${ic("x", "sm")}</button>
      <span class="eyebrow">Your Home Screen</span><h3 id="wid-h" aria-level="2">Add the ${BRAND} widget</h3>
      <p class="sub">Protein left and your next shot, without opening the app.</p>
      <button class="small" id="winwidget">Show me how</button></section>`;
  const greetIn = isToday && state.greetIn ? " in" : "";
  if (isToday) state.greetIn = false;
  screen.innerHTML = `
    <section class="sky" data-tod="${sky.tod}" style="--sun-x:${sky.sunX};--sun-y:${sky.sunY}">
      <div class="sun" aria-hidden="true"></div>
      <div class="dayrow"><span class="date">${esc(isToday ? `Today · ${dayAbbr(state.day)}` : pastEyebrow(state.day))}</span>
        <div class="nav">${isToday ? "" : `<button class="small" id="gotoday">Today</button>`}<button class="icon" id="cal" aria-label="Choose a day" aria-haspopup="dialog" aria-expanded="${!!$("#daypop")}">${ic("calendar", "sm")}</button></div>
      </div>
      ${sky.greet ? `<p class="greet${greetIn}">${esc(sky.greet)}</p>` : ""}
      <div class="titlerow">${isToday ? `<svg class="brandmark sunmark" aria-hidden="true"><use href="#i-sunmark"/></svg>` : ""}<h1 aria-label="${esc(daySpoken(state.day))}">${esc(isToday ? dayTitle(state.day) : pastTitle(state.day))}</h1></div>
      ${sky.line ? `<p class="line">${reached ? sky.line.replace('class="goal-line"', 'class="goal-line just"') : sky.line}</p>` : ""}
      <svg class="scape" viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true"><path class="far" d="M0 12 C70 7 140 6 210 10 C280 14 340 6 400 9 L400 30 L0 30Z"/><path class="near" d="M0 20 C80 17 160 17 240 21 C300 23 350 19 400 17 L400 30 L0 30Z"/></svg>
    </section>
    <section class="hero-ring">
      <div class="ring" role="img" aria-label="${Math.round(t.protein_g)} of ${g.protein} grams of protein">
        <svg viewBox="0 0 184 184" aria-hidden="true"><circle class="track" cx="92" cy="92" r="80"/><circle class="val" cx="92" cy="92" r="80" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:${fromOff}${pct <= 0 ? ";opacity:0" : ""}"/></svg>
        <div class="mid"><b data-count="${Math.round(t.protein_g)}" data-from="${countStart}">${Math.round(t.protein_g)}</b><span>of ${g.protein} g${pct >= 1 ? "" : perMealCap || " protein"}</span></div>
      </div>
      ${planLine}
      ${focus || !status ? "" : `<p class="status">${esc(status)}</p>`}
    </section>
    ${pill() && !stopped() ? doseCard : ""}
    ${day1 ? `<button class="big nu-cta" id="logmeal">${ic("camera", "sm")}Log a meal</button>${checklist}` : ""}
    ${moodCard}
    ${state.offline && !waiting ? `<p class="sync-note">${ic("cloud-off")}<span>${state.data?.unseen ? "You're offline, and this day isn't saved on this phone yet. It shows when you're back online. Anything you log now is kept." : "You're offline. Everything you log is saved and syncs when you're back."}</span></p>` : ""}
    ${waiting ? `<p class="sync-note">${ic("cloud-off")}<span>${waiting} item${waiting > 1 ? "s" : ""} saved on this phone. ${waiting > 1 ? "They sync" : "It syncs"} when you're online.</span></p>` : ""}
    <div class="sec-head"><h2>Meals</h2><button class="small" id="ideas">${ic("bulb", "sm")}Ideas</button></div>
    <div class="card" id="meals">${meals.length ? meals.map(mealRow).join("") : `<div class="empty">${ic("utensils")}${won ? (isToday ? "Nothing logged yet today." : "Nothing logged this day.") : "Your first meal goes here."} ${isPro() ? "Snap a photo, scan a barcode" : "Search foods, scan a barcode"} or use Quick add.</div>`}</div>
    ${a.subscribed || (proAsk !== "quota" && !(a.freeChecksLeft > 0)) ? "" : (({ text, pro }) => `<p class="quota">${text}${pro && proAsk === "quota" ? ` · <button class="link small" id="upgrade">See Pro</button>` : ""}</p>`)(quotaLine(a))}
    ${quickCard}
    ${meetCard}${winCard}
    ${focusCard}
    ${noteCard}
    ${swCard}
    ${day1 ? "" : checklist}
    ${goalsCard}
    ${pill() ? "" : doseCard}
    ${keepCard}
    <div id="activity">${activityHtml(state.day)}</div>
    <div class="duo">
      <button class="tile ${t.strength ? "done" : strMarked ? "marked" : ""}" id="strength">${ic(t.strength ? "check-circle" : "dumbbell")}<b>${t.strength ? "Strength done" : strMarked ? "Marked" : "Strength"}</b>${t.strength ? `<span class="sub">${esc(strLogs.filter((l) => l.label).map(strengthText).join(", "))}</span>` : strMarked ? `<span class="sub">Add details to count it</span>` : ""}<span>${Math.min(strength, 2)} of 2 this week</span><div class="mini"><i style="width:${Math.min(100, strength * 50)}%"></i></div></button>
      <button class="tile" id="weigh">${ws ? `<b class="big-num">${W(ws.latest)}<small>${WU()}</small></b><b>Weigh in</b><span>${ws.count > 1 && ws.lost ? `${ws.lost > 0 ? "−" : "+"}${Math.abs(W(ws.lost))} ${WU()} since start` : "Weekly is enough"}</span>` : `${ic("scale")}<b>Add your weight</b><span>Weekly is enough</span>`}</button>
    </div>
    <details class="more"${Object.keys(t.symptoms).some((k) => k !== "nausea" && k !== "no appetite") ? " open" : ""}><summary>Side effects</summary>
      <p class="small muted">Tap to rate: once mild, twice moderate, three times severe.</p>
      <div class="chips" id="symptoms">${SYMPTOMS.map((s) => { const l = t.symptoms[s] || 0; return `<button class="chip l${l}" data-s="${s}" aria-pressed="${l > 0}" aria-label="${esc(cap1(s))}${l ? `, ${["", "mild", "moderate", "severe"][l]}` : ""}">${esc(cap1(s))}${l ? `<span class="lvl">${["", "mild", "moderate", "severe"][l]}</span>` : ""}</button>`; }).join("")}</div>
    </details>
    <p class="legal center">AI estimates can be off. Not medical advice.</p>${TAB_FOOT}`;
  if (isToday && state.uid && !DEMO) store.put(K("lastOpen"), Date.now());
  paintActivity(state.day);
  // Next update item 1: the ring fills in one arc per meal (by time of day), with a small legend under it.
  if (pct > 0) ringSegments(screen.querySelector(".ring svg"), mealSlots(meals), g.protein);
  const ring = screen.querySelector(".ring .val");
  if (ring && fromOff !== off) requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = off; }));
  if (reached) { notify("SUCCESS"); goalMoment(); }
  const changed = lastRingDay === state.day && lastProtein !== null && lastProtein !== Math.round(t.protein_g);
  if (changed) say(`${Math.round(t.protein_g)} of ${g.protein} grams of protein${pct >= 1 ? ". Protein goal reached." : ""}`);
  // Entrance (spec 17 §1): cold launch and the first Today of each day only. The header stays; three blocks rise.
  if (isToday && state.enterDay !== localDay()) { state.enterDay = localDay(); if (!reduceMotion()) { screen.classList.add("enter"); setTimeout(() => screen.classList.remove("enter"), 600); } }
  countUp(screen); lastProtein = Math.round(t.protein_g); lastPct = pct; lastRingDay = state.day; lastGoal = g.protein; state.still = false;
  $("#keep")?.addEventListener("click", keepPlan);
  $("#gotoday")?.addEventListener("click", () => goDay(localDay()));
  $("#cal").onclick = () => dayPicker({ ...Object.fromEntries((hist?.days || []).map((d) => [d.day, d.protein_g])), [state.day]: t.protein_g }, g.protein, hist?.days[0]?.day);
  if (isToday) goalMetToday(g.protein > 0 && pct >= 1);
  $("#ideas").onclick = ideas;
  $("#logmeal")?.addEventListener("click", () => { tap(); snapMeal(); });
  $("#sayhi")?.addEventListener("click", () => { savePrefs({ metCoach: Date.now() }); openCoach({ focus: true }); });
  $("#meetx")?.addEventListener("click", () => { savePrefs({ metCoach: Date.now() }); $(".meet")?.remove(); });
  $("#strength").onclick = () => toggleStrength(logs);
  $("#weigh").onclick = weighIn;
  $("#water-more").onclick = () => { const gl = glassOz(); addLogNow({ kind: "water", amount: gl }, (r) => repeatSaved(r, "water", gl, (oz) => (oz > gl ? `${V(oz)} ${VU()} added` : "Water added"), "/logs")); };
  maybeSurvey(isToday);
  $("#water-less").onclick = () => removeLogs(logs.filter((l) => l.kind === "water").slice(-1));
  screen.querySelectorAll("[data-easy]").forEach((b) => (b.onclick = () => easyProtein(easyList[+b.dataset.easy])));
  screen.querySelectorAll("[data-usual]").forEach((b) => (b.onclick = () => logUsual(mine[+b.dataset.usual])));
  $("#upgrade")?.addEventListener("click", () => { track("pro_tap", { from: "quota" }); showPaywall(); });
  $("#shot")?.addEventListener("click", () => shotSheet());
  // Codex C3: a wrong shot stays fixable after its Undo is gone. The Logged pill opens that day's shot.
  $("#shot-edit")?.addEventListener("click", () => { const l = (state.data?.logs || []).filter((x) => x.kind === "shot" && x.label !== "pill").pop(); if (l) shotSheet({ id: l.id, day: state.day, label: l.label }); });
  $("#pill")?.addEventListener("click", takePill);
  document.querySelectorAll(".checkin .seg button").forEach((b) => (b.onclick = () => {
    // Real-iPhone pass Dec 17: tapping the picked answer again takes it back (only an answer given here; a symptom logged another way stays).
    if (b.dataset.f !== feeling) setFeeling(b.dataset.f, feeling);
    else if (ck?.day === state.day && ck.f === feeling) setFeeling(null, feeling);
  }));
  $("#focus-act")?.addEventListener("click", () => ({ shot: () => shotSheet(), past: () => shotSheet(), meal: snapMeal, strength: () => toggleStrength(logs), easy: () => screen.querySelector(".card.easy")?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" }) })[focus.act]?.());
  { const ft = screen.querySelector('.focus-text[style*="opacity"]'); if (ft) requestAnimationFrame(() => requestAnimationFrame(() => { ft.style.opacity = ""; })); }
  lastFocus = focus?.text || null;
  $("#cl-close")?.addEventListener("click", () => { select(); savePrefs({ setup: { ...state.prefs.setup, hidden: true } }); $("#checklist")?.remove(); });
  $("#cl-meal")?.addEventListener("click", snapMeal);
  $("#cl-shot")?.addEventListener("click", () => shotSheet());
  $("#cl-pill")?.addEventListener("click", async () => { await savePrefs({ setup: { ...state.prefs.setup, pill: true } }); tap(); state.tab = "settings"; render(); });
  $("#winwidget")?.addEventListener("click", widgetSheet);
  screen.querySelectorAll("#afterwin [data-src]").forEach((b) => (b.onclick = async () => {
    select(); b.setAttribute("aria-pressed", "true");
    await pickSource(b.dataset.src);
    toast("Thanks. That helps.", "check"); today({ local: true });
  }));
  $("#winx")?.addEventListener("click", async () => {
    tap();
    await (winKind === "src" ? pickSource(null) : savePrefs({ widgetAsked: true }));
    today({ local: true });
  });
  if (showList && allDone) setTimeout(async () => {
    await savePrefs({ setup: { ...state.prefs.setup, finished: true } });
    const el = $("#checklist"); if (!el) return;
    if (reduceMotion()) return el.remove();
    el.style.transition = "opacity var(--d-base) var(--ease)"; el.style.opacity = "0"; setTimeout(() => el.remove(), 320);
  }, 2000);
  document.querySelectorAll("#symptoms button").forEach((b) => (b.onclick = () => rateSymptom(b.dataset.s)));
  document.querySelectorAll("[data-meal]").forEach((b) => (b.onclick = () => editMeal(meals.find((m) => m.id === b.dataset.meal))));
  if (hist && isToday) celebrate(hist, t, meals.length).then(() => { showMilestoneWhenCalm(); if (reached) maybeAskReview(); });
  if (showNote) wireNote(n);
  wireSeePro(screen);
  $("#sw-ask")?.addEventListener("click", () => { state.chatDraft = `It's day ${swDay} of my shot week. What's an easy meal I can eat later?`; openCoach({ focus: true }); });
  if (isToday) { const before = JSON.stringify(state.note ?? null); loadNote().then((nn) => { if (JSON.stringify(nn ?? null) !== before && gen === state.gen && state.tab === "today" && !state.offline) today(); }); }
  if (pill() && state.prefs.pillAt && isToday) tickPillTimer();
}

// Daily pill: a check-in instead of the shot week, with the 30-minute wait for oral semaglutide.
function pillCard(t) {
  const wait = waitToEat(state.me.medication);
  const at = state.prefs.pillAt && state.prefs.pillAt.day === state.day ? state.prefs.pillAt.t : null;
  return `<div class="card"><div class="weekhead"><b>${state.day === localDay() ? "Today's pill" : `Pill, ${esc(dayTitle(state.day))}`}</b>${t.shot ? `<span class="pill">${ic("check", "sm")}Logged</span>` : `<button class="small" id="pill">Took my pill</button>`}</div>
    ${wait ? `<p class="small muted" id="pilltimer">${at ? "" : "Follow your prescription label. For oral semaglutide that usually means an empty stomach, a small sip of water, then 30 minutes before food, drinks or other pills."}</p>` : `<p class="small muted">Same time each day keeps it simple.</p>`}</div>`;
}
let pillTimer;
function tickPillTimer() {
  clearInterval(pillTimer);
  const el = () => $("#pilltimer");
  const run = () => {
    const at = state.prefs.pillAt; if (!el() || !at || at.day !== localDay()) return clearInterval(pillTimer);
    const left = Math.ceil((at.t + 30 * 60000 - Date.now()) / 60000);
    // Keep the focus card on the same clock, and redraw Today once when the wait ends.
    const ft = document.querySelector(".card.focus .focus-text");
    if (ft && left > 0 && /min until you can eat/.test(ft.textContent)) ft.textContent = `${left} min until you can eat. Start with protein after.`;
    if (left <= 0 && el().dataset.ended !== "1") { el().dataset.ended = "1"; clearInterval(pillTimer); if (/min until you can eat/.test(ft?.textContent || "")) today(); }
    el().innerHTML = left > 0 ? `${ic("clock", "sm")} <b>${left} min</b> until you can eat, drink or take other pills.${at.ping ? " You'll get a notification." : ""}` : `${ic("check", "sm")} You can eat now. Start with protein.`;
  };
  run(); pillTimer = setInterval(run, 30000);
}
let pillBusy = false;
async function takePill() {
  // One pill per day: a fast double tap, or a tap after it's logged, never saves a second (Codex #4).
  if (pillBusy || state.data?.logs.some((l) => l.kind === "shot" && l.label === "pill")) return;
  pillBusy = true;
  try {
    const r = await send("/logs", { day: state.day, kind: "shot", label: "pill" });
    await rememberShot(state.day, "pill");
    if (waitToEat(state.me.medication) && state.day === localDay()) {
      const t = Date.now();
      let ping = false;
      if (await notifyAllowed(false)) try { await LN().schedule({ notifications: [{ id: 5, title: "You can eat now", body: "30 minutes are up. Start with protein.", schedule: { at: new Date(t + 30 * 60000) } }] }); ping = true; } catch {}
      await savePrefs({ pillAt: { day: state.day, t, ping } });
    }
    const undo = async () => {
      try { await LN().cancel({ notifications: [{ id: 5 }] }); } catch {}
      if (state.prefs.pillAt?.day === state.day) await savePrefs({ pillAt: null });
      await forgetShot(state.day, "pill");
      await undoOf("/logs", r)();
    };
    scheduleReminders();
    tap(); saved(r, "Pill logged.", async () => { await undo(); scheduleReminders(); }); await today();
  } catch (e) { fail(e.message); } finally { pillBusy = false; }
}

// One tap on an easy protein food: no AI, no free check used.
// Honest logging (spec 16 §4): easy protein and usuals never log on one tap. A quick amount step first,
// with ½ / 1 / 1½ / 2 portions; the button is locked while saving and one id per sheet stops a double log.
function qtySheet(f, src) {
  let mult = 1;
  const cid = crypto.randomUUID?.() || `q-${Date.now()}`;
  const unit = f.serving || "1 serving";
  const panel = openSheet(`<h1>${esc(f.name)}</h1><p class="lede">How much did you have?</p>
    <div class="portions" role="radiogroup" aria-label="Portions">${PORTIONS.map(([v, l]) => `<button type="button" role="radio" data-p="${v}" aria-checked="${v === 1}" aria-label="${l} ${v === 1 ? "portion" : "portions"}"${v === 1 ? ' class="on"' : ""}>${l}</button>`).join("")}</div>
    <p class="qty-unit" id="qline" aria-live="polite"></p>
    <div class="actions"><button class="big" id="qlog"></button>${src === "usual" ? `<button class="ghost" id="qoff">Remove from usuals</button>` : ""}</div>`, "Close", { bar: true });
  panel.querySelector("#qoff")?.addEventListener("click", async () => {
    const before = state.prefs.book; closeSheet(true);
    await savePrefs({ book: hideUsual(before, f.name) }); today({ local: true });
    toast("Removed from usuals", "check", { undoneText: "Back in your usuals", undo: async () => { await savePrefs({ book: { ...state.prefs.book, [bookKey(f.name)]: before[bookKey(f.name)] } }); today({ local: true }); } });
  });
  const line = panel.querySelector("#qline"), go = panel.querySelector("#qlog");
  const paint = () => {
    const p = portionOf(f, mult), lbl = PORTIONS.find(([v]) => v === mult)[1];
    line.innerHTML = `${mult === 1 ? esc(unit) : `${lbl} × ${esc(unit)}`} · <b>${p.protein_g} g protein</b>`;
    go.textContent = `Log ${p.protein_g} g protein`;
    panel.querySelectorAll("[data-p]").forEach((b) => { const on = +b.dataset.p === mult; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
  };
  panel.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { mult = +b.dataset.p; select(); paint(); }));
  paint();
  // guard() locks the button while saving; the sheet's one client id stops a double log on retry.
  go.onclick = guard(async () => {
    const p = portionOf(f, mult);
    // Closes and shows on Today at once; the save runs behind it (his "it lags" note, Dec 16).
    logTap(p.protein_g); closeSheet(true); afterLog();
    try {
      const r = await addMealNow(p, { source: src === "usual" ? "usual" : "quick", client_id: cid });
      if (src === "usual") await savePrefs({ book: remember(state.prefs.book, f) });
      saved(r, loggedLine(f.name, p.protein_g), undoOf("/meals", [r]));
    } catch (e) { if (!e.quiet) fail(e.message); }
  });
}
const easyProtein = (f) => qtySheet(f, "easy");
// A usual opens the same amount step with its saved numbers (no AI, no free check used).
function logUsual(u) {
  if (!u) return;
  qtySheet({ name: u.name, protein_g: Math.min(300, u.protein_g), fiber_g: Math.min(100, u.fiber_g), calories: Math.min(5000, u.calories) }, "usual");
}
async function toggleUsual(name, btn) {
  const fav = !isStarred(state.prefs.book, name);
  await savePrefs({ book: starMeal(state.prefs.book, name, fav) });
  if (btn) btn.innerHTML = fav ? `${ic("star-fill", "sm swap-in")}Pinned` : `${ic("star", "sm swap-in")}Pin to usuals`;
  select(); toast(fav ? "Pinned to your usuals" : "Unpinned", fav ? "check" : "");
}

let strengthBusy = false, feelBusy = false;
async function toggleStrength(logs) {
  if (strengthBusy) return; strengthBusy = true;
  try { await toggleStrengthNow(logs); } finally { strengthBusy = false; }
}
/** Strength is a real session (spec 09 §5): a type and minutes, or an Apple Health workout. One tap never counts. */
const STR_TYPES = ["Weights", "Bodyweight", "Bands", "Class"], STR_MIN = [10, 20, 30, 45, 60];
const chips = (name, opts, cur) => `<div class="chips" role="group" aria-labelledby="${name}-l">${opts.map(([v, l]) => `<button type="button" class="chip" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join("")}</div>`;
const strengthText = (l) => [l.label, +l.amount ? `${+l.amount}${+l.amount >= 60 ? "+" : ""} min` : ""].filter(Boolean).join(", ");
async function healthStrengthToday() {
  if (!healthOn()) return null;
  try {
    const start = new Date(`${localDay()}T00:00:00`).toISOString(), end = new Date().toISOString();
    const wk = await P.Health.queryWorkouts({ startDate: start, endDate: end, limit: 20 });
    const r = healthImports({ samples: [], workouts: wk?.workouts || [], weightDays: [], strengthDays: [], seen: state.prefs.healthSeen || [] });
    return r.strength.find((x) => x.day === localDay()) || null;
  } catch { return null; }
}
async function toggleStrengthNow(logs) {
  const mine = logs.filter((l) => l.kind === "strength");
  const counted = mine.filter((l) => l.label), marked = mine.filter((l) => !l.label);
  if (counted.length) {
    // Each session has its own Remove, so taking one off never deletes the others (Codex #6).
    const panel = openSheet(`<div class="log-strength"><h1>Strength done</h1>
      <p class="muted">Each session helps keep muscle while the weight comes off.${sourceLink(GLP1_SOURCE)}</p>
      <div class="list">${counted.map((l, i) => `<div class="row-item"><span class="grow1">${esc(strengthText(l))}</span><button class="link danger" data-sdel="${i}" aria-label="Remove session: ${esc(strengthText(l))}">Remove</button></div>`).join("")}</div>
      <div class="actions"><button class="ghost" id="s-more">Log another session</button></div></div>`, "Close");
    panel.querySelectorAll("[data-sdel]").forEach((b) => (b.onclick = guard(async () => {
      try { await removeItem("/logs", counted[+b.dataset.sdel].id); closeSheet(); toast("Session removed"); today(); } catch (e) { fail(e.message); }
    })));
    panel.querySelector("#s-more").onclick = () => strengthSheet([]);
    return;
  }
  return strengthSheet(marked);
}
/** Saves a strength session; a bare "marked" tap from before is replaced by the real one. */
async function saveStrength(body, replace = []) {
  const [r] = await Promise.all([send("/logs", { day: state.day, kind: "strength", ...body }), ...replace.map((l) => removeItem("/logs", l.id).catch(() => {}))]);
  return r;
}
function strengthSheet(marked) {
  const last = state.prefs.strengthLast || {};
  const panel = openSheet(`<div class="log-strength"><h1>Log strength</h1>
    <p class="muted">${marked.length ? "You marked a session. Add what you did so it counts." : "Strength work helps keep muscle. Two sessions a week is the target."}${sourceLink(GLP1_SOURCE)}</p>
    <div id="s-health"></div>
    <label id="stype-l">Type</label>${chips("stype", STR_TYPES.map((t) => [t, t]), "")}
    <label id="smin-l">Minutes</label>${chips("smin", STR_MIN.map((m) => [m, m === 60 ? "60+" : String(m)]), last.min || "")}
    <div class="actions"><button class="big" id="s-log" disabled>Log session</button>
    <button class="ghost" id="s-guide">${ic("dumbbell", "sm")}Start a guided session</button></div></div>`, "Cancel");
  const pick = { stype: "", smin: last.min ? String(last.min) : "" };
  const btn = panel.querySelector("#s-log");
  const sync = () => { btn.disabled = !(pick.stype && pick.smin); };
  panel.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => {
    const k = c.dataset.stype !== undefined ? "stype" : "smin";
    pick[k] = c.dataset[k];
    panel.querySelectorAll(`[data-${k}]`).forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    select(); sync();
  }));
  sync();
  panel.querySelector("#s-guide").onclick = () => strengthPlayer(marked);
  const done = (r, text) => { notify("SUCCESS"); closeSheet(); saved(r, text, undoOf("/logs", r)); today(); };
  btn.onclick = guard(async () => {
    if (!(pick.stype && pick.smin)) return fail("Pick a type and minutes.");
    try {
      const r = await saveStrength({ amount: +pick.smin, label: pick.stype, source: "manual" }, marked);
      await savePrefs({ strengthLast: { min: +pick.smin } });
      done(r, `${pick.stype}, ${pick.smin} min saved`);
    } catch (e) { fail(e.message); }
  });
  if (state.day === localDay()) healthStrengthToday().then((h) => {
    const slot = panel.querySelector("#s-health");
    if (!h || !slot || !panel.isConnected) return;
    slot.innerHTML = `<div class="from-health">${ic("dumbbell")}<div><strong>Strength workout, ${h.minutes} min</strong><span class="small muted">From ${OS.health}</span></div><button class="small" id="s-use">Use this</button></div>`;
    slot.querySelector("#s-use").onclick = guard(async () => {
      try {
        // One id per Health day, so the same workout can never be counted twice.
        const r = await saveStrength({ day: h.day, amount: h.minutes, label: OS.health, source: "health", client_id: `health-s-${h.day}` }, marked);
        await savePrefs({ healthSeen: [`s:${h.day}`, ...(state.prefs.healthSeen || [])].slice(0, 200) });
        done(r, `${h.minutes} min from ${OS.health} saved`);
      } catch (e) { fail(e.message); }
    });
  });
}

/**
 * Guided strength session (spec 10 §5): five beginner moves that need no gear, 3 sets each, 45 s rest.
 * Resistance training while losing weight on a GLP-1 helps keep lean mass (e.g. Mechanick et al., 2024,
 * "Strategies for minimizing muscle loss during use of incretin-mimetic drugs", Am J Med).
 */
const MOVES = [
  { name: "Chair squat", how: "Sit back toward a chair, touch lightly, stand up through your heels.", reps: 10, easy: "Use your hands on your thighs to help you stand." },
  { name: "Wall push-up", how: "Hands on the wall at chest height. Lower your chest, then press back.", reps: 10, easy: "Step your feet closer to the wall." },
  { name: "Glute bridge", how: "On your back, knees bent. Lift your hips, squeeze, lower slowly.", reps: 12, easy: "Lift halfway and hold for a second." },
  { name: "Bird dog", how: "On hands and knees, reach one arm and the opposite leg. Switch sides.", reps: 8, unit: "each side", easy: "Move only your arms, knees stay down." },
  { name: "Plank", how: "Forearms down, body in one straight line. Breathe.", secs: 20, easy: "Keep your knees on the floor." },
];
const SETS = 3, REST = 45;
function strengthPlayer(marked = []) {
  const panel = openSheet(`<div class="pl"></div>`, "Close");
  panel.classList.add("player");
  awake(true); // the screen stays on during a guided session
  const el = panel.querySelector(".pl"), started = Date.now();
  const st = { move: 0, set: 0, phase: "work", easier: false, restEnd: 0, warned: false, timer: null, did: new Set() };
  const mins = () => Math.max(1, Math.round((Date.now() - started) / 60000));
  const stop = () => { clearInterval(st.timer); st.timer = null; };
  const segs = () => `<div class="segs" aria-hidden="true">${MOVES.map((_, i) => `<i class="${i < st.move ? "on" : i === st.move && st.phase !== "end" ? "now" : ""}"></i>`).join("")}</div>`;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function next() {
    if (st.set + 1 < SETS) st.set++;
    else if (st.move + 1 < MOVES.length) { st.move++; st.set = 0; st.easier = false; }
    else return end();
    st.phase = "work"; draw();
  }
  function end() { stop(); st.phase = "end"; draw(); }
  function tick() {
    if (!panel.isConnected) return stop();
    const left = Math.max(0, Math.ceil((st.restEnd - Date.now()) / 1000));
    const n = el.querySelector(".rest"); if (n) n.textContent = fmt(left);
    if (left <= 3 && !st.warned) { st.warned = true; tap(); }
    if (left <= 0) { stop(); notify("SUCCESS"); next(); }
  }
  function rest() {
    st.phase = "rest"; st.restEnd = Date.now() + REST * 1000; st.warned = false; draw();
    stop(); st.timer = setInterval(tick, 250);
  }
  function draw() {
    const m = MOVES[st.move];
    if (st.phase === "end") {
      const movesDone = st.did.size;
      if (!movesDone) { closeSheet(); return; } // finished before any set: nothing to log
      el.innerHTML = `${segs()}<p class="eyebrow">Session done</p><h1 id="sheet-title">Nice work</h1>
        <div class="summary-card"><p><b>${movesDone} of ${MOVES.length}</b> moves</p><p><b>${mins()} min</b> of strength</p></div>
        <button class="big" id="p-log">Log session</button>`;
      el.querySelector("#p-log").onclick = guard(async () => {
        try {
          const r = await saveStrength({ amount: mins(), label: "Guided", source: "guided" }, marked);
          notify("SUCCESS"); closeSheet(); saved(r, `Guided session, ${mins()} min saved`, undoOf("/logs", r)); today();
        } catch (e) { fail(e.message); }
      });
      return;
    }
    const target = m.secs ? `${m.secs}<small>sec</small>` : `${m.reps}<small>reps${m.unit ? ` ${m.unit}` : ""}</small>`;
    el.innerHTML = `${segs()}<p class="eyebrow">Move ${st.move + 1} of ${MOVES.length}</p><h1 id="sheet-title">${esc(m.name)}</h1>
      <p class="how">${esc(st.easier ? m.easy : m.how)}</p>
      ${st.phase === "rest" ? `<p class="small muted center">Rest</p><div class="rest" role="timer" aria-live="off">${fmt(REST)}</div>
        <div class="rest-adj"><button class="small ghost" id="p-minus" aria-label="15 seconds less">−15 s</button><button class="small ghost" id="p-plus" aria-label="15 seconds more">+15 s</button></div>
        <button class="ghost" id="p-skip">Skip rest</button>`
      : `<div class="target">${target}</div><p class="setline">Set ${st.set + 1} of ${SETS}</p>
        <button class="big" id="p-done">Done set</button>`}
      <div class="links"><button class="link" id="p-easy">${st.easier ? "Regular version" : "Easier version"}</button><button class="link" id="p-end">Finish early</button></div>`;
    panel.setAttribute("aria-labelledby", "sheet-title");
    el.querySelector("#p-done")?.addEventListener("click", () => {
      select(); st.did.add(st.move);
      if (st.set + 1 < SETS || st.move + 1 < MOVES.length) rest(); else { st.move = MOVES.length; end(); }
    });
    el.querySelector("#p-skip")?.addEventListener("click", () => { stop(); next(); });
    el.querySelector("#p-minus")?.addEventListener("click", () => { st.restEnd = Math.max(Date.now() + 1000, st.restEnd - 15000); st.warned = false; tick(); });
    el.querySelector("#p-plus")?.addEventListener("click", () => { st.restEnd += 15000; st.warned = false; tick(); });
    el.querySelector("#p-easy").onclick = () => { st.easier = !st.easier; select(); draw(); if (st.phase === "rest") tick(); };
    el.querySelector("#p-end").onclick = () => end();
  }
  draw();
}

function weighIn(edit) {
  // Codex C6: from Progress' weigh-in list, edit = one day's weigh-in ({ day, lb, waist, ids }) to fix or delete.
  if (edit && !edit.ids?.length) edit = null;
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const forDay = edit ? edit.day : state.tab === "today" ? state.day : localDay();
  const title = edit ? `Weigh-in, ${esc(shortDate(edit.day))}` : `Weigh in${forDay !== localDay() ? ` for ${esc(dayTitle(forDay).toLowerCase() === "yesterday" ? "yesterday" : dayTitle(forDay))}` : ""}`;
  const wMin = WU() === "kg" ? 38 : 15, wMax = WU() === "kg" ? 229 : 90;
  const panel = openSheet(`<h1>${title}</h1>
    <p class="muted">${edit ? "Fix a number, or delete this weigh-in." : "Same time, same scale. The trend matters more than one day."}</p>
    <div class="row"><div><label for="lb">Weight (${WU()})</label><input id="lb" type="number" inputmode="decimal" step="any" value="${edit ? W(edit.lb) : ws ? W(ws.latest) : ""}"></div>
    <div><label for="waist">Waist (${LU()}, optional)</label><input id="waist" type="number" inputmode="decimal" step="any" min="${wMin}" max="${wMax}" value="${edit?.waist != null ? L(edit.waist) : ""}"></div></div>
    <div class="actions"><button class="big" id="save">${edit ? "Save changes" : "Save"}</button>${edit ? `<button class="danger" id="wdel">${ic("trash", "sm")}Delete this weigh-in</button>` : ""}</div>`, "Cancel");
  panel.querySelector("#lb").focus();
  const wipe = async (ids) => { for (const id of ids) await removeItem("/logs", id).catch((e) => { if (e.status !== 404) throw e; }); };
  panel.querySelector("#wdel")?.addEventListener("click", guard(async () => {
    const del = panel.querySelector("#wdel");
    if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.innerHTML = `${ic("trash", "sm")}Tap again to delete`; return; }
    try { await wipe(edit.ids); await loadMe().catch(() => {}); closeSheet(); toast("Weigh-in deleted", "check"); render(); } catch (e) { fail(e.message); }
  }));
  panel.querySelector("#save").onclick = guard(async () => {
    const lb = wIn(panel.querySelector("#lb").value), wv = panel.querySelector("#waist").value.trim(), waist = wv === "" ? 0 : lIn(wv);
    if (!(lb >= 70 && lb <= 700)) return fieldErr(panel.querySelector("#lb"), wBad());
    if (wv !== "" && !(waist >= 15 && waist <= 90)) return fieldErr(panel.querySelector("#waist"), `Enter a waist between ${wMin} and ${wMax} ${LU()}.`);
    try {
      const [r] = await Promise.all([send("/logs", { day: forDay, kind: "weight", amount: Math.round(lb * 10) / 10 }),
        waist >= 15 && waist <= 90 ? send("/logs", { day: forDay, kind: "waist", amount: Math.round(waist * 10) / 10 }) : null]);
      if (edit) { await wipe(edit.ids); await loadMe().catch(() => {}); closeSheet(); tap(); toast("Saved", "check"); render(); return; }
      healthSaveWeight(lb);
      await loadMe().catch(() => {});
      closeSheet(); tap();
      const now = weightStats(myWeights(), state.prefs.goalWeight);
      saved(r, now && now.count > 1 && now.lost > 0 ? `Saved. Down ${W(now.lost)} ${WU()} since you started.` : "Saved", undoOf("/logs", r));
      render();
    } catch (e) { fail(e.message); }
  });
}

// One line under each milestone's name in its sheet.
const MILESTONE_LINE = {
  "first-meal": "Your first meal is in. Every one after this makes your numbers more useful.",
  "first-shot": `Your first dose is logged. ${BRAND} now tracks your week and suggests the next site.`,
  "protein-1": "You reached your protein goal for the first time.",
  "streak-3": "Three days in a row at your protein goal.",
  "streak-7": "Seven days in a row at your protein goal.",
  "strong-2": "Two strength sessions in one week.",
  "water-5": "Five days at your water goal.",
  "weigh-4": "Four weigh-ins. Your trend line is taking shape on Progress.",
};
const milestoneIcon = (id, icon) => (id === "first-shot" && pill() ? "pill" : icon);

// A new milestone gets one quiet sheet, at most once a day, never for a returning user's history.
async function celebrate(hist, t, mealsToday) {
  const days = hist.days.map((d) => (d.day === localDay() ? { ...d, protein_g: Math.max(d.protein_g, t.protein_g), strength: Math.max(d.strength || 0, t.strength), shot: d.shot || t.shot } : d));
  const goalDays = mergeGoalDays(state.prefs.goalDays, days, hist.goals.protein);
  if (goalDays.join() !== (state.prefs.goalDays || []).join()) await savePrefs({ goalDays });
  const got = earnedBadges({ days, goals: hist.goals, weights: myWeights().length, meals: mealsToday });
  const seen = new Set([...(state.prefs.badges || []), ...Object.keys(state.prefs.earned || {})]); // earned on another phone counts as seen
  const fresh = got.filter((b) => !seen.has(b));
  if (!fresh.length) return;
  await savePrefs({ badges: [...seen, ...fresh], earned: { ...(state.prefs.earned || {}), ...Object.fromEntries(fresh.map((b, i) => [b, DEMO ? addDays("2026-11-02", i * 6) : localDay()])) } });
  if (!seen.size && fresh.length > 1) return; // returning user on a new phone: no flood
  if (state.prefs.milestoneDay === localDay()) return;
  await savePrefs({ milestoneDay: localDay(), pendingMilestone: fresh[fresh.length - 1] });
}
// A milestone never jumps in front of a tap. It waits until Today is calm: no sheet open,
// none closed in the last few seconds, and no touch while it waits.
function showMilestoneWhenCalm() {
  const id0 = state.prefs?.pendingMilestone; if (!id0) return;
  setTimeout(() => {
    if (!calmOnToday() || state.prefs.pendingMilestone !== id0) return; // try again on the next calm visit to Today
    const b = BADGES.find(([x]) => x === id0);
    savePrefs({ pendingMilestone: null });
    if (!b || (id0 === "first-meal" && state.prefs.firstWinShown)) return; // the Pro sheet already opened on that win (item 7)
    const [id, name, , icon] = b;
    notify("SUCCESS");
    openSheet(`<div class="center">${anchor(milestoneIcon(id, icon))}<h1>${esc(name)}</h1><p class="muted">${esc(MILESTONE_LINE[id] || "")}</p></div>`, "Done");
  }, 1200);
}

// The feeling control: Queasy and Low appetite log a mild symptom; Good clears both.
// Fine / Queasy / Rough. Rough logs "no appetite" and "fatigue" at level 1. Queasy or Rough = gentle mode for the day.
// A tap that lands while one is still saving is kept (last tap wins) and runs right after.
let feelNext = null; // { f } while a tap waits; f null = take the answer back
async function setFeeling(f, was) {
  if (feelBusy) { feelNext = { f }; document.querySelectorAll(".checkin .seg button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.f === f))); return; }
  feelBusy = true;
  try {
    await setFeelingNow(f, was);
    while (feelNext) { const n = feelNext.f; feelNext = null; if (n !== (state.prefs.checkin?.f ?? null)) await setFeelingNow(n); }
  } finally { feelBusy = false; feelNext = null; }
}
/** The check-in replaces only the entries it made itself; symptoms logged another way (or earlier, worse) stay for the doctor report. */
async function setFeelingNow(f, was) {
  const day = state.day, before = state.prefs.checkin, beforeGentle = state.prefs.gentleBefore;
  const prev = before?.day === day ? before.ids || [] : [];
  select();
  // Show it now (his Dec 16 note: the tap took "like a minute"): the choice and gentle mode come from the phone,
  // then the old entries are removed and the new ones saved in the background, all at once.
  await savePrefs({ checkin: { day, f, ids: prev }, ...(f && f !== "fine" ? { gentleBefore: true } : {}) });
  // Taking the answer back: its own entries leave the screen now, or the day would still read as queasy until the server answers.
  if (!f && prev.length && state.data?.day === day) {
    const logs = state.data.logs.filter((l) => !prev.includes(String(l.id)));
    state.data = { ...state.data, logs, totals: dayTotals(state.data.meals, logs) };
  }
  today({ local: true });
  try {
    // Remove by the saved ids, not via state.data.logs: a quick second tap can land before Today
    // reloads, and the first tap's entries would then be missed and left behind. 404 = already gone.
    const labels = f === "nausea" ? ["nausea"] : f === "rough" ? ["no appetite", "fatigue"] : [];
    const [, made] = await Promise.all([
      Promise.all(prev.map((id) => removeItem("/logs", id).catch((e) => { if (e.status !== 404) throw e; }))),
      Promise.all(labels.map((label) => send("/logs", { day, kind: "symptom", label, amount: 1, source: "manual" }))),
    ]);
    const ids = made.filter((r) => r?.id != null).map((r) => String(r.id));
    if (state.data?.day === day) {
      const logs = state.data.logs.filter((l) => !prev.includes(String(l.id)))
        .concat(made.map((r, i) => ({ ...(r || {}), day, kind: "symptom", label: labels[i], amount: 1, source: "manual" })));
      state.data = { ...state.data, logs, totals: dayTotals(state.data.meals, logs) };
    }
    if (state.prefs.checkin?.day === day && state.prefs.checkin.f === f) await savePrefs({ checkin: { day, f, ids } });
    if (state.day === day) today({ local: true });
  } catch (e) {
    // Put back what was there, say so, and reload the day so the screen matches the server.
    await savePrefs({ checkin: before, gentleBefore: beforeGentle });
    fail(e.message); today();
  }
}

function widgetSheet() {
  const panel = openSheet(`<div class="anchor">${ic("today")}</div><h1>Add the ${BRAND} widget</h1>
    <div class="plan"><div><b>1</b><p>Touch and hold an empty area of your Home Screen</p></div>
    <div><b>2</b><p>Tap Edit, then Add Widget</p></div>
    <div><b>3</b><p>Search for ${BRAND} and pick a size</p></div></div>
    <button class="big" id="w-done">Done, I added it</button>`, "Not now");
  panel.querySelector("#w-done").onclick = async () => { await savePrefs({ setup: { ...state.prefs.setup, widget: true } }); closeSheet(); tap(); today(); };
}

async function shotSheet(edit = null) {
  if (!edit?.label && edit?.id == null) edit = null; // a click event is not a shot
  const shots = await myShots();
  const last = parseShot(shots[0]?.label), cur = edit ? parseShot(edit.label) : null;
  // Item 26: the dose is an optional number of milligrams, filled with the last one logged (never a suggestion).
  // Editing a logged shot (Codex C3) fills in that shot's own site and dose instead.
  const lastMg = parseMg(edit ? cur.dose : last.dose);
  const chips = doseStrengths(state.me?.medication), typedOther = lastMg != null && !chips.includes(lastMg), steps = doseSteps(shots);
  let site = edit ? (cur.site || nextSite(shots)) : nextSite(shots);
  // The day is always in view, so a shot taken on Sunday is never saved as today's.
  let when = state.day;
  const lastDay = when < addDays(localDay(), -6) ? when : localDay(), dayPick = Array.from({ length: 7 }, (_, i) => addDays(lastDay, i - 6));
  const taken = new Set(shots.map((x) => x.day)); taken.delete(when); // one shot a day: a day that has one is changed in Recent shots
  const panel = openSheet(`<h1>${edit ? `Your shot, ${esc(dayTitle(edit.day))}` : shots.length ? "Log your shot" : "Log your last shot"}</h1>${edit ? "" : `<div class="nu-dose-h"><b>When</b><span class="small muted" id="when-l">${esc(dayTitle(when))}</span></div>
    <div class="nu-doses when" role="radiogroup" aria-label="Day of the shot">${dayPick.map((d) => `<button type="button" role="radio" aria-checked="${d === when}" aria-label="${esc(dayTitle(d))}${taken.has(d) ? ", already logged" : ""}"${taken.has(d) ? " disabled" : ""} data-when="${d}"><small>${new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short" })}</small>${+d.slice(8)}</button>`).join("")}</div>`}<p class="muted">${edit ? "Change where it went or the dose, or delete it if it was logged by mistake." : last.site ? "Pick where it went. Your last spot is marked so you can rotate." : "Pick where it went. Next time, this spot is marked so you can rotate."}</p>
    ${!edit && when === localDay() && shots[0] && addDays(localDay(), -14) >= shots[0].day ? `<p class="small muted">Older than a week? Pick that day in the calendar on Today first.</p>` : ""}
    <p class="small muted sites-note">Left and right mean your own left and right.</p>
    <div class="sites" role="radiogroup" aria-label="Injection site">${SITES.map((s) => `<button type="button" class="site ${s === last.site ? "last" : ""}" role="radio" aria-checked="false" data-site="${s}">${s}<small>${s === last.site ? "Last shot" : ""}</small></button>`).join("")}</div>
    <div class="nu-dose-h"><b id="dose-l">Dose</b><span class="small muted">${edit ? "Optional" : lastMg ? "Same as last time" : "Optional"}</span></div>
    ${chips.length ? `<div class="nu-doses" role="radiogroup" aria-label="Pen strength">${chips.map((d) => `<button type="button" role="radio" aria-checked="${d === lastMg}" data-mg="${d}">${d}<small>mg</small></button>`).join("")}</div>
    <p class="other-dose"${typedOther ? " hidden" : ""}><button type="button" class="link small" id="other-dose">Other dose</button></p>` : ""}
    <div class="dose-in"${chips.length && !typedOther ? " hidden" : ""}><label for="dose" class="vh">Dose in mg</label><input id="dose" inputmode="decimal" autocomplete="off" maxlength="6" value="${lastMg ?? ""}" aria-describedby="dosehelp"><span aria-hidden="true">mg</span></div>
    <p class="small muted" id="dosehelp">Log the dose your prescriber gave you. ${BRAND} never works out doses or units.</p>
    ${steps.length && !edit ? `<section class="nu-hist"><b>Your doses</b><ol>${steps.map((st, i) => `<li${i === steps.length - 1 ? ' class="on"' : ""}><i></i><span><strong>${st.mg} mg</strong>${i === steps.length - 1 && steps.length > 1 ? "Since" : ""} ${esc(shortDate(st.from))} · ${st.count} ${st.count === 1 ? "shot" : "shots"}</span></li>`).join("")}</ol>
      <p class="small muted">Step-ups also show in your doctor summary.</p></section>` : ""}
    <div class="actions"><button class="big" id="save">${edit ? "Save changes" : "Log shot"}</button>${edit ? `<button class="ghost danger" id="delshot">Delete this shot</button>` : ""}</div>`, "Cancel");
  const pick = (s) => { site = s; panel.querySelectorAll(".site").forEach((g) => { const on = g.dataset.site === s; g.setAttribute("aria-checked", String(on)); g.querySelector("small").textContent = on ? "This shot" : (g.classList.contains("last") ? "Last shot" : ""); }); };
  panel.querySelectorAll(".site").forEach((g) => { g.onclick = () => { select(); pick(g.dataset.site); }; });
  pick(site);
  panel.querySelectorAll("[data-when]").forEach((b) => { b.onclick = () => { select(); when = b.dataset.when; panel.querySelectorAll("[data-when]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); panel.querySelector("#when-l").textContent = dayTitle(when); }; });
  // Dose chips write into the mg field; tapping the picked chip again clears it (the dose stays optional).
  const doseIn = panel.querySelector("#dose"), markChips = () => panel.querySelectorAll(".nu-doses [data-mg]").forEach((b) => b.setAttribute("aria-checked", String(parseMg(doseIn.value) === Number(b.dataset.mg))));
  panel.querySelectorAll(".nu-doses [data-mg]").forEach((b) => { b.onclick = () => { select(); doseIn.value = b.getAttribute("aria-checked") === "true" ? "" : b.dataset.mg; markChips(); }; });
  doseIn.addEventListener("input", markChips);
  panel.querySelector("#other-dose")?.addEventListener("click", () => { panel.querySelector(".dose-in").hidden = false; panel.querySelector(".other-dose").hidden = true; doseIn.focus(); });
  panel.querySelector("#save").onclick = guard(async () => {
    try {
      const typed = panel.querySelector("#dose").value, mg = parseMg(typed);
      if (typed.trim() && mg == null) { fail("Type the dose in mg, like 2.5, or leave it empty."); panel.querySelector("#dose").focus(); return; }
      const label = shotLabel(mg ? `${mg} mg` : "", site);
      if (edit) return await changeShot(edit, label);
      const r = await send("/logs", { day: when, kind: "shot", label });
      await rememberShot(when, label);
      const day = when;
      closeSheet(); tap(); saved(r, day === state.day ? "Shot logged" : `Shot logged for ${shortDate(day)}`, async () => { await forgetShot(day, label); await undoOf("/logs", r)(); state.me = await api("/me").catch(() => state.me); scheduleReminders(); });
      state.me = await api("/me").catch(() => state.me);
      scheduleReminders(); today();
      // Item 23: the first shot on a higher dose offers reminders that follow it, once for that step.
      const up = doseStepUp(await myShots());
      if (up && up.count === 1 && up.last === day && state.prefs.stepSeen !== up.key) setTimeout(() => { if ($("#sheet").hidden) stepUpSheet(up); }, 350);
    } catch (e) { fail(e.message); }
  });
  panel.querySelector("#delshot")?.addEventListener("click", guard(async () => {
    try {
      await removeItem("/logs", edit.id); await forgetShot(edit.day, edit.label);
      closeSheet(); tap();
      toast("Shot deleted", "check", { swap: true, undoneText: "Shot back", undo: async () => { await send("/logs", { day: edit.day, kind: "shot", label: edit.label }); await rememberShot(edit.day, edit.label); await afterShotChange(); } });
      await afterShotChange();
    } catch (e) { fail(e.message); }
  }));
}
/** Codex C3: a changed shot is saved as the new one first, then the old one goes, so a failure never loses it. */
async function changeShot(edit, label) {
  if (label === edit.label) { closeSheet(); return; }
  await send("/logs", { day: edit.day, kind: "shot", label });
  await removeItem("/logs", edit.id).catch(() => {});
  await forgetShot(edit.day, edit.label); await rememberShot(edit.day, label);
  closeSheet(); tap(); toast("Shot updated", "check", { swap: true });
  await afterShotChange();
}
async function afterShotChange() {
  state.me = await api("/me").catch(() => state.me);
  scheduleReminders(); render();
}


// A meal the AI just read lands in Meals with a short crossfade, once (spec 17 §4).
const mealRow = (m) => `<div class="meal${state.revealId != null && String(m.id) === String(state.revealId) ? " revealed" : ""}"><div><div class="n">${esc(m.name)}</div>
  <div class="m"><b>${state.prefs?.ranges?.[m.id] ? `${state.prefs.ranges[m.id][0]} to ${state.prefs.ranges[m.id][1]}` : Math.round(m.protein_g)} g protein</b> · ${Math.round(m.fiber_g)} g fiber · ${m.calories} cal${String(m.id).startsWith("local-") ? ` · <span class="waiting">Syncing</span>` : ""}</div>
  ${sourceLabel(m.source) ? `<span class="source">${esc(sourceLabel(m.source))}</span>` : ""}
  ${m.tip ? `<div class="tip">${esc(m.tip)}${sourceLink(m.sources)}</div>` : ""}</div><button class="link small" data-meal="${esc(m.id)}" aria-label="Edit ${esc(m.name)}">Edit</button></div>`;

async function addLog(body, msg) {
  try { const r = await send("/logs", { day: state.day, ...body }); tap(); saved(r, msg); today(); } catch (e) { if (!e.quiet) fail(e.message); }
}
// Optimistic logs (Dec 16, his "it lags" note): the screen changes on the tap from what's on the phone,
// the save runs in the background, and a failure puts things back with the usual error.
/** An easy protein or usual: on Today at once, saved in the background, taken back with an error if the save fails. */
async function addMealNow(quick, extra) {
  const day = state.day, temp = { id: `pending-m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, day, ...quick, tip: "", source: extra.source };
  pendingMeals.set(temp.id, temp);
  if (state.data?.day === day) { const meals = [...state.data.meals, temp]; state.data = { ...state.data, meals, totals: dayTotals(meals, state.data.logs) }; today({ local: true }); }
  try {
    const r = await send("/meals", { day, quick, ...extra });
    if (!r?.local) mealLogged(extra.source); // kept on the phone for now: counted when sync() sends it
    pendingMeals.delete(temp.id); firstMealWin(quick?.protein_g);
    if (state.data?.day === day) { const meals = state.data.meals.map((m) => (m.id === temp.id ? { ...temp, ...(r || {}), id: r?.id ?? temp.id } : m)); state.data = { ...state.data, meals, totals: dayTotals(meals, state.data.logs) }; }
    if (state.day === day) today({ local: true });
    return r;
  } catch (e) {
    pendingMeals.delete(temp.id);
    if (state.data?.day === day) { const meals = state.data.meals.filter((m) => m.id !== temp.id); state.data = { ...state.data, meals, totals: dayTotals(meals, state.data.logs) }; }
    if (state.day === day) today({ local: true });
    throw e;
  }
}
function setDayLogs(logs) { if (state.data) state.data = { ...state.data, logs, totals: dayTotals(state.data.meals, logs) }; }
async function addLogNow(body, onSaved) {
  const day = state.day, temp = { id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, day, source: "manual", ...body };
  pendingLogs.set(temp.id, temp);
  if (state.data?.day === day) { setDayLogs([...state.data.logs, temp]); tap(); today({ local: true }); }
  try {
    const r = await send("/logs", { day, ...body });
    pendingLogs.delete(temp.id);
    if (pendingGone.delete(temp.id)) { if (r?.id != null) { const rid = String(r.id); goneLogs.add(rid); await removeItem("/logs", r.id).catch(() => {}); goneLogs.delete(rid); } return; }
    if (state.data?.day === day) setDayLogs(state.data.logs.map((l) => (l.id === temp.id ? { ...temp, ...(r || {}), id: r?.id ?? temp.id } : l)));
    onSaved?.(r);
    if (state.day === day) today({ local: true });
  } catch (e) {
    pendingLogs.delete(temp.id); pendingGone.delete(temp.id);
    if (state.data?.day === day) setDayLogs(state.data.logs.filter((l) => l.id !== temp.id));
    if (!e.quiet) fail(e.message);
    if (state.day === day) today({ local: true });
  }
}
async function removeLogs(list) {
  const day = state.day, gone = new Set(list.map((l) => String(l.id)));
  const before = state.data?.day === day ? state.data.logs : null;
  if (before) { setDayLogs(before.filter((l) => !gone.has(String(l.id)))); today({ local: true }); }
  const real = list.map((l) => String(l.id)).filter((id) => !id.startsWith("pending-"));
  real.forEach((id) => goneLogs.add(id));
  try {
    await Promise.all(list.map((l) => (String(l.id).startsWith("pending-") ? pendingGone.add(String(l.id)) : removeItem("/logs", l.id).catch((e) => { if (e.status !== 404) throw e; }))));
    real.forEach((id) => goneLogs.delete(id));
  } catch (e) { real.forEach((id) => goneLogs.delete(id)); fail(e.message); today(); }
}
async function rateSymptom(name) {
  const logs = state.data.logs.filter((l) => l.kind === "symptom" && l.label === name);
  const next = nextLevel(state.data.totals.symptoms[name] || 0);
  // Paint first, save behind (same as water and the mood check).
  await Promise.all([logs.length ? removeLogs(logs) : null, next ? addLogNow({ kind: "symptom", label: name, amount: next }) : (tap(), null)]);
}

// Apple 5.1.2(i): say who gets the food data and ask first. Asked once per account; changeable in Me.
// The server keeps the same answer so it can refuse AI work without consent (audit #1/#2). An older server without
// /consent answers 404: the phone's own gate still holds, so that is ignored.
// A failed send is kept and retried at the next start, so turning AI off is never silently lost (Codex C2).
// AI_VER is the wording people said yes to. 2 = Dec 23 2026, after Apple's review of 1.0 (guidelines 5.1.1(i), 5.1.2(i)): the
// sheet names who gets the data and everything that can be sent. A yes to an older wording doesn't count: they are asked again.
const AI_VER = 2;
const aiAllowed = () => !!state.prefs.aiOk && state.prefs.aiVer === AI_VER;
/** A yes counts only once the server has it, because the server refuses AI without one. */
async function allowAi() {
  try { await api("/consent", { body: { ai: true, version: AI_VER } }); }
  catch (e) { if (e.status !== 404) return false; }
  await savePrefs({ aiOk: true, aiVer: AI_VER, consentPending: null });
  return true;
}
async function syncConsent(on) {
  try { await api("/consent", { body: { ai: !!on, ...(on ? { version: AI_VER } : {}) } }); if (state.prefs.consentPending != null) await savePrefs({ consentPending: null }); return true; }
  catch (e) { if (e.status === 404) return true; if (!e.gone) await savePrefs({ consentPending: !!on }); return false; } // gone: this person logged out, so the choice isn't the next person's
}
// What the AI sees, as a list people can skim (audit U14). The privacy policy says the same.
// By feature, so each line is exactly what that feature sends (lib/ai.ts on the server). Change it there, here and in AI_VER together.
const AI_SENT = [["Meal checks", "the photo or words you choose. For a label, only the photo"],
  ["Coach", "your message and recent Coach messages, first name, medicine name, goals, today's meals, your plan for the day, protein and number of meals for the last 7 days, food preferences and your note"],
  ["Meal ideas", "protein and fiber left today, today's side effects, your plan for the day, food preferences, your note and what you type"],
  ["Monday note", "for each day of your week: number of meals, protein, fiber, water, side effects, strength sessions and if it was a shot day. Also goals, medicine name, food preferences and your note"]];
const AI_NEVER = ["Your email, password and last name", "Your weight and dose amounts", `Your progress photos and ${OS.health} data`];
const aiWhatList = () => `<p class="consent-lede">AI features send the data below to <b>Anthropic</b>, the company that makes Claude, the AI ${BRAND} uses. No other AI company gets it.</p>
  <section class="consent-group"><h2>What is sent</h2><ul>${AI_SENT.map(([k, t]) => `<li>${ic("check", "sm")}<span><b>${k}:</b> ${t}</span></li>`).join("")}</ul></section>
  <section class="consent-group"><h2>Never sent, unless you type it</h2><ul>${AI_NEVER.map((t) => `<li>${ic("x", "sm")}<span>${t}</span></li>`).join("")}</ul></section>
  <p class="small muted">Anthropic does not use your data to train its AI. It keeps what ${BRAND} sends, and its answers, for 30 days, then deletes them. It can keep them longer (up to 2 years) if its safety systems flag them, or if the law requires it. ${BRAND} does not keep your photos.</p>`;
function aiConsent(onSearch) {
  if (aiAllowed()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false; const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const panel = openSheet(`<div class="center consent-icon">${anchor("lock")}</div><h1>Share data with Anthropic's AI?</h1>
      ${aiWhatList()}
      <p class="small muted">Nothing is sent unless you tap Allow. You can turn it off anytime in You, then AI and privacy. Without AI you can still log with easy protein, your usuals, barcodes and food search. <a href="${CFG.site}/privacy" target="_blank">Privacy Policy</a></p>
      <p class="err" id="aierr" role="alert"></p>
      <div class="actions"><button class="big" id="aiyes">Allow AI</button><button class="ghost" id="ainum">${ic("search", "sm")}Search foods instead</button></div>`, "Don't allow");
    const yes = panel.querySelector("#aiyes");
    yes.onclick = async () => {
      if (yes.disabled) return;
      yes.disabled = true; panel.querySelector("#aierr").textContent = "";
      const ok = await allowAi().catch(() => false);
      if (done) return; // closed while it saved: the yes is kept, but nothing is sent for them now
      if (!ok) { yes.disabled = false; panel.querySelector("#aierr").textContent = "Your answer wasn't saved, so nothing was sent. Check your connection and try again."; panel.querySelector("#aierr").scrollIntoView({ block: "center" }); return; }
      closeSheet(); finish(true);
    };
    panel.querySelector("#ainum").onclick = () => { finish(false); closeSheet(); if (onSearch) onSearch(); else setTimeout(foodSearch, 300); };
    panel.querySelector("[data-close]")?.addEventListener("click", () => finish(false));
    const obs = new MutationObserver(() => { if ($("#sheet").hidden) { obs.disconnect(); finish(false); } });
    obs.observe($("#sheet"), { attributes: true, attributeFilter: ["hidden"] });
  });
}

const working = (msg) => `<div class="working center"><div class="spinner"></div><p class="muted">${esc(msg)}</p></div>`;
// Spec 17 §4 (photo): the working sheet shows the result's shape while the AI reads; the shimmer starts after 250 ms.
const reading = (msg) => `<div class="working"><p class="muted">${ic("sparkle", "sm")} ${esc(msg)}…</p><div class="reading-block" aria-hidden="true"><span class="sk"></span><span class="sk"></span><span class="sk short"></span></div></div>`;
const listRow = (id, icon, label) => `<button id="${id}">${ic(icon)}<span class="grow1">${label}</span>${ic("chevron-right", "chev")}</button>`;

// Photo → shrink to 1024px JPEG on the phone → server → AI.
// Every AI action carries the AI tag (spec 16 §3). Barcode and food search carry none. Reading a label photo
// uses the AI to copy the printed numbers, so it carries the tag too.
const AI_TAG = `<span class="ai-tag">AI</span>`;
const logRow = (id, icon, label, ai) => `<button id="${id}">${ic(icon)}<span class="grow1">${label}</span>${ai ? AI_TAG : ""}${ai && !state.me?.access?.allowed ? `<span class="pro-word">Pro</span>` : ""}${ic("chevron-right", "chev")}</button>`;
async function snapMeal() {
  // Without Pro the AI ways sit together under one "With AI, Pro" heading and the free ways under "Free", so a row never
  // carries two marks (Design 71). With Pro, or free checks left, it stays one list. "Pro" stays in each row for VoiceOver.
  const locked = !state.me?.access?.allowed;
  const again = usuals(state.prefs.book);
  const panel = openSheet(`<h1>Log a meal</h1>
    ${again.length ? `<section class="easy usual again" aria-labelledby="again-h"><p class="log-h" id="again-h">Eat again</p><div class="scroller">${usualTiles(again)}</div></section>` : ""}
    ${locked ? `<p class="log-h">With AI<span>Pro</span></p><div class="list log-pro">${logRow("cam", "camera", "Take a photo", true)}${logRow("lib", "photos", "Choose from library", true)}${logRow("desc", "message", "Describe a meal", true)}${logRow("lab", "file", "Scan a label", true)}</div>
    <p class="log-h">Free</p><div class="list">${logRow("find", "search", "Search foods")}${logRow("bar", "barcode", "Scan a barcode")}</div>` : `<div class="list">${logRow("cam", "camera", "Take a photo", true)}${logRow("lib", "photos", "Choose from library", true)}${logRow("desc", "message", "Describe a meal", true)}${logRow("bar", "barcode", "Scan a barcode")}${logRow("find", "search", "Search foods")}${logRow("lab", "file", "Scan a label", true)}</div>`}
    <p class="muted log-foot">AI gives an estimate. You can change any amount after.</p>`, "Close", { bar: true });
  panel.querySelectorAll("[data-usual]").forEach((b) => { b.onclick = () => { closeSheet(); setTimeout(() => logUsual(again[+b.dataset.usual]), 300); }; });
  const gated = (fn) => async () => { closeSheet(); if (!state.me.access.allowed) return showPaywall(false, 2, limitWhy("/meals")); if (await aiConsent()) fn(); };
  const photo = (src) => async () => {
    const b64 = native ? await pickImage(src) : await pickFileInBrowser().catch(() => null);
    if (b64) await sendMeal({ image: b64, ...(src === "photos" ? { library: true } : {}) }, "Reading your photo");
  };
  panel.querySelector("#cam").onclick = gated(photo("camera"));
  panel.querySelector("#lib").onclick = gated(photo("photos"));
  panel.querySelector("#bar").onclick = () => { closeSheet(); scanFood(); };
  panel.querySelector("#lab").onclick = () => { closeSheet(); setTimeout(() => scanLabel(), 300); };
  panel.querySelector("#find").onclick = () => { closeSheet(); setTimeout(foodSearch, 300); };
  // "Describe a meal" opens its own box and shows the estimate before anything is logged (real-iPhone pass
  // Dec 17, finding 8: it used to open plain Coach chat and log with no preview). Coach still logs by talking.
  panel.querySelector("#desc").onclick = () => { closeSheet(); setTimeout(() => typeMeal(), 300); };
}

// Item 29: typed food search (USDA FoodData Central branded foods, through the server). Free: no AI, no check
// used. A result opens the same sheet as a scanned barcode (amounts in g, oz, ml, cup or servings).
/** `pick` (row 33): choosing a food for a meal already logged. It starts from the new name and hands the food back; nothing is logged. */
async function foodSearch(pick) {
  if (!pick?.panel) pick = null; // also used as a click handler
  const html = `<h1>Search foods</h1>
    <label class="search-in">${ic("search", "sm")}<input id="fq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" maxlength="80" placeholder="Food, brand or barcode" aria-label="Search foods"></label>
    <div id="fres" aria-live="polite"></div>
    <p class="small muted center">Everyday and packaged foods from USDA FoodData Central. Not AI. ${pick ? "Pick the closest one." : "For a home-cooked meal, describe it instead."}</p>`;
  const panel = pick ? sheetView(pick.panel, html, "Back", pick.back) : openSheet(html, "Cancel");
  const inp = panel.querySelector("#fq"), out = panel.querySelector("#fres");
  let seq = 0, wait = null, found = [];
  const none = (h, t, why) => { out.innerHTML = `<div class="empty small"><b>${h}</b><span>${t}</span></div>${why === "offline" || pick ? "" : `<div class="actions">${why === "off" ? `<button class="big" id="f-bar">Scan the barcode</button>` : ""}<button class="ghost" id="f-lab">Scan the nutrition label</button></div>`}`;
    out.querySelector("#f-bar")?.addEventListener("click", () => { closeSheet(); scanFood(); });
    out.querySelector("#f-lab")?.addEventListener("click", () => { closeSheet(); setTimeout(() => scanLabel(), 300); }); };
  // Before anything is typed: the person's own usuals (row 4).
  const mine = pick ? [] : usuals(state.prefs.book);
  const rest = () => {
    out.innerHTML = mine.length ? `<p class="log-h">Your usuals</p><ul class="food-list">${mine.map((u, i) => `<li><button type="button" class="food-row" data-usual="${i}"><span><b>${esc(u.name)}</b><small>${u.protein_g} g protein</small></span>${ic("chevron-right", "sm")}</button></li>`).join("")}</ul>` : "";
    out.querySelectorAll("[data-usual]").forEach((b) => { b.onclick = () => { inp.blur(); closeSheet(); setTimeout(() => logUsual(mine[+b.dataset.usual]), 300); }; });
  };
  rest();
  const run = async () => {
    const words = inp.value.trim(), me = ++seq;
    if (words.length < 2) { rest(); return; }
    // A typed barcode (the numbers under the bars) is looked up as a scan would be.
    const code = pick ? "" : barcodeDigits(words);
    if (code) {
      out.innerHTML = `<ul class="food-list"><li><button type="button" class="food-row" id="f-code"><span><b>Look up barcode ${esc(code)}</b><small>The same as scanning it</small></span>${ic("chevron-right", "sm")}</button></li></ul>`;
      out.querySelector("#f-code").onclick = () => { select(); inp.blur(); closeSheet(); setTimeout(() => lookupBarcode(code), 300); };
      return;
    }
    out.innerHTML = `<p class="small muted center">Searching</p>`;
    try {
      const r = await api(`/food/search?q=${encodeURIComponent(words)}`);
      if (me !== seq || !panel.isConnected) return;
      found = (r?.products || []).filter((p) => offFood(p).per);
      if (!found.length) return none("Nothing found", "Try the brand name, or fewer words.", "miss");
      out.innerHTML = `<ul class="food-list">${found.map((p, i) => { const f = offFood(p); return `<li><button type="button" class="food-row" data-f="${i}"><span><b>${esc(f.name)}</b><small>${esc([p.brands, `${f.protein_g} g protein · ${f.per}`].filter(Boolean).join(" · "))}</small></span>${ic("chevron-right", "sm")}</button></li>`; }).join("")}</ul>`;
      out.querySelectorAll("[data-f]").forEach((b) => { b.onclick = () => { const p = found[Number(b.dataset.f)]; select(); inp.blur(); productSheet(panel, p, `fdc:${p.fdc_id || p.code}`, "search", pick && { ...pick, q: words }); }; });
    } catch (e) {
      if (me !== seq || !panel.isConnected) return;
      if (e.offline) return none("No connection", "Search needs the internet. Try again when you're back online.", "offline");
      none("Food search isn't available right now", pick ? "Go back to keep the numbers you have." : "Scan the barcode, or the nutrition label.", "off");
    }
  };
  inp.oninput = () => { clearTimeout(wait); wait = setTimeout(run, 350); };
  inp.onkeydown = (e) => { if (e.key === "Enter") { clearTimeout(wait); run(); inp.blur(); } };
  if (pick) { inp.value = pick.q; run(); return; } // the results are the point, so no keyboard over them
  setTimeout(() => inp.focus(), 50);
}

// Barcode → Open Food Facts → numbers. Free: no AI, no free check used.
async function scanFood() {
  let code;
  try {
    if (!P.Barcode) return typeBarcode(`Scanning needs the latest ${BRAND}. You can type the barcode instead.`);
    // Android: ask for the camera first, so a "no" lands on Sately's own sheet, not the scanner's stock dialog.
    if (ANDROID && P.Camera?.requestPermissions) {
      if (!(await explainFirst("camera"))) return;
      const perm = await P.Camera.requestPermissions({ permissions: ["camera"] }).catch(() => null);
      if (perm && perm.camera !== "granted" && perm.camera !== "limited") return typeBarcode(`${BRAND} can't use your camera. Turn it on in Settings, Apps, ${BRAND}, or type the barcode.`);
    }
    const r = await P.Barcode.scanBarcode({ hint: 17, scanInstructions: "Point at the barcode", scanButton: false, scanText: " ", cameraDirection: 1, scanOrientation: 3 });
    code = String(r?.ScanResult || "").replace(/\D/g, "");
  } catch (e) {
    const msg = e?.message || "";
    // A barcode the camera can't read (worn, curved, glare) ends in Cancel: offer the numbers under the bars.
    if (/cancel/i.test(msg)) return typeBarcode();
    if (/permission|denied|authori/i.test(msg)) return typeBarcode(`${BRAND} can't use your camera. Turn it on in Settings → ${BRAND}, or type the barcode.`);
    return typeBarcode("The scanner couldn't start. You can type the barcode instead.");
  }
  if (code) lookupBarcode(code); else typeBarcode();
}
/** The digits of a typed barcode when they make one (EAN-8, UPC-A, EAN-13 or GTIN-14 lengths), else "". */
const barcodeDigits = (v) => { const d = String(v || "").replace(/[\s-]/g, ""); return /^\d{8}$|^\d{12,14}$/.test(d) ? d : ""; };
/** Type a barcode by hand: the numbers printed under the bars. Free, like a scan. */
function typeBarcode(why = "") {
  const panel = openSheet(`<h1>Type the barcode</h1>${why ? `<p class="small muted">${esc(why)}</p>` : ""}
    <form id="bc-form" novalidate><label for="bc">The numbers under the bars</label><input id="bc" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="012345678905" aria-describedby="bc-help">
    <p class="small muted" id="bc-help">Usually 12 or 13 digits. Include the small ones at each end.</p>
    <div class="actions"><button class="big" type="submit" id="bc-go">Look it up</button>${P.Barcode ? `<button class="ghost" type="button" id="bc-scan">${ic("barcode", "sm")}Scan again</button>` : ""}</div></form>`, "Cancel");
  const inp = panel.querySelector("#bc"), go = panel.querySelector("#bc-go");
  const sync = () => { go.disabled = !barcodeDigits(inp.value); };
  inp.addEventListener("input", sync); sync(); setTimeout(() => inp.focus(), 50);
  panel.querySelector("#bc-form").onsubmit = (e) => { e.preventDefault(); const code = barcodeDigits(inp.value); if (code) { inp.blur(); closeSheet(); setTimeout(() => lookupBarcode(code), 300); } };
  panel.querySelector("#bc-scan")?.addEventListener("click", () => { closeSheet(); setTimeout(scanFood, 300); });
}

async function lookupBarcode(code) {
  const panel = openSheet(working("Looking it up"), "Cancel");
  let food = null, prod = null, offline = false;
  // Item 28 (his Nestlé hot chocolate miss): a 12-digit UPC-A is also listed as a 13-digit EAN with a leading 0,
  // and the other way round, so a miss tries the other form before giving up.
  const forms = [code, /^\d{12}$/.test(code) ? `0${code}` : /^0\d{12}$/.test(code) ? code.slice(1) : null].filter(Boolean);
  for (const form of forms) {
  if (food) break;
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(form)}.json?fields=product_name,generic_name,brands,serving_size,serving_quantity,quantity,nutriments`;
    const nativeHttp = !DEMO && Cap?.Plugins?.CapacitorHttp;
    let j;
    if (nativeHttp) {
      // Native request: no CORS, and Open Food Facts asks apps to name themselves.
      const r = await nativeHttp.get({ url, headers: { "User-Agent": `${BRAND}/1.0 (${ANDROID ? "Android" : "iOS"})` }, connectTimeout: 8000, readTimeout: 8000 });
      j = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
    } else {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      j = await (await fetch(url, { signal: ctl.signal })).json();
      clearTimeout(t);
    }
    if (j?.status === 1 && j.product) { prod = j.product; food = offFood(prod); }
  } catch { offline = true; break; /* offline or slow: show the fallback below */ }
  }
  // Numbers entered from this package's label before.
  const mine = (state.prefs.labels || {})[code];
  if ((!food || !food.name || !food.per) && mine) {
    prod = mine.prod || { product_name: mine.name, serving_size: "", nutriments: { proteins_serving: mine.protein_g, fiber_serving: mine.fiber_g, "energy-kcal_serving": mine.calories } };
    food = offFood(prod); offline = false;
  }
  // Item 28: USDA FoodData Central branded foods, through the server, when Open Food Facts has none.
  // Until the server has its key it answers 503, which is the same as a miss.
  if ((!food || !food.name || !food.per) && !offline) {
    try { const r = await api(`/food/barcode?code=${encodeURIComponent(code)}`); if (r?.found && r.product) { prod = r.product; food = offFood(prod); } } catch { /* a miss */ }
  }
  if ($("#sheet").hidden || !panel.isConnected) return; // closed while it looked
  if (!food || !food.name || !food.per) {
    panel.innerHTML = `<div class="grab"></div>${offline ? `<h1>No connection</h1><p class="muted">${BRAND} couldn't reach the food database. Try again when you're online, or describe it instead.</p>` : `<h1>Not in the food database yet</h1><p class="muted">Take a photo of the Nutrition Facts on the package. ${BRAND} copies the numbers as printed and remembers them for this barcode. Or describe it and ${BRAND} works out the numbers.</p>`}
      <div class="actions">${offline ? "" : `<button class="big" id="labelit">Scan the nutrition label</button>`}<button class="${offline ? "big" : "ghost"}" id="typeit">Describe it instead</button></div><button data-close>Cancel</button>`;
    panel.querySelector("#typeit").onclick = () => { closeSheet(); typeMeal(); };
    panel.querySelector("#labelit")?.addEventListener("click", () => { closeSheet(); setTimeout(() => scanLabel(code), 300); });
    return;
  }
  productSheet(panel, prod, code, "barcode");
}
/** A packaged food's sheet: amount (servings or g/oz/ml/cup), its label numbers, Log it. Used by a barcode scan
 *  (key = the barcode) and by typed food search (key = the product), source "barcode" or "search". */
function productSheet(panel, prod, code, source, pick) {
  if (pick) panel.onBack = () => foodSearch(pick);
  let n = 1;
  const usda = prod?.source === "USDA FoodData Central", fromLabel = source === "label";
  // A label photo rarely shows the product's name: the name can be typed, the numbers never.
  let label = fromLabel ? String(prod?.product_name || "").trim() : "";
  const cid = crypto.randomUUID?.() || `b-${Date.now()}`; // one id per sheet: a retry never logs twice
  // Item 27: servings, or weigh/measure it (g, oz, ml, fl oz, cup). The last unit and amount used for this barcode come back.
  const uinfo = offUnits(prod), mem = (state.prefs.units || {})[code];
  let unit = mem && uinfo.units.includes(mem.unit) ? mem.unit : "serving";
  let amt = unit === "serving" ? 1 : +mem.amount || 0;
  if (unit === "serving" && mem?.unit === "serving" && +mem.amount > 0) n = Math.min(10, Math.max(0.5, +mem.amount));
  const unitDefault = (u) => { if (u === "serving") return 1; const q = uinfo.unitSize || 100; return Math.round(q / AMOUNT_UNITS[u].to * (u === "g" || u === "ml" ? 1 : 10)) / (u === "g" || u === "ml" ? 1 : 10) || 1; };
  // The numbers part of the sheet: redrawn alone while typing an amount, so the field and keyboard never move.
  const numsHtml = (f, lab, notes) => `<div class="card"><div class="stats"><div><b>${f.missing.includes("protein_g") ? "–" : `${f.protein_g} g`}</b><span>Protein</span></div><div><b>${f.missing.includes("fiber_g") ? "–" : `${f.fiber_g} g`}</b><span>Fiber</span></div><div><b>${f.missing.includes("calories") ? "–" : f.calories}</b><span>Calories</span></div></div>
      ${lab && lab.missing.length < 4 ? `<dl class="label-rows">${[["fat_g", "Fat", " g"], ["carbs_g", "Carbs", " g"], ["sugars_g", "Sugar", " g"], ["sodium_mg", "Sodium", " mg"]].map(([k, t, u]) => `<div><dt>${t}</dt><dd>${lab[k] == null ? "–" : `${lab[k]}${u}`}</dd></div>`).join("")}</dl>` : ""}
      ${notes.heavy ? `<p class="gentle heavy">${ic("alert", "sm")}<span>${esc(notes.heavy)}${sourceLink(GLP1_SOURCE)}</span></p>` : ""}</div>
      ${notes.tip ? `<p class="hint">${ic("info")}<span>${esc(notes.tip)}</span></p>` : ""}
      ${f.missing.length ? `<p class="hint">${ic("info")}<span>The label data is missing ${f.missing.map((k) => ({ protein_g: "protein", fiber_g: "fiber", calories: "calories" })[k]).join(" and ")}. It logs as 0. Check the package, or describe the meal instead.</span></p>` : ""}`;
  const draw = () => {
    if (unit !== "serving") n = offServings(prod, amt, unit) || 0;
    const f = offFood(prod, n || 0.01), lab = offLabel(prod, n || 0.01), notes = labelNotes(f, lab);
    const units = uinfo.units.length > 1 ? `<div class="seg units" role="radiogroup" aria-label="Amount in">${uinfo.units.map((u) => `<button type="button" role="radio" data-u="${u}" aria-checked="${u === unit}">${AMOUNT_UNITS[u].label}</button>`).join("")}</div>` : "";
    const amountRow = unit === "serving" ? `<div class="row center serving"><button class="icon" id="less" aria-label="Less">${ic("minus", "sm")}</button>
      <div><b class="big-num">${n}</b><div class="muted small">serving${n === 1 ? "" : "s"}</div></div>
      <button class="icon" id="more" aria-label="More">${ic("plus", "sm")}</button></div>`
      : `<label class="row center amount"><input id="amt" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${amt || ""}" aria-label="Amount in ${AMOUNT_UNITS[unit].label}"><span class="unit">${AMOUNT_UNITS[unit].label}</span></label>`;
    const head = fromLabel ? `<h1>From your label</h1><label for="pname">Name</label><input id="pname" maxlength="80" autocomplete="off" placeholder="Like Hot cocoa mix" value="${esc(label)}"><p class="muted">${esc(f.per)}</p>`
      : `<h1>${esc(f.name)}</h1><p class="muted">${esc(f.per)}</p>`;
    panel.innerHTML = `<div class="grab"></div>${head}
      ${units}${amountRow}${uinfo.approx && unit !== "serving" ? `<p class="small muted center" id="vol-note">The label gives grams, so 1 ml counts as 1 g.</p>` : ""}
      <div id="nums">${numsHtml(f, lab, notes)}</div>
      <div class="actions"><button class="big" id="log">${pick ? "Compare numbers" : "Log it"}</button></div>
      <p class="small muted center">${fromLabel ? "Copied from your label photo as printed, not estimated. Check it matches the package." : `From the package label, not AI. Check the label if it looks off. ${usda ? "Data via USDA FoodData Central." : 'Data from <a href="https://world.openfoodfacts.org" target="_blank">Open Food Facts</a>, under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank">Open Database License</a>.'}`}</p><button data-close>Cancel</button>`;
    const pn = panel.querySelector("#pname"); if (pn) pn.oninput = () => { label = pn.value; };
    const fits = (k) => { const x = offFood(prod, k); return x.protein_g <= 300 && x.fiber_g <= 100 && x.calories <= 5000; };
    panel.querySelectorAll(".units [data-u]").forEach((b) => (b.onclick = () => {
      if (b.dataset.u === unit) return;
      unit = b.dataset.u; amt = unit === "serving" ? 1 : unitDefault(unit); if (unit === "serving") n = 1;
      select(); draw(); panel.querySelector("#amt")?.focus();
    }));
    if (unit === "serving") {
      panel.querySelector("#less").disabled = n <= 0.5;
      panel.querySelector("#less").onclick = () => { n = Math.max(0.5, n - 0.5); select(); draw(); };
      panel.querySelector("#more").disabled = n >= 10 || !fits(n + 0.5);
      panel.querySelector("#more").onclick = () => { if (n < 10 && fits(n + 0.5)) { n += 0.5; select(); draw(); } };
    } else {
      const inp = panel.querySelector("#amt");
      // Numbers update as you type; the field is never rebuilt, so the keyboard and caret stay put.
      inp.oninput = () => {
        const v = +inp.value.replace(",", ".");
        amt = v > 0 ? v : 0; n = amt ? offServings(prod, amt, unit) || 0 : 0;
        const ok = n > 0 && fits(n), x = offFood(prod, n || 0.01), lb = offLabel(prod, n || 0.01);
        panel.querySelector("#nums").innerHTML = numsHtml(x, lb, labelNotes(x, lb));
        panel.querySelector("#log").disabled = !ok;
      };
      inp.onkeydown = (e) => { if (e.key === "Enter") inp.blur(); };
      panel.querySelector("#log").disabled = !(n > 0 && fits(n));
    }
    panel.querySelector("#log").onclick = guard(async () => {
      if (!(n > 0) || !fits(n)) return;
      const fx = offFood(prod, n), lx = offLabel(prod, n);
      const m = { name: (fromLabel ? label.trim() || "Food from a label" : fx.name).slice(0, 80), protein_g: fx.protein_g, fiber_g: fx.fiber_g, calories: fx.calories };
      const lim = { carbs_g: 500, fat_g: 300, sugar_g: 300 };
      for (const [k, lk] of [["carbs_g", "carbs_g"], ["fat_g", "fat_g"], ["sugar_g", "sugars_g"]]) if (lx?.[lk] != null && +lx[lk] >= 0 && +lx[lk] <= lim[k]) m[k] = Math.round(+lx[lk] * 10) / 10;
      if (pick) return pick.use(m, { unit, amount: unit === "serving" ? n : amt });
      const units = { ...(state.prefs.units || {}), [code]: { unit, amount: unit === "serving" ? n : amt } };
      const keys = Object.keys(units); if (keys.length > 80) delete units[keys[0]];
      savePrefs({ units });
      // Closes on the tap and shows on Today at once; the save runs behind it (his 1.1.0 review, like usuals).
      logTap(m.protein_g); closeSheet(true); afterLog();
      try {
        const r = await addMealNow(m, { source, client_id: cid });
        // Edit meal changes this meal in the same unit later (his Dec 17 rule: amounts, never typed numbers).
        const amts = { ...(state.prefs.amts || {}) };
        if (r?.id != null) { amts[r.id] = { unit, amount: unit === "serving" ? n : amt }; const ak = Object.keys(amts); if (ak.length > 200) delete amts[ak[0]]; }
        const labels = fromLabel && state.prefs.labels?.[code]?.prod ? { labels: { ...state.prefs.labels, [code]: { ...state.prefs.labels[code], prod: { ...state.prefs.labels[code].prod, product_name: m.name } } } } : {};
        await savePrefs({ book: remember(state.prefs.book, m), amts, ...labels });
        saved(r, `${m.name}, ${m.protein_g} g protein`, undoOf("/meals", [r]));
      } catch (e) { if (!e.quiet) fail(e.message); }
    });
  };
  draw();
  panel.scrollTop = 0; // from Search foods the same panel is still scrolled to the result that was tapped
}

async function capture(source) {
  const b64 = await pickImage(source);
  if (b64) await sendMeal({ image: b64 }, "Reading your photo");
}

// Camera or photo library → shrunk JPEG as base64 (null if cancelled).
async function pickImage(source, max = 1024) {
  if (source === "photos" && !ANDROID) return pickOnePhoto(max);
  if (source === "camera" && !(await explainFirst("camera"))) return null;
  const opts = { quality: 70, targetWidth: 1024, targetHeight: 1024, correctOrientation: true };
  let b64;
  try {
    const perm = await P.Camera.requestPermissions({ permissions: [source] }).catch(() => null);
    const st = perm?.[source];
    if (st === "denied") return toast(`${BRAND} can't use your ${source === "camera" ? "camera" : "photos"}. Turn it on in Settings → ${BRAND}.`);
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

// iPhone: Apple's own picker, one photo, no question about the whole library (ios/App/App/SatelyPhotos.swift).
async function pickOnePhoto(max) {
  try { return await shrink(`data:image/jpeg;base64,${(await plugin("SatelyPhotos").pick({ max: Math.max(max, 1200) })).data}`, max); }
  catch (e) { if (!/cancel/i.test(e?.message || "")) toast("Couldn't open that photo. Try another one."); return null; }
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

async function typeMeal(prefill = "") {
  if (!state.me.access.allowed) return showPaywall(false, 2, limitWhy("/meals"));
  if (!(await aiConsent())) return;
  const panel = openSheet(`<h1>Describe your meal</h1><label for="desc">What did you eat, and how much?</label><textarea id="desc" rows="3" maxlength="500" placeholder="2 scrambled eggs, 1 slice of toast and half an avocado" aria-describedby="desc-help">${esc(prefill)}</textarea>
    <p class="small muted" id="desc-help">Amounts make the estimate closer. You see it before it's logged.</p>
    <div class="actions"><button class="big" id="send">Check it</button></div>
    <p class="center"><button class="link" id="tnum">Packaged food? Search it instead, free</button></p>`, "Cancel");
  const box = panel.querySelector("#desc"), go = panel.querySelector("#send");
  const sync = () => { go.disabled = !box.value.trim(); };
  box.addEventListener("input", sync); sync(); box.focus();
  go.onclick = () => { const text = box.value.trim(); if (text) { closeSheet(); sendMeal({ text, preview: true }, "Checking your meal"); } };
  panel.querySelector("#tnum").onclick = () => { closeSheet(); setTimeout(foodSearch, 300); };
}

const clockOf = (at) => { const d = new Date(at); return Number.isNaN(+d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

// His Dec 17 rule: nobody types nutrition numbers (no "0 g sugar" Doritos). The person enters only how much they
// ate; protein, fiber, calories, carbs, fat and sugar come from the food database, a nutrition label photo or the
// AI estimate, scaled to that amount. A food no database knows is read from its Nutrition Facts photo: the
// printed numbers are copied, not estimated, then it is logged by amount like any packaged food.
async function scanLabel(code = "") {
  if (!state.me.access.allowed) return showPaywall(false, 2, limitWhy("/meals"));
  if (!(await aiConsent())) return;
  const b64 = native ? await pickImage("camera") : await pickFileInBrowser().catch(() => null);
  if (!b64) return;
  const panel = openSheet(reading("Reading the label"), "Cancel");
  const again = (msg) => {
    panel.innerHTML = `<div class="grab"></div><div class="empty">${ic("alert")}${esc(msg)}</div><div class="actions"><button class="big" id="lab-again">Take the photo again</button></div><button data-close>Cancel</button>`;
    panel.querySelector("#lab-again").onclick = () => { closeSheet(); setTimeout(() => scanLabel(code), 300); };
  };
  try {
    const r = await api("/meals", { body: { day: state.day, kind: "label", image: b64 } });
    if (!panel.isConnected || $("#sheet").hidden) return;
    const prod = labelProduct(r);
    if (!offFood(prod)?.per) return again(`${BRAND} couldn't read the numbers. Lay the package flat, fit the whole Nutrition Facts panel in the photo and try again.`);
    if (code) {
      const labels = { ...(state.prefs.labels || {}), [code]: { prod, at: Date.now() } };
      const ks = Object.keys(labels); if (ks.length > 80) delete labels[ks[0]];
      savePrefs({ labels });
    }
    productSheet(panel, prod, code || `label:${Date.now()}`, "label");
  } catch (e) {
    if (e.quiet || !panel.isConnected) return;
    notify("WARNING");
    again(e.offline ? "You're offline. Reading a label needs the internet." : e.message);
  }
}

async function sendMeal(body, waitMsg) {
  // One id per meal, kept across Try again: if the first answer was lost, the server returns the saved meal
  // instead of logging it twice and spending a second free check (Codex C3).
  body.client_id ||= crypto.randomUUID?.() || `m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const panel = openSheet(body.image ? reading(waitMsg) : working(waitMsg), "Close");
  // Closed (or still sliding away, ~260 ms) before the answer came: the panel is gone, so speak with a toast instead.
  const gone = () => !panel.isConnected || $("#sheet").hidden || $("#sheet").classList.contains("leaving");
  try {
    const m = await api("/meals", { body: { day: state.day, ...body } });
    // A described meal comes back as an estimate first: nothing is saved until Log it. (A server from before
    // this answers with the saved meal, which carries an id, and the sheet below says so.)
    if (m.preview && m.id == null) { api("/me").then((me) => { if (state.me) state.me = me; }).catch(() => {}).finally(() => today()); return previewMeal(gone() ? openSheet("", "Don't log") : panel, m, body); } // closed while it checked: the estimate was paid for, so it is shown
    mealLogged(body.image ? "photo" : "text");
    state.hist = null; firstMealWin(m.protein_g);
    if (m.name) await savePrefs({ book: remember(state.prefs.book, m) });
    logTap(m.protein_g); afterLog();
    const starred = isStarred(state.prefs.book, m.name);
    // Photo estimates miss protein most often: show the range, a neutral confidence word and one optional question (spec 11 §4).
    // Closing the sheet can't stop a check the server already took: if it was closed, say the meal was saved and offer Undo (Codex C7).
    if (gone()) {
      saved(m, loggedLine(m.name, m.protein_g), undoOf("/meals", [m]));
      api("/me").then((me) => { if (state.me) state.me = me; }).catch(() => {}).finally(() => today());
      return;
    }
    const lo = Math.round(m.protein_low), hi = Math.round(m.protein_high);
    const ranged = Number.isFinite(lo) && Number.isFinite(hi) && hi > lo && m.id != null;
    if (ranged) await saveRange(m.id, [lo, hi]);
    const rangeHtml = ranged ? `${confidenceWord(m, body.image) ? `<div class="range-row"><span class="pill neutral">${confidenceWord(m, body.image)}</span></div>` : ""}
      ${m.question ? `<div class="clarify"><p id="m-q">${esc(m.question)}</p><div class="chips" role="group" aria-labelledby="m-q">${[["less", "Smaller"], ["same", "About that"], ["more", "Bigger"]].map(([v, l]) => `<button type="button" class="chip" data-size="${v}" aria-pressed="false">${l}</button>`).join("")}</div></div>` : ""}` : "";
    panel.innerHTML = `<div class="grab"></div><h1>${esc(m.name)}</h1><p class="small muted">Saved to ${esc(dayTitle(state.day).toLowerCase() === "today" ? "today" : dayTitle(state.day))}.</p><p class="small muted">${body.image ? "AI estimates food and portions." : "AI estimate."}</p>
      ${rangeHtml}
      <div class="card"><div class="stats"><div>${ranged ? `<b><span class="range" id="m-range">${lo}–${hi}</span> g</b>` : `<b><span data-count="${Math.round(m.protein_g)}">${Math.round(m.protein_g)}</span> g</b>`}<span>Protein</span></div><div><b>${Math.round(m.fiber_g)} g</b><span>Fiber</span></div><div><b>${m.calories}</b><span>Calories</span></div></div>
      ${m.gentle === true ? `<p class="gentle ok">${ic("check", "sm")}Usually gentle on a GLP-1 stomach</p>` : m.gentle === false ? `<p class="gentle heavy">${ic("alert", "sm")}${esc(m.gentle_note || "This one may sit heavy. Eat slowly and stop at comfortable.")}</p>` : ""}</div>
      ${m.tip ? `<p class="hint">${ic("info")}<span>${esc(m.tip)}</span></p>` : ""}${sourcesHtml(m.sources)}
      <div class="actions"><button class="big" id="done">Done</button><button class="ghost" id="pin">${ic(starred ? "star-fill" : "star", "sm")}${starred ? "Pinned" : "Pin to usuals"}</button></div>
      <p class="center"><button class="link" id="fix">Ate more or less? Change the amount</button></p>`;
    if (body.image) panel.querySelectorAll(":scope > :not(.grab)").forEach((el) => el.classList.add("revealed-block"));
    state.revealId = m.id;
    // The row was drawn behind the sheet; replay its crossfade as the sheet leaves so it is seen landing.
    panel.querySelector("#done").onclick = () => {
      closeSheet();
      const r = $("#meals .meal.revealed"); state.revealId = null;
      if (r) setTimeout(() => { r.classList.remove("revealed"); void r.offsetWidth; r.classList.add("revealed"); }, reduceMotion() ? 0 : 200);
    };
    panel.querySelector("#fix").onclick = () => editMeal({ ...m });
    panel.querySelector("#pin").onclick = (ev) => { if (!isStarred(state.prefs.book, m.name)) toggleUsual(m.name, ev.currentTarget); };
    const base = { protein_g: m.protein_g, fiber_g: m.fiber_g, calories: m.calories };
    if (ranged) panel.querySelectorAll("[data-size]").forEach((b) => (b.onclick = guard(async () => {
      const mid = Math.round((lo + hi) / 2);
      const [nlo, nhi] = { less: [lo, mid], same: [Math.round((lo + mid) / 2), Math.round((mid + hi) / 2)], more: [mid, hi] }[b.dataset.size];
      const val = Math.round((nlo + nhi) / 2);
      panel.querySelectorAll("[data-size]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      tap();
      const nx = rescaleMeal(base, val);
      try { await api(`/meals/${m.id}`, { method: "PUT", body: { name: m.name, ...nx } }); }
      catch (e) { if (!e.quiet) fail(e.message); return; }
      Object.assign(m, nx);
      // Codex C12: the usual keeps the portion just chosen, so logging it again brings back the right numbers.
      const bk = bookKey(m.name); if (bk && state.prefs.book?.[bk]) savePrefs({ book: { ...state.prefs.book, [bk]: { ...state.prefs.book[bk], protein_g: Math.round(nx.protein_g), fiber_g: Math.round(nx.fiber_g), calories: Math.round(nx.calories) } } });
      const st = panel.querySelectorAll(".stats > div > b"); if (st[1]) st[1].textContent = `${nx.fiber_g} g`; if (st[2]) st[2].textContent = String(nx.calories); await saveRange(m.id, [nlo, nhi]);
      const r = panel.querySelector("#m-range"); r.classList.remove("swap"); void r.offsetWidth; r.textContent = `${nlo}–${nhi}`; r.classList.add("swap");
      const pn = panel.querySelector(".stats [data-count]"); if (pn) { pn.dataset.count = val; pn.textContent = val; }
      state.hist = null; today(); // Today behind the sheet shows the new range and ring at once
    })));
    countUp(panel);
    // The meal is saved. A failed account refresh must not hide that or invite a second, paid check.
    api("/me").then((me) => { if (state.me) state.me = me; }).catch(() => {}).finally(() => today());
  } catch (e) {
    if (e.quiet) return;
    if (gone()) return fail(e.offline ? "You're offline, so that meal wasn't logged. Try again when you're back online." : `That meal wasn't logged. ${e.message}`);
    notify("WARNING");
    // Never a dead end: the words or photo stay here, so one tap tries again (spec: QA polish audit #1).
    const msg = e.offline ? (body.image ? "You're offline. Your photo is kept here. Try again when you're back online." : "You're offline. Your words are kept here. Try again when you're back online.") : e.message;
    panel.innerHTML = `<div class="grab"></div><div class="empty">${ic(e.offline ? "cloud-off" : "alert")}${esc(msg)}</div>
      <div class="actions"><button class="big" id="retry">Try again</button>${body.text ? `<button class="ghost" id="editw">${ic("type", "sm")}Edit words</button>` : ""}</div>
      <p class="center"><button class="link" id="fnum">Search foods instead, free</button></p><button data-close>Close</button>`;
    panel.querySelector("#retry").onclick = () => sendMeal(body, waitMsg);
    panel.querySelector("#editw")?.addEventListener("click", () => { closeSheet(); typeMeal(body.text); });
    panel.querySelector("#fnum").onclick = () => { closeSheet(); setTimeout(foodSearch, 300); };
  }
}

/** The estimate for a described meal, shown before it is logged: Log it saves it, Change my words goes back
 *  to the box with the words kept. The size chips move the numbers before saving. */
function previewMeal(panel, m, body) {
  const base = { protein_g: m.protein_g, fiber_g: m.fiber_g, calories: m.calories };
  let lo = Math.round(m.protein_low), hi = Math.round(m.protein_high);
  const ranged = Number.isFinite(lo) && Number.isFinite(hi) && hi > lo;
  const lo0 = lo, hi0 = hi, cur = { ...base };
  panel.innerHTML = `<div class="grab"></div><h1>${esc(m.name)}</h1><p class="small muted" id="pv-state">AI estimate. Not logged yet.</p>
    ${ranged ? `${confidenceWord(m, false) ? `<div class="range-row"><span class="pill neutral">${confidenceWord(m, false)}</span></div>` : ""}
      ${m.question ? `<div class="clarify"><p id="m-q">${esc(m.question)}</p><div class="chips" role="group" aria-labelledby="m-q">${[["less", "Smaller"], ["same", "About that"], ["more", "Bigger"]].map(([v, l]) => `<button type="button" class="chip" data-size="${v}" aria-pressed="false">${l}</button>`).join("")}</div></div>` : ""}` : ""}
    <div class="card"><div class="stats"><div>${ranged ? `<b><span class="range" id="m-range">${lo}–${hi}</span> g</b>` : `<b><span id="pv-p">${Math.round(m.protein_g)}</span> g</b>`}<span>Protein</span></div><div><b id="pv-f">${Math.round(m.fiber_g)} g</b><span>Fiber</span></div><div><b id="pv-c">${m.calories}</b><span>Calories</span></div></div>
    ${m.gentle === true ? `<p class="gentle ok">${ic("check", "sm")}Usually gentle on a GLP-1 stomach</p>` : m.gentle === false ? `<p class="gentle heavy">${ic("alert", "sm")}${esc(m.gentle_note || "This one may sit heavy. Eat slowly and stop at comfortable.")}</p>` : ""}</div>
    ${m.tip ? `<p class="hint">${ic("info")}<span>${esc(m.tip)}</span></p>` : ""}${sourcesHtml(m.sources)}
    <div class="actions"><button class="big" id="pv-log">Log it</button><button class="ghost" id="pv-edit">${ic("type", "sm")}Change my words</button></div><button data-close>Don't log</button>`;
  if (ranged) panel.querySelectorAll("[data-size]").forEach((b) => (b.onclick = () => {
    const mid = Math.round((lo0 + hi0) / 2);
    [lo, hi] = { less: [lo0, mid], same: [Math.round((lo0 + mid) / 2), Math.round((mid + hi0) / 2)], more: [mid, hi0] }[b.dataset.size];
    Object.assign(cur, rescaleMeal(base, Math.round((lo + hi) / 2)));
    panel.querySelectorAll("[data-size]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    tap();
    const r = panel.querySelector("#m-range"); r.classList.remove("swap"); void r.offsetWidth; r.textContent = `${lo}–${hi}`; r.classList.add("swap");
    panel.querySelector("#pv-f").textContent = `${cur.fiber_g} g`; panel.querySelector("#pv-c").textContent = String(cur.calories);
  }));
  panel.querySelector("#pv-edit").onclick = () => { closeSheet(); setTimeout(() => typeMeal(body.text), 300); };
  panel.querySelector("#pv-log").onclick = guard(async () => {
    const quick = { name: m.name, protein_g: Math.round(cur.protein_g), fiber_g: Math.round(cur.fiber_g), calories: Math.round(cur.calories), ...(m.tip ? { tip: String(m.tip).slice(0, 400) } : {}) };
    closeSheet();
    try {
      const r = await addMealNow(quick, { source: "text", client_id: body.client_id });
      state.hist = null;
      if (ranged && r?.id != null && !r.local) await saveRange(r.id, [lo, hi]);
      await savePrefs({ book: remember(state.prefs.book, { ...m, ...quick }) });
      logTap(quick.protein_g); afterLog();
      saved(r, loggedLine(m.name, quick.protein_g), undoOf("/meals", [r]));
      today();
    } catch (e) { if (!e.quiet) fail(e.offline ? "You're offline, so that meal wasn't logged. Try again when you're back online." : `That meal wasn't logged. ${e.message}`); }
  });
}

// Edit meal: the name, the time and how much was eaten. The numbers can't be typed (his Dec 17 rule): they scale
// with the amount. A packaged food remembers the amount and unit it was logged in (g, oz, ml, servings...);
// anything else (photo, words, usual) changes by portion, from half to double what was logged.
const PORTION_STEPS = [[0.5, "½×", "Half portion"], [0.75, "¾×", "Three quarters"], [1, "As logged"], [1.25, "1¼×", "One and a quarter"], [1.5, "1½×", "One and a half"], [2, "2×", "Double"]];
const SCALED = [["protein_g", 300, 10], ["fiber_g", 100, 10], ["calories", 5000, 1], ["carbs_g", 500, 10], ["fat_g", 300, 10], ["sugar_g", 300, 10]];
function scaledMeal(m, k) {
  const out = {};
  for (const [f, , r] of SCALED) if (m[f] != null) out[f] = Math.round(+m[f] * k * r) / r;
  return out;
}
const mealNumsHtml = (x) => `<div class="card"><div class="stats"><div><b>${Math.round(x.protein_g)} g</b><span>Protein</span></div><div><b>${Math.round(x.fiber_g)} g</b><span>Fiber</span></div><div><b>${Math.round(x.calories)}</b><span>Calories</span></div></div>
  ${["carbs_g", "fat_g", "sugar_g"].some((f) => x[f] != null) ? `<dl class="label-rows">${[["carbs_g", "Carbs"], ["fat_g", "Fat"], ["sugar_g", "Sugar"]].map(([f, t]) => `<div><dt>${t}</dt><dd>${x[f] == null ? "–" : `${Math.round(x[f] * 10) / 10} g`}</dd></div>`).join("")}</dl>` : ""}</div>`;
/** `draft`: back from "Is this a different food?", with everything still typed. */
function editMeal(m, draft) {
  const local = String(m.id).startsWith("local-") || String(m.id).startsWith("pending-");
  const starred = isStarred(state.prefs.book, m.name);
  const was = (state.prefs.amts || {})[m.id];
  const known = was && AMOUNT_UNITS[was.unit] && +was.amount > 0;
  let k = 1;
  const amountHtml = known
    ? `<label for="ma">How much you had</label><label class="row amount edit-amount"><input id="ma" name="amount" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${+was.amount}"><span class="unit">${was.unit === "serving" ? (+was.amount === 1 ? "serving" : "servings") : AMOUNT_UNITS[was.unit].label}</span></label>`
    : `<p class="field-label" id="mp-l">Portion</p><div class="seg portion" role="radiogroup" aria-labelledby="mp-l">${PORTION_STEPS.map(([v, t, say]) => `<button type="button" role="radio" data-k="${v}"${say ? ` aria-label="${say}"` : ""} aria-checked="${v === 1}">${t}</button>`).join("")}</div>`;
  const html = `<h1>Edit meal</h1>${local ? `<p class="small muted">Saved on this phone. It syncs when you're back online.</p>` : `<form id="em" novalidate>
    <label for="mn">Name</label><input id="mn" name="name" value="${esc(m.name)}" maxlength="80">
    ${m.created_at ? `<label for="mt">Time you ate it</label><input id="mt" name="at" type="time" value="${clockOf(m.created_at)}">` : ""}
    ${amountHtml}
    <div id="enums">${mealNumsHtml(m)}</div>
    <p class="small muted">The numbers come from the food database, the label or the AI estimate, and change with the amount.</p>
    <p class="err" id="err" role="alert"></p><div class="actions"><button class="big">Save</button></div></form>`}
    <div class="actions"><button class="ghost" id="star">${ic(starred ? "star-fill" : "star", "sm")}${starred ? "Pinned" : "Pin to usuals"}</button><button class="danger" id="del">${ic("trash", "sm")}Delete meal</button></div>`;
  const panel = draft ? sheetView(draft.panel, html, "Cancel") : openSheet(html, "Cancel");
  const form = panel.querySelector("#em");
  const fits = () => { const x = { ...m, ...scaledMeal(m, k) }; return SCALED.every(([f, max]) => x[f] == null || x[f] <= max); };
  const redraw = () => {
    if (!form) return;
    form.querySelector("#enums").innerHTML = mealNumsHtml({ ...m, ...scaledMeal(m, k) });
    const ok = k > 0 && fits();
    form.querySelector("button.big").disabled = !ok;
    form.querySelector("#err").textContent = k > 0 && !fits() ? "That's more than one meal can hold here. Log the rest as another meal." : "";
  };
  form?.querySelectorAll(".portion [data-k]").forEach((b) => (b.onclick = () => {
    k = +b.dataset.k; select();
    form.querySelectorAll(".portion [data-k]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    redraw();
  }));
  const ma = form?.querySelector("#ma");
  if (ma) {
    ma.oninput = () => { const v = +ma.value.replace(",", "."); k = v > 0 ? v / +was.amount : 0; redraw(); };
    ma.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); ma.blur(); } };
  }
  if (draft) {
    form.elements.name.value = draft.name; if (form.elements.at) form.elements.at.value = draft.at;
    if (ma) { ma.value = draft.amount; ma.oninput(); }
    else { k = draft.k; form.querySelectorAll(".portion [data-k]").forEach((x) => x.setAttribute("aria-checked", String(+x.dataset.k === k))); redraw(); }
  }
  panel.querySelector("#star").onclick = async (ev) => { const b = ev.currentTarget; await savePrefs({ book: remember(state.prefs.book, m, { bump: false, pin: true }) }); toggleUsual(m.name, b); };
  form?.addEventListener("submit", guard(async (e) => {
    e.preventDefault();
    if (!(k > 0) || !fits()) return;
    const f = Object.fromEntries(new FormData(e.target).entries());
    const name = String(f.name || "").trim() || m.name;
    // Item 32: only the time of day moves; the meal stays on its day.
    const at = m.created_at && f.at && f.at !== clockOf(m.created_at) ? new Date(`${state.day}T${f.at}:00`).toISOString() : null;
    const amt = known ? { unit: was.unit, amount: Math.round(+was.amount * k * 100) / 100 } : null;
    const c = { m, name, at, k, amt, old: scaledMeal(m, k), draft: { name: f.name, at: f.at, amount: ma?.value, k }, seen: draft?.seen || {} };
    c.text = [name, amt && amountText(amt.unit, amt.amount)].filter(Boolean).join(", "); c.draft.seen = c.seen; // estimates already made, so going back never spends a second check
    if (!sameDish(m.name, name)) return askRename(panel, c);
    try { await saveEdit(c); } catch (err) { panel.querySelector("#err").textContent = err.message; }
  }));
  const del = panel.querySelector("#del");
  del.onclick = guard(async () => {
    if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.innerHTML = `${ic("trash", "sm")}Tap again to delete`; return; }
    try { await removeItem("/meals", m.id, m); closeSheet(); toast("Meal deleted"); today(); } catch (err) { fail(err.message); }
  });
}

/** Changes a saved meal. With no connection the change waits on the phone, one per meal, and is sent later. */
async function putMeal(m, change) {
  const path = `/meals/${m.id}`, kept = state.outbox.find((i) => i.path === path), body = { ...kept?.body, ...change };
  let r = null;
  try { await api(path, { method: "PUT", body }); }
  catch (e) { if (!e.offline || !state.uid) throw e; r = { id: `edit-${m.id}`, method: "PUT", path, body, day: m.day || state.day }; }
  if (kept || r) { state.outbox = [...state.outbox.filter((i) => i.path !== path), ...(r ? [r] : [])]; await saveOutbox(); }
  state.hist = null;
  // A screen still being drawn from the old copy would save the old name as a usual food again, so it is dropped here.
  state.gen++;
  if (state.data?.meals) state.data = { ...state.data, meals: state.data.meals.map((x) => (String(x.id) === String(m.id) ? { ...x, ...change } : x)) };
  return { local: !!r };
}
/** Saves Edit meal. `neu` is another food's numbers (row 33): then nothing of the old food stays, its tip and source included. */
async function saveEdit(c, neu) {
  const { m, name, k, old } = c, id = String(m.id), before = state.prefs, day = m.day || state.day;
  const body = { name, protein_g: old.protein_g ?? 0, fiber_g: old.fiber_g ?? 0, calories: Math.round(old.calories ?? 0) };
  if (k !== 1) for (const fl of ["carbs_g", "fat_g", "sugar_g"]) if (old[fl] != null) body[fl] = old[fl];
  if (neu) Object.assign(body, neu.nums, { tip: neu.tip || "", source: neu.source });
  if (c.at) body.at = c.at;
  const r = await putMeal(m, body);
  const { [id]: range, ...ranges } = before.ranges || {}, { [id]: amt, ...amts } = before.amts || {};
  const newRange = neu ? neu.range : k === 1 ? range : null, newAmt = neu?.amt || c.amt; // Codex C5: a range only holds for the amount it was made for
  const keep = (patch) => ({ ranges: { ...ranges, ...(patch.range ? { [id]: patch.range } : {}) }, amts: { ...amts, ...(patch.amt ? { [id]: patch.amt } : {}) } });
  await savePrefs({ ...keep({ range: newRange, amt: newAmt }), book: renameInBook(before.book, m, body, day, { moved: !!neu }) });
  closeSheet(true);
  // A new name can be taken back: the old name, numbers, tip, time and saved foods return.
  const undo = name === m.name ? null : async () => {
    const back = { name: m.name, protein_g: +m.protein_g || 0, fiber_g: +m.fiber_g || 0, calories: Math.round(+m.calories || 0), tip: m.tip || "", ...(m.source ? { source: m.source } : {}), ...(c.at ? { at: new Date(m.created_at).toISOString() } : {}) };
    for (const fl of ["carbs_g", "fat_g", "sugar_g"]) back[fl] = m[fl] ?? null;
    await putMeal(m, back);
    const book = { ...state.prefs.book };
    for (const key of [bookKey(m.name), bookKey(name)]) if (before.book?.[key]) book[key] = before.book[key]; else delete book[key];
    const now = state.prefs;
    await savePrefs({ book, ranges: { ...now.ranges, [id]: range }, amts: { ...now.amts, [id]: amt } });
    render();
  };
  toast(r.local ? "Saved on this phone. Syncs when you're online." : "Saved", r.local ? "cloud-off" : "check", { undo, undoneText: "Changed back" });
  today();
}

// ---------- row 33: a meal renamed to a different food (look by Design; rules in rename-meal.md) ----------
const rnRow = (id, icon, label, sub, tag = "") => `<button type="button" id="${id}">${ic(icon)}<span class="grow1">${label}<span class="sub">${sub}</span></span>${tag}${ic("chevron-right", "chev")}</button>`;
const rnNum = (v, u) => (v == null ? "–" : `${Math.round(v)}${u}`);
/** The question. It decides nothing itself: same food, or old and new numbers side by side first. */
function askRename(panel, c, err = "") {
  c.view = "ask";
  const a = state.me.access || {}, left = a.freeChecksLeft || 0;
  const off = c.noAi || (!state.prefs.aiOk && state.prefs.aiVer != null); // said no now, or turned AI off in You
  const mode = !a.allowed ? "free" : off ? "off" : "ai";
  const ai = mode === "free" ? rnRow("rn-ai", "sparkle", "Different food, AI estimate", "Compare it before you decide", `<span class="pro-word">Pro</span>`)
    : rnRow("rn-ai", "sparkle", "Different food, estimate again", a.subscribed || c.seen[c.text]?.est ? "Compare a new AI estimate first" : left === 1 ? "Uses your last free AI check" : `Uses 1 of your ${left} free AI checks`);
  const find = rnRow("rn-find", "search", "Different food, search foods", mode === "free" ? "Free. Compare its numbers first" : "Compare its numbers first");
  sheetView(panel, `<h1>Is this a different food?</h1>
    <p class="muted rn-names">You changed ${esc(c.m.name)} to <b>${esc(c.name)}</b>.</p>
    <div class="list rn-pick">${mode === "ai" ? ai : find}${mode === "free" ? ai : ""}${rnRow("rn-same", "pencil", "Same food, new name", "The numbers stay as they are")}</div>
    <p class="err" id="rn-err" role="alert"></p>`, "Back", () => { c.view = "edit"; editMeal(c.m, { ...c.draft, panel }); });
  panel.querySelector("#rn-err").textContent = err;
  panel.querySelector("#rn-ai")?.addEventListener("click", () => { select(); if (mode === "free") { closeSheet(true); setTimeout(() => showPaywall(false, 2, limitWhy("/meals")), 300); } else renameEstimate(panel, c); });
  panel.querySelector("#rn-find")?.addEventListener("click", () => { select(); renameSearch(panel, c); });
  panel.querySelector("#rn-same").onclick = guard(() => finishRename(panel, c));
}
async function finishRename(panel, c, neu) {
  try { await saveEdit(c, neu); } catch (e) { const p = panel.querySelector("#rn-err"); if (p) { p.textContent = e.message; p.scrollIntoView({ block: "nearest" }); } }
}
function renameSearch(panel, c, q = c.name) {
  c.view = "search";
  const pick = { panel, q, back: () => askRename(panel, c), use: (food, amt) => compareRename(panel, c, {
    nums: { protein_g: food.protein_g, fiber_g: food.fiber_g, calories: Math.round(food.calories), carbs_g: food.carbs_g ?? null, fat_g: food.fat_g ?? null, sugar_g: food.sugar_g ?? null }, source: "search", amt }) };
  foodSearch(pick);
}
/** The same request as "Describe a meal": the new name and the amount if known, nothing else. Nothing is logged by it. */
async function renameEstimate(panel, c) {
  if (!aiAllowed()) {
    let search = false;
    const ok = await aiConsent(() => { search = true; });
    await new Promise((r) => setTimeout(r, 300)); // the AI question's sheet has left
    if (!state.uid || !$("#sheet").hidden) return;
    panel = openSheet("<h1>Is this a different food?</h1>", "Back");
    if (!ok) { c.noAi = true; return search ? renameSearch(panel, c) : askRename(panel, c); }
  }
  const had = (c.seen[c.text] ||= { cid: crypto.randomUUID?.() || `r-${Date.now()}-${Math.random().toString(36).slice(2)}` }), uid = state.uid, run = (c.run = {});
  const here = () => c.run === run && c.view === "wait" && panel.isConnected && state.uid === uid;
  const show = (e) => compareRename(panel, c, e);
  if (had.est) return show(had.est);
  c.view = "wait";
  const sk = `<div class="card idea reading-block" aria-hidden="true"><span class="sk"></span><span class="sk"></span><span class="sk short"></span></div>`;
  sheetView(panel, `<h1>Old and new numbers</h1><p class="muted" role="status">${ic("sparkle", "sm")} Estimating ${esc(c.name)}…</p>${sk}${sk}`, "Back", () => askRename(panel, c));
  try {
    const e = await api("/meals", { quietPro: true, body: { day: c.m.day || state.day, text: c.text, preview: true, client_id: had.cid } });
    const lo = Math.round(e.protein_low), hi = Math.round(e.protein_high);
    // The estimate has no carbs, fat or sugar, so the old food's are cleared, not kept.
    had.est = { nums: { protein_g: e.protein_g, fiber_g: e.fiber_g, calories: Math.round(e.calories), carbs_g: null, fat_g: null, sugar_g: null }, source: "text", tip: String(e.tip || "").slice(0, 400), range: hi > lo ? [lo, hi] : null };
    if (!state.me.access?.subscribed) api("/me").then((me) => { if (state.uid === uid) state.me = me; }).catch(() => {});
    if (here()) show(had.est);
  } catch (e) {
    if (e.status === 402) { const me = await api("/me").catch(() => null); if (me && state.uid === uid) state.me = me; }
    if (e.code === "ai_consent") c.noAi = true;
    if (here()) askRename(panel, c, e.offline ? "You're offline. A new estimate needs the internet. Your new name is still here." : e.status === 402 ? "AI estimates are part of Pro. Searching foods stays free." : e.status === 422 ? "That name doesn't look like food, so there is no estimate." : e.message);
  }
}
/** Old and new, side by side. The new name is saved either way. */
function compareRename(panel, c, neu) {
  c.view = "compare";
  const ai = neu.source === "text", amt = neu.amt || c.amt, amount = amt ? amountText(amt.unit, amt.amount) : "";
  const rows = [["protein_g", "Protein", " g"], ["fiber_g", "Fiber", " g"], ["calories", "Calories", ""], ["carbs_g", "Carbs", " g"], ["fat_g", "Fat", " g"], ["sugar_g", "Sugar", " g"]].filter(([f]) => c.old[f] != null || neu.nums[f] != null);
  sheetView(panel, `<h1>Old and new numbers</h1>
    <div class="card rn-card"><table class="rn-table"><thead><tr><td></td><th scope="col"><small>Old</small><span>${esc(c.m.name)}</span></th><th scope="col" class="new"><small>New</small><span>${esc(c.name)}</span></th></tr></thead>
    <tbody>${rows.map(([f, t, u], i) => `<tr${i < 3 ? ' class="main"' : ""}><th scope="row">${t}</th><td>${rnNum(c.old[f], u)}</td><td class="new">${rnNum(neu.nums[f], u)}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted">${ai ? `${ic("sparkle", "sm")} AI estimate${amount ? ` for ${esc(amount)}` : ""}. It can be off.` : `From USDA FoodData Central${amount ? `, for ${esc(amount)}` : ""}.`} The new name is kept either way.</p>
    <p class="err" id="rn-err" role="alert"></p>
    <div class="actions"><button type="button" class="big" id="rn-new">Use new numbers</button><button type="button" class="ghost" id="rn-old">Keep old numbers</button></div>`, "Back", () => askRename(panel, c));
  panel.querySelector("#rn-new").onclick = guard(() => finishRename(panel, c, neu));
  panel.querySelector("#rn-old").onclick = guard(() => finishRename(panel, c));
}

async function ideas() {
  if (!state.me.access.allowed) return showPaywall(false, 2, limitWhy("/ideas"));
  if (!(await aiConsent())) return;
  // Spec 17 §4: the sheet shows the ideas' shape while the AI works (shimmer after 250 ms), then crossfades to them.
  const sk = `<div class="card idea reading-block" aria-hidden="true"><span class="sk"></span><span class="sk"></span><span class="sk short"></span></div>`;
  const panel = openSheet(`<h1>Ideas for your next meal</h1><p class="muted">${ic("sparkle", "sm")} Finding ideas for your next meal…</p>${sk}${sk}${sk}`, "Cancel");
  try {
    const r = await api("/ideas", { body: { day: state.day } });
    track("ideas_used");
    const soft = state.data?.totals?.symptoms?.nausea || state.data?.totals?.symptoms?.["no appetite"];
    panel.innerHTML = `<div class="grab"></div><h1>${soft ? "Gentle ideas" : "Ideas for your next meal"}</h1><p class="muted">Based on today's protein, fiber and how you feel.</p>
      ${r.safety_note ? `<div class="card idea-safety" role="note"><p class="small">${ic("alert", "sm")} ${esc(r.safety_note)}</p></div>` : ""}
      ${r.ideas.map((i) => `<div class="card idea"><b>${esc(i.name)}</b>
      <p class="small"><span class="pill">${Math.round(i.protein_g)} g protein</span> · ${Math.round(i.fiber_g)} g fiber</p><p class="small muted">${esc(i.why)}</p><p class="small muted">${esc(i.how)}</p></div>`).join("")}
      ${sourcesHtml(r.sources)}
      <p class="legal">General food ideas, not medical advice. If side effects are severe or don't stop, call your doctor.</p><button data-close>Close</button>`;
    panel.querySelectorAll(":scope > :not(.grab)").forEach((el) => el.classList.add("revealed-block"));
    // The ideas are shown. A failed account refresh must not replace them with an error (Codex C6).
    api("/me").then((me) => { if (state.me) state.me = me; }).catch(() => {}).finally(() => { if (state.tab === "today") today(); });
  } catch (e) { if (!e.quiet) { notify("WARNING"); panel.innerHTML = `<div class="grab"></div><div class="empty">${ic("alert")}${esc(e.message)}</div><button data-close>Close</button>`; } }
}

// ---------- dose schedule: weekly, every N days, or chosen weekdays ----------
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function scheduleSheet() {
  const cur = normSchedule(state.prefs.schedule);
  const mode = cur.weekdays ? "days" : cur.every === 7 ? "weekly" : "every";
  const panel = openSheet(`<h1>Dose schedule</h1><p class="muted">Match what your prescriber told you. ${BRAND} uses it for the shot strip and your reminder.</p>
    ${seg("smode", [["weekly", "Weekly"], ["every", "Every few days"], ["days", "Set days"]], mode).replace('class="seg"', 'class="seg fit"')}
    <div id="s-every" ${mode === "every" ? "" : "hidden"}><label for="s-n">Every how many days?</label><input id="s-n" type="number" inputmode="numeric" min="1" max="28" value="${cur.every && cur.every !== 7 ? cur.every : 10}"></div>
    <div id="s-days" ${mode === "days" ? "" : "hidden"}><label id="s-days-l">On which days?</label>
      <div class="seg days" role="group" aria-labelledby="s-days-l">${WEEKDAYS.map((d, i) => `<label><input type="checkbox" name="sday" value="${i}" ${cur.weekdays?.includes(i) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div></div>
    <p class="err" id="s-err" role="alert"></p><button class="big" id="s-save">Save</button>`, "Cancel");
  const q = (sel) => panel.querySelector(sel);
  panel.querySelectorAll('input[name="smode"]').forEach((r) => (r.onchange = () => { q("#s-every").hidden = r.value !== "every"; q("#s-days").hidden = r.value !== "days"; select(); }));
  q("#s-save").onclick = guard(async () => {
    const m = q('input[name="smode"]:checked').value;
    let next = { every: 7 };
    if (m === "every") {
      const n = Math.round(Number(q("#s-n").value));
      if (!(n >= 1 && n <= 28)) { q("#s-err").textContent = "Pick a number from 1 to 28."; return; }
      next = { every: n };
    } else if (m === "days") {
      const days = [...panel.querySelectorAll('input[name="sday"]:checked')].map((c) => Number(c.value));
      if (!days.length) { q("#s-err").textContent = "Pick at least one day."; return; }
      next = { weekdays: days };
    }
    await savePrefs({ schedule: normSchedule(next) });
    const every = next.weekdays ? Math.max(1, Math.round(7 / next.weekdays.length)) : next.every;
    const me = state.me;
    if (me?.medication && MEDICATIONS.includes(me.medication)) api("/me", { method: "PUT", body: { name: me.name || "", medication: me.medication, proteinGoal: me.proteinGoal, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, doseEveryDays: every } }).catch(() => {});
    closeSheet(); notify("SUCCESS"); toast(`Dose schedule: ${scheduleLabel(next)}.`, "check");
    const l = $("#sched-l"); if (l) l.textContent = scheduleLabel(next);
    scheduleReminders();
  });
}

// ---------- beta: feedback and the day-3 survey (stored privately on our server) ----------
const appBuild = () => String(CFG.build || "web");
function sendFeedback(screenName) {
  let shot = null;
  const panel = openSheet(`<h1>Send feedback</h1><p class="muted">What's broken, confusing or missing? It goes to the ${BRAND} team only.</p>
    <label for="fb-text">Your note</label><textarea id="fb-text" maxlength="500" rows="5" aria-describedby="fb-count"></textarea>
    <p class="small muted" id="fb-count">0 of 500</p>
    <div class="list"><button id="fb-shot">${ic("photos")}<span class="grow1" id="fb-shot-l">Add a screenshot (optional)</span>${ic("chevron-right", "chev")}</button></div>
    <p class="err" id="fb-err" role="alert"></p><button class="big" id="fb-send" disabled>Send</button>`, "Cancel");
  const text = panel.querySelector("#fb-text"), btn = panel.querySelector("#fb-send");
  text.oninput = () => { panel.querySelector("#fb-count").textContent = `${text.value.length} of 500`; btn.disabled = !text.value.trim() && !shot; };
  panel.querySelector("#fb-shot").onclick = async () => {
    const b64 = native && !DEMO ? await pickImage("photos", 800) : await pickFileInBrowser(800).catch(() => null);
    if (!b64) return;
    if (b64.length > 400000) { panel.querySelector("#fb-err").textContent = "That screenshot is too big. Try another one."; return; }
    shot = b64; panel.querySelector("#fb-shot-l").textContent = "Screenshot added"; btn.disabled = false; select();
  };
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      await api("/feedback", { body: { kind: "feedback", text: text.value.trim(), screen: screenName || state.tab, build: appBuild(), ...(shot ? { image: shot } : {}) } });
      track("feedback_sent"); closeSheet(); notify("SUCCESS"); toast("Thanks. Your feedback was sent.", "check");
    } catch (e) { panel.querySelector("#fb-err").textContent = e.message; btn.disabled = false; btn.textContent = "Send"; }
  };
}

const DAY3 = 3 * 864e5;
async function maybeSurvey(isToday) {
  const pr = state.prefs;
  if (!isToday || pr.surveyDone || state.offline) return;
  if (!pr.surveyFrom) { await savePrefs({ surveyFrom: Date.now() }); return; }
  if (Date.now() - pr.surveyFrom < DAY3 || pr.pendingMilestone) return;
  await new Promise((r) => setTimeout(r, 1500));
  if (!calmOnToday() || state.prefs.surveyDone) return; // next calm visit to Today
  await savePrefs({ surveyDone: true }); // shown once, answered or not
  const opts = (name, vals) => `<div class="seg" role="radiogroup" aria-label="${esc(name)}">${vals.map(([v, l]) => `<button type="button" role="radio" aria-checked="false" data-q="${name}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const panel = openSheet(`<h1>Three days in. How's it going?</h1><p class="muted">Five quick questions. It helps us fix what matters.</p>
    <label id="q1">How easy is logging a meal?</label>${opts("easy", [1, 2, 3, 4, 5].map((n) => [n, String(n)]))}
    <p class="small muted">1 is hard, 5 is easy.</p>
    <label id="q2">Did the protein numbers look right?</label>${opts("numbers", [["yes", "Yes"], ["mostly", "Mostly"], ["no", "No"]])}
    <label for="q-stop">What almost made you stop using it?</label><textarea id="q-stop" maxlength="500" rows="2"></textarea>
    <label id="q4">Would you pay for ${BRAND} Pro?</label>${opts("pay", [["yes", "Yes"], ["maybe", "Maybe"], ["no", "No"]])}
    <label for="q-change">One thing you'd change</label><textarea id="q-change" maxlength="500" rows="2"></textarea>
    <p class="err" id="sv-err" role="alert"></p><button class="big" id="sv-send">Send answers</button>`, "Not now");
  const answers = {};
  panel.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => {
    select(); answers[b.dataset.q] = b.dataset.q === "easy" ? +b.dataset.v : b.dataset.v;
    panel.querySelectorAll(`[data-q="${b.dataset.q}"]`).forEach((o) => { o.setAttribute("aria-checked", String(o === b)); o.classList.toggle("on", o === b); });
  }));
  panel.querySelector("#sv-send").onclick = guard(async (e) => {
    const stop = panel.querySelector("#q-stop").value.trim(), change = panel.querySelector("#q-change").value.trim();
    const body = { ...answers, ...(stop ? { stop } : {}), ...(change ? { change } : {}) };
    if (!Object.keys(body).length) { panel.querySelector("#sv-err").textContent = "Answer at least one question, or tap Not now."; return; }
    e.target.disabled = true;
    try { await api("/feedback", { body: { kind: "survey", screen: "survey", build: appBuild(), answers: body } }); closeSheet(); notify("SUCCESS"); toast("Thanks. That really helps.", "check"); }
    catch (err) { panel.querySelector("#sv-err").textContent = err.message; e.target.disabled = false; }
  });
}

// ---------- Progress ----------
function lineChart(points, { goal = null, w = 320, h = 140 } = {}) {
  if (points.length < 2) return "";
  // Honest scale (1.0.1): the range comes from the weigh-ins, padded 15% (at least 2 lb) and rounded to 5 lb, so real
  // loss shows as a slope. A far-off goal no longer squashes the line flat; it is drawn only if it falls nearby
  // (a label alone, above a line whose goal is below it, read as the wrong way round; the sentence under the chart says it).
  const xs = points.map((p) => p.x), ws = points.map((p) => p.y);
  const lo = Math.min(...ws), hi = Math.max(...ws), pad = Math.max(2, (hi - lo) * 0.15);
  let y0 = Math.floor((lo - pad) / 5) * 5, y1 = Math.ceil((hi + pad) / 5) * 5;
  const near = !!goal && goal >= y0 - (y1 - y0) * 0.25 && goal <= y1 + (y1 - y0) * 0.25;
  if (near) { y0 = Math.min(y0, Math.floor(goal / 5) * 5); y1 = Math.max(y1, Math.ceil(goal / 5) * 5); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const X = (x) => 8 + ((x - x0) / (x1 - x0 || 1)) * (w - 16), Y = (y) => 10 + (1 - (y - y0) / (y1 - y0 || 1)) * (h - 30);
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(" ");
  const area = `${d} L${X(x1).toFixed(1)} ${h - 20} L${X(x0).toFixed(1)} ${h - 20} Z`;
  const last = points[points.length - 1];
  const dl = (x) => shortDate(new Date(x).toISOString().slice(0, 10));
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Weight trend from ${points[0].y} to ${last.y} ${WU()}">
    <path class="area" d="${area}"/>
    ${near ? `<line class="goal-line" x1="8" x2="${w - 8}" y1="${Y(goal)}" y2="${Y(goal)}"/><text x="${w - 8}" y="${Math.max(12, Y(goal) - 6)}" text-anchor="end" class="lbl">Goal ${goal}</text>` : ""}
    <path class="line" d="${d}"/>
    <circle class="dot" cx="${X(last.x)}" cy="${Y(last.y)}" r="4"/>
    <text x="8" y="${h - 4}" class="lbl">${dl(points[0].x)}</text><text x="${w - 8}" y="${h - 4}" text-anchor="end" class="lbl">${dl(last.x)}</text></svg>`;
}
function levelChart(shots, medication) {
  const to = addDays(localDay(), 7), from = addDays(localDay(), -21);
  const lv = medLevels(shots.filter((s) => s.day >= addDays(from, -56)), medication, addDays(from, -56), to).slice(-57);
  if (!lv.some((p) => p.v > 0)) return "";
  const w = 320, h = 110, n = lv.length - 1, X = (i) => 6 + (i / n) * (w - 12), Y = (v) => 8 + (1 - v) * (h - 26);
  const todayI = n - 14; // 7 days (14 half-days) ahead
  const path = (a, b) => lv.slice(a, b + 1).map((p, i) => `${i ? "L" : "M"}${X(a + i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(" ");
  const shotXs = shots.filter((s) => s.day >= from && s.day <= localDay()).map((s) => { const i = lv.length - 1 - 14 - ((new Date(localDay()) - new Date(s.day)) / 864e5) * 2; return X(i); });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Estimated medicine level over the last 3 weeks">
    <path class="area" d="${path(0, todayI)} L${X(todayI)} ${h - 18} L${X(0)} ${h - 18} Z"/>
    <path class="line" d="${path(0, todayI)}"/>
    <path class="line" d="${path(todayI, n)}" stroke-dasharray="3 5" opacity=".5"/>
    ${shotXs.map((x) => `<circle cx="${x}" cy="${h - 10}" r="3" style="fill:var(--ink-2)"/>`).join("")}
    <line class="goal-line" x1="${X(todayI)}" x2="${X(todayI)}" y1="4" y2="${h - 16}"/>
    <text x="${X(todayI) + 6}" y="${h - 1}" text-anchor="start" class="lbl">Today</text></svg>`;
}

/** 28 protein-goal cells, Monday-aligned rows, ending with this week. */
function consistencyGrid(days, goal, now = localDay()) {
  const byDay = Object.fromEntries(days.map((d) => [d.day, d.protein_g]));
  const dow = (new Date(`${now}T12:00:00`).getDay() + 6) % 7, start = addDays(now, -dow - 21);
  const cells = Array.from({ length: 28 }, (_, i) => {
    const day = addDays(start, i), p = byDay[day] || 0;
    if (day > now) return `<div class="future" role="img" aria-label="${shortDate(day)}: upcoming"></div>`;
    const cls = p >= goal ? "hit" : p > 0 ? "some" : "";
    return `<div class="${cls}${day === now && now === localDay() ? " today" : ""}" role="img" aria-label="${shortDate(day)}: ${p >= goal ? "goal reached" : p > 0 ? `${Math.round(p)} g` : "nothing logged"}"></div>`;
  }).join("");
  return `<div class="grid28" role="group" aria-label="Protein goal, last 4 weeks">${cells}</div><div class="grid28-x" aria-hidden="true">${"MTWTFSS".split("").map((l) => `<span>${l}</span>`).join("")}</div><div class="grid28-key" aria-hidden="true"><span><i></i>Nothing logged</span><span><i class="some"></i>Some protein</span><span><i class="hit"></i>Goal reached</span></div>`;
}

/** Old charts say so: "You're offline. Last updated today at 2:12 PM" (row 42). */
function savedLine(at, why) {
  const day = localDay(new Date(at)), when = day === localDay() ? "today" : day === addDays(localDay(), -1) ? "yesterday" : shortDate(day);
  return `<p class="saved-line" role="status">${ic("cloud-off")}<span>${why === "offline" ? "You're offline." : "Couldn't refresh."} Last updated ${when} at ${new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></p>`;
}
const OLD = "old"; // progress(OLD) draws the charts at hand after a failed refresh, without asking again
async function progress(mode) {
  const gen = ++state.gen;
  // The last copy paints at once and the fresh one redraws behind it, so a tap on Progress never waits on the server.
  const fresh = state.hist && Date.now() - state.histAt < 180000, quick = !fresh && state.histLast;
  if (!fresh && !quick) screen.innerHTML = `<h1>Progress</h1><div class="skel" style="height:260px"></div><div class="skel" style="height:200px"></div><div class="skel" style="height:160px"></div>`;
  if (quick && mode !== OLD) history(true).then(() => { if (gen === state.gen && state.tab === "progress") progress(); }).catch((e) => {
    if (gen !== state.gen || state.tab !== "progress" || !state.me) return;
    state.histWhy = e.offline ? "offline" : "failed"; progress(OLD);
  });
  let h;
  const noteP = loadNote();
  try { h = quick ? state.histLast : await history(); if (gen !== state.gen || !state.me) return; } catch (e) {
    if (gen !== state.gen || !state.me) return;
    const kept = await store.json(K("hist"), null);
    if (gen !== state.gen || !state.me) return;
    if (kept?.h?.days && kept.at) { state.histLast = kept.h; state.histAt = kept.at; state.hist = null; state.histWhy = e.offline ? "offline" : "failed"; return progress(OLD); }
    screen.innerHTML = `<h1>Progress</h1><div class="card"><div class="empty">${ic("cloud-off")}${esc(e.message)}</div><button class="ghost" id="retry">Try again</button></div>`;
    $("#retry").onclick = () => progress(); return;
  }
  const g = h.goals, days = h.days;
  // Charts from an earlier day: the streak, the marked day and "last 7 days" belong to that day and say so.
  const old = quick && !!state.histWhy, asOf = old ? localDay(new Date(state.histAt)) : localDay(), past = old && asOf !== localDay(), to = shortDate(asOf);
  // A new person sees their own days only, not rows of zeros from before they joined (QA polish audit #5).
  const logged = (d) => d.protein_g > 0 || d.water_oz > 0 || d.shot || d.strength;
  const firstDay = days.find(logged)?.day;
  const since = [firstDay, state.me.firstDay, state.prefs.since].filter(Boolean).sort()[0] || localDay();
  const last14 = days.slice(-14).filter((d) => d.day >= since);
  const fewDays = days.filter(logged).length < 3;
  const startCard = `<div class="card"><div class="empty">${ic("chart")}Your progress starts here. After 3 days of logging you'll see your protein days, streaks and trends.</div></div>`;
  const ws = weightStats(myWeights(), state.prefs.goalWeight);
  const weights = myWeights().filter((w) => w.day >= addDays(localDay(), -180));
  const streak = proteinStreak(days, g.protein), best = Math.max(streak, bestStreak(days, g.protein));
  const goalDays = mergeGoalDays(state.prefs.goalDays, days, g.protein).length;
  // The history only reaches 8 weeks back. A milestone from before that stays earned, on this phone and on a new one.
  const got = new Set([...earnedBadges({ days, goals: g, weights: myWeights().length }), ...Object.entries(state.prefs.earned || {}).filter(([, d]) => d < addDays(asOf, -55)).map(([id]) => id)]);
  const shots = (await myShots()).filter((s) => s.label !== "pill");
  const note = await noteP;
  if (gen !== state.gen) return;
  const showLevel = !pill() && !stopped() && shots.length;
  const steps = pill() ? [] : doseSteps(shots);
  const pattern = !pill() ? cyclePattern(days) : { text: "" };
  const week = weekSummary(days, g);
  const max = Math.max(g.protein, ...last14.map((d) => d.protein_g)) || 1;
  const hit = last14.filter((d) => d.protein_g >= g.protein).length;
  const hits28 = days.slice(-28).filter((d) => d.protein_g >= g.protein).length;
  const keep = keeping(ws), range = keepRange(ws), ms = keep ? maintainStatus(myWeights(), range) : null;
  // iPhone finding 14: badges earned before dates were kept showed "Earned" alone; the first meal falls back to the first logged day.
  const firstMeal = days.find((d) => d.protein_g > 0)?.day;
  const earned = { ...(firstMeal ? { "first-meal": firstMeal } : {}), ...(state.prefs.earned || {}) };
  // A new phone or a first open after days away stamped every milestone with that day: the history knows better.
  if (!DEMO) for (const [id, d] of Object.entries(milestoneDates({ days, goals: g, weightDays: myWeights().map((w) => w.day) }))) if (!earned[id] || d < earned[id]) earned[id] = d;
  const miles = BADGES.slice().sort((x, y) => Number(got.has(y[0])) - Number(got.has(x[0])));
  const mileRow = ([id, name, how, icon]) => `<div class="milestone ${got.has(id) ? "on" : ""}">${ic(milestoneIcon(id, icon))}<div><b>${esc(name)}</b><span>${got.has(id) ? (earned[id] ? `Earned ${shortDate(earned[id])}` : "Earned") : esc(how)}</span></div></div>`;
  const newest = miles.filter((m) => got.has(m[0])).sort((x, y) => String(earned[y[0]] || "").localeCompare(String(earned[x[0]] || "")))[0];
  const milesTop = [newest, BADGES.find((m) => !got.has(m[0]))].filter(Boolean);
  screen.innerHTML = `<h1>Progress</h1>${old ? savedLine(state.histAt, state.histWhy) : ""}
    <div class="card">
      ${ws ? `<div class="stat"><div><div class="big-num">${ws.count > 1 ? `${ws.lost > 0 ? "−" : ws.lost < 0 ? "+" : ""}${Math.abs(W(ws.lost))}` : W(ws.latest)}<small>${WU()}</small></div><p class="small muted">${ws.count > 1 ? `${Math.abs(ws.pct)}% since ${shortDate(ws.first)}${ws.perWeek > 0 ? ` · ${W(ws.perWeek)} ${WU()} a week` : ""}` : "Starting weight. Weigh in weekly."}</p></div>
        <button class="small" id="weigh">Weigh in</button></div>
        ${lineChart(weights.map((w) => ({ x: new Date(`${w.day}T12:00:00`).getTime(), y: W(w.lb) })), { goal: W(state.prefs.goalWeight) })}
        ${ws.toGo != null ? `<p class="small muted">${ws.toGo > 0 ? `${W(ws.toGo)} ${WU()} to your ${W(state.prefs.goalWeight)} ${WU()} goal.` : "You reached your goal weight."}</p>` : ""}
        ${ws.regain && !keep ? `<p class="hint">${ic("info")}<span>Up a little from your low of ${W(ws.lowest)} ${WU()}. Common when doses change. Keep protein and strength steady, and tell your doctor if it keeps climbing.</span></p>` : ""}`
      : `<div class="weekhead"><b>Weight</b></div><div class="empty">${ic("scale")}Weigh in once a week. Your trend shows up here, smoothed so one day never worries you.</div><div class="center"><button class="small" id="weigh">Weigh in</button></div>`}
    </div>
    ${fewDays ? startCard : `<div class="card"><div class="weekhead"><b>Protein goal, ${past ? `4 weeks to ${to}` : "last 4 weeks"}</b>${streak && !past ? `<span class="pill">${streak}-day streak</span>` : `<span class="pill neutral">${hits28} of 28 days</span>`}</div>
      ${consistencyGrid(days, g.protein, asOf)}
      <div class="stats"><div><b>${streak}</b><span>${past ? `Streak on ${to}` : "Current streak"}</span></div><div><b>${best}</b><span>Best streak</span></div><div><b>${goalDays}</b><span>Goal days</span></div></div>
    </div>`}
    ${showLevel ? `<div class="card"><div class="weekhead"><b>Your shot cycle</b><span class="small muted">${esc(state.me.medication || "")}</span></div>
      ${levelChart(shots, state.me.medication) || `<p class="small muted">${knownDrug(state.me.medication) ? "Log a shot to see your curve." : "The curve is only drawn for Ozempic, Wegovy, Mounjaro and Zepbound, where the half-life is published."}</p>`}
      <p class="small muted">A rough estimate from your logged shots and the medicine's published half-life. Not a blood test. <button class="link small" id="howlv">How this works</button></p>
      ${pattern.text ? `<p class="hint">${ic("info")}<span>${esc(pattern.text)}</span></p>` : `<p class="small muted">Log how you feel for 2 shot weeks and ${BRAND} shows which days tend to be harder.</p>`}</div>` : ""}
    ${shots.length && !pill() ? `<div class="card" id="recent-shots"><div class="weekhead"><b>Recent shots</b><span class="small muted">Tap one to fix it</span></div>
      <ul class="shot-list">${shots.slice(0, 5).map((x, i) => { const p = parseShot(x.label); return `<li><button type="button" class="shot-row" data-shot="${i}"${x.id == null ? " disabled" : ""}><span><b>${esc(shortDate(x.day))}</b><small>${esc([p.dose, p.site].filter(Boolean).join(" · ") || "No site or dose")}</small></span>${ic("chevron-right", "sm")}</button></li>`; }).join("")}</ul></div>` : ""}
    ${photosCard()}
    ${keep ? `<div class="card"><div class="weekhead"><b>Holding steady</b><button class="link small" id="range">${range ? `${W(range.low)}–${W(range.high)} ${WU()}` : "Set range"}</button></div>
      ${ms ? `<p><b class="${ms.state === "in" ? "good" : "warn"}">${ms.state === "in" ? "In your range" : ms.state === "above" ? `${W(ms.over)} ${WU()} above your range` : "Below your range"}</b></p>
      <p class="small muted">In range on ${ms.inRange} of <span class="nb">${ms.of} weigh-in${ms.of === 1 ? "" : "s"}</span> in the last 4 weeks.</p>
      ${ms.state === "above" ? `<p class="hint">${ic("info")}<span>Small and early is the easy time to steer: protein first, two strength days, and tell your doctor if it keeps climbing.</span></p>` : ""}` : `<p class="small muted">Weigh in weekly to see how often you stay in range.</p>`}
      <div class="actions"><button class="ghost" id="plan">My plan to hold steady</button></div></div>` : ""}
    ${myWeights().some((w) => w.ids.length) ? `<div class="card" id="weigh-ins"><div class="weekhead"><b>Weigh-ins</b><span class="small muted">Tap one to fix it</span></div>
      <ul class="shot-list">${myWeights().slice(-5).reverse().map((w) => `<li><button type="button" class="shot-row" data-wday="${esc(w.day)}"${w.ids.length ? "" : " disabled"}><span><b>${esc(shortDate(w.day))}</b><small>${esc(`${W(w.lb)} ${WU()}${w.waist != null ? ` · waist ${L(w.waist)} ${LU()}` : ""}`)}</small></span>${ic("chevron-right", "sm")}</button></li>`).join("")}</ul></div>` : ""}
    ${steps.length ? `<div class="card" id="dose-steps"><div class="weekhead"><b>Dose steps</b><span class="small muted">From your shot log</span></div>
      <div class="nu-hist plain"><ol>${steps.map((st, i) => `<li${i === steps.length - 1 ? ' class="on"' : ""}><i></i><span><strong>${st.mg} mg</strong>${i === steps.length - 1 ? "Since" : "From"} ${esc(shortDate(st.from))} · ${st.count} ${st.count === 1 ? "shot" : "shots"}</span></li>`).join("")}</ol></div>
      <p class="small muted">What you logged, not advice. ${BRAND} never works out doses.</p></div>` : ""}
    ${note?.headline ? `<div class="card note${isPro() ? "" : " locked"}" id="note-p"${isPro() ? "" : ' role="button" tabindex="0" data-see-pro="note"'}><div class="weekhead"><b>This week's note</b><span class="small muted">${esc(shortDate(note.week_start))}</span></div>
      <h3 class="note-head">${esc(note.headline)}</h3>${isPro() ? "" : `<p class="note-lock"><span>Read your weekly review and plan ahead.</span>${ic("chevron-right")}</p>`}<dl class="note-rows"${isPro() ? "" : " hidden"}><dt>Win</dt><dd>${esc(note.win || "")}</dd><dt>Watch</dt><dd>${esc(note.watch || "")}</dd><dt>This week</dt><dd>${esc(note.focus || "")}</dd></dl>${isPro() ? sourcesHtml(note.sources) : ""}</div>` : ""}
    ${week ? `<div class="card summary"><div class="weekhead"><b>${past ? "Saved week" : "This week"}</b><span class="small muted">${past ? `7 days to ${to}` : "Last 7 days"}</span></div>
      <ul>${week.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
    ${!past && days.some((d) => d.day >= addDays(localDay(), -6) && d.protein_g >= g.protein) ? `<div class="actions"><button class="ghost" id="share-week">${ic("share", "sm")}Share my week</button></div>` : ""}
    ${fewDays ? "" : `<div class="card"><div class="weekhead"><b>Protein, ${past ? `${last14.length} days to ${to}` : `last ${last14.length} days`}</b><span class="small muted">Goal on ${hit} of ${last14.length} days</span></div>
      <div class="bars" role="img" aria-label="Protein goal reached on ${hit} of the last ${last14.length} days">${last14.map((d) => `<div class="${d.protein_g >= g.protein ? "hit" : ""}" style="height:${Math.round((d.protein_g / max) * 100)}%"></div>`).join("")}<span class="goal-line" data-label="${Math.round(g.protein)} g" aria-hidden="true" style="bottom:${Math.round((g.protein / max) * 100)}%"></span></div>
      <div class="bars-x" aria-hidden="true">${last14.map((d) => `<span class="${d.day === localDay() ? "now" : ""}">${+d.day.slice(8)}</span>`).join("")}</div></div>
    <details class="more"><summary>Day by day</summary><table><tr><th>Day</th><th>Protein</th><th>Water</th><th aria-label="Logged"></th></tr>
      ${last14.slice().reverse().map((d) => `<tr><td>${esc(document.documentElement.hasAttribute("data-big-type") ? dayShort(d.day) : dayTitle(d.day))}</td><td>${Math.round(d.protein_g)} g</td><td>${Math.round(d.water_oz)} oz</td><td>${d.shot ? `<span aria-label="${pill() ? "Pill" : "Shot"}">${ic(pill() ? "pill" : "syringe", "sm")}</span>` : ""}${d.strength ? `<span aria-label="Strength">${ic("dumbbell", "sm")}</span>` : ""}${Object.keys(d.symptoms || {}).length ? `<span aria-label="Side effects">${ic("alert", "sm")}</span>` : ""}</td></tr>`).join("")}</table></details>`}
    <div class="card"><div class="weekhead"><b>Milestones</b><span class="small muted">${got.size} of ${BADGES.length}</span></div>
      <div class="milestones">${milesTop.map(mileRow).join("")}</div>
      <details class="fold"><summary>All milestones</summary><div class="milestones">${miles.filter((m) => !milesTop.includes(m)).map(mileRow).join("")}</div></details>
    </div>
    <div class="list">${listRow("doc", "file", "Summary for your doctor")}${listRow("csv", "share", "Export data (CSV)")}</div>
    <p class="small muted center foot-note">Both are free. Your data is yours.</p>${TAB_FOOT}`;
  countUp(screen);
  $("#range")?.addEventListener("click", rangeSheet);
  $("#plan")?.addEventListener("click", keepPlan);
  wireSeePro(screen);
  $("#howlv")?.addEventListener("click", howLevels);
  $("#csv").onclick = exportCSV;
  $("#share-week")?.addEventListener("click", () => shareWeek(days, g));
  // Codex C3: every recent shot can be changed or deleted from here, long after its Undo.
  screen.querySelectorAll("[data-wday]").forEach((b) => { b.onclick = () => { const w = myWeights().find((x) => x.day === b.dataset.wday); if (w?.ids.length) weighIn(w); }; });
  screen.querySelectorAll("[data-shot]").forEach((b) => { b.onclick = () => { const x = shots[Number(b.dataset.shot)]; if (x?.id != null) shotSheet({ id: x.id, day: x.day, label: x.label }); }; });
  $("#weigh").onclick = weighIn;
  wirePhotos();
  $("#doc").onclick = () => {
    // Item 22 (sheet 20): the summary is read in sections (dose, side effects, weight, eating); the same facts
    // go out as text and PDF. Only what was logged, with counts and dates. No advice.
    const d28 = days.slice(-28);
    const rep = doctorReport({ days: d28, shots: pill() ? [] : shots, weights: myWeights(), goals: g, schedule: state.prefs.schedule });
    const text = doctorSummary(d28, g, state.me.medication, { weight: ws, pattern: pattern.text, more: doctorReportLines(rep) });
    if (!rep) return toast("Nothing logged yet.");
    const has = (rep.dose.shots || rep.effects.length || rep.weight || rep.eating.foodDays || rep.eating.waterDays);
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const who = [`${shortDate(rep.from)} – ${shortDate(rep.to)}`, state.me.name, [state.me.medication, pill() || !state.me.medication ? "" : scheduleLabel(state.prefs.schedule).toLowerCase()].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
    const wt = rep.weight, wk = wt ? Math.round((new Date(`${wt.last}T12:00:00`) - new Date(`${wt.first}T12:00:00`)) / 6048e5) : 0;
    const doseSec = pill() ? (d28.some((d) => d.shot) ? `<section class="card doc-sec" id="doc-dose"><p class="eyebrow" role="heading" aria-level="2">Dose</p><p>Pill logged on ${plural(d28.filter((d) => d.shot).length, "day")} of ${d28.length}.</p></section>` : "")
      : rep.dose.shots || rep.dose.steps.length ? `<section class="card doc-sec" id="doc-dose"><p class="eyebrow" role="heading" aria-level="2">Dose</p>
        ${rep.dose.steps.length ? `<div class="nu-hist plain"><ol>${rep.dose.steps.map((st, i, all) => `<li${i === all.length - 1 ? ' class="on"' : ""}><i></i><span><strong>${st.mg} mg</strong>${esc(st.count > 1 ? `${shortDate(st.from)} – ${shortDate(st.last)}` : `From ${shortDate(st.from)}`)} · ${plural(st.count, "shot")}${st.stepUp ? " · step-up" : st.stepDown ? " · step-down" : ""}</span></li>`).join("")}</ol></div>` : ""}
        <p class="small muted">${plural(rep.dose.shots, "dose")} logged in these 4 weeks${rep.dose.gaps ? `, with ${plural(rep.dose.gaps, "gap")} longer than ${rep.dose.every + 3} days` : ""}.${rep.dose.sites.length ? ` Sites used: ${esc(rep.dose.sites.join(", ").toLowerCase())}.` : ""}</p></section>` : "";
    const fxSec = `<section class="card doc-sec" id="doc-fx"><p class="eyebrow" role="heading" aria-level="2">Side effects</p>
      ${rep.effects.length ? rep.effects.map((e) => `<div class="doc-row"><span><b>${esc(cap(e.name))}</b>${e.note ? `<small>${esc(e.note)}</small>` : ""}</span><span>${plural(e.days, "day")}</span></div>`).join("") : `<p>None logged.</p>`}
      <p class="small muted">Days without a check-in are not counted as symptom-free.</p></section>`;
    const wtSec = wt ? `<section class="card doc-sec" id="doc-wt"><p class="eyebrow" role="heading" aria-level="2">Weight</p>
      ${wt.count > 1 ? `<p class="doc-big">${W(wt.start)} <i>→</i> ${W(wt.latest)} <small>${WU()}</small></p><p class="small muted">${wt.change < 0 ? "−" : wt.change > 0 ? "+" : ""}${Math.abs(W(wt.change))} ${WU()} in ${plural(Math.max(1, wk), "week")}${wt.perWeek ? ` · about ${Math.abs(W(wt.perWeek))} ${WU()} a week` : ""} · <span class="nb">${plural(wt.count, "weigh-in")}</span></p>
        ${lineChart(wt.points.map((w) => ({ x: new Date(`${w.day}T12:00:00`).getTime(), y: W(w.lb) })), { h: 96 })}` : `<p class="doc-big">${W(wt.latest)} <small>${WU()}</small></p><p class="small muted">One weigh-in, ${esc(shortDate(wt.last))}.</p>`}</section>` : "";
    const ea = rep.eating;
    const eatSec = ea.foodDays || ea.waterDays ? `<section class="card doc-sec" id="doc-eat"><p class="eyebrow" role="heading" aria-level="2">Eating</p>
      ${ea.foodDays ? `<div class="doc-row"><span><b>Protein</b><small>Goal ${Math.round(ea.proteinGoal)} g · reached on ${ea.goalDays} of ${plural(ea.foodDays, "logged day")}</small></span><span>${ea.protein} g a day</span></div>
      <div class="doc-row"><span><b>Fiber</b><small>Goal ${Math.round(ea.fiberGoal)} g</small></span><span>${ea.fiber} g a day</span></div>` : ""}
      ${ea.waterDays ? `<div class="doc-row"><span><b>Water</b><small>Goal ${V(ea.waterGoal)} ${VU()} · ${plural(ea.waterDays, "logged day")}</small></span><span>${V(ea.water)} ${VU()} a day</span></div>` : ""}
      ${ea.strengthDays ? `<div class="doc-row"><span><b>Strength training</b></span><span>${plural(ea.strengthDays, "day")}</span></div>` : ""}
      <p class="small muted">Nutrition numbers are estimates.</p></section>` : "";
    const panel = openSheet(`<h1>Summary for your doctor</h1><p class="muted" id="doc-who">${esc(who)}</p>
      ${has ? `${doseSec}${fxSec}${wtSec}${eatSec}<p class="small muted center">Made from what you logged in ${BRAND}. Not a medical record.</p>` : `<div class="empty">${ic("file")}Nothing logged in the last 4 weeks yet. Log meals, shots or how you feel and they show up here.</div>`}
      <textarea rows="6" readonly hidden id="doc-text" aria-label="Summary text">${esc(text)}</textarea>
      <div class="actions"><button class="big" id="pdf">${ic("share", "sm")}Share as PDF</button><button class="ghost" id="copy">Copy text</button></div>`);
    panel.querySelector("#pdf").onclick = async () => {
      const day = localDay();
      const pdf = textPdf("My GLP-1 summary", `Made on ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}\n\n${text}`, { footer: `Made with ${BRAND}. Not medical advice` });
      const name = `GLP-1-summary-${day}.pdf`;
      try {
        if (P.Filesystem && P.Share && !DEMO) {
          const f = await P.Filesystem.writeFile({ path: name, data: btoa(pdf), directory: "CACHE" });
          await P.Share.share({ title: "My GLP-1 summary", files: [f.uri], dialogTitle: "Send to your doctor or save" });
        } else {
          const bytes = Uint8Array.from(pdf, (c) => c.charCodeAt(0));
          const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), download: name });
          document.body.append(a); a.click(); a.remove(); toast("PDF saved", "check");
        }
      } catch (e) { if (!/cancel/i.test(e?.message || "")) fail("Couldn't make the PDF."); }
    };
    panel.querySelector("#copy").onclick = async () => {
      try { await navigator.clipboard.writeText(text); toast("Copied", "check"); }
      catch { try { if (P.Share) await P.Share.share({ title: "My GLP-1 log", text, dialogTitle: "Share with your doctor" }); else if (navigator.share) await navigator.share({ text }); } catch {} }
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
  return `<div class="card"><div class="weekhead"><b>Progress photos</b><span class="pill neutral">${ic("lock", "sm")}On this phone</span></div>
    ${list.length ? `<div class="thumbs">${last.map((p) => `<button data-ph="${esc(p.id)}" aria-label="Photo from ${esc(photoDay(p.day))}"><img alt=""><span>${esc(photoDay(p.day).replace(/,? \d{4}$/, ""))}</span></button>`).join("")}</div>`
      : `<p class="small muted">Same spot, same light, once a month. The scale misses a lot; photos show it. They stay on this phone and are never uploaded or backed up, so a new phone may not have them.</p>`}
    <div class="actions"><button class="ghost" id="addph">${ic("plus", "sm")}Add a photo</button>${pair ? `<p class="center"><button class="link" id="cmp">Compare</button></p>` : ""}</div></div>`;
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
      tap(); toast(state.prefs.photos.length > 1 ? "Saved. Tap Before and now to compare." : "First photo saved.", "check");
      if (state.tab === "progress") progress();
    } catch (e) { fail(`Couldn't save the photo: ${e?.message || "unknown error"}`); }
  };
  if (!native) return go("photos");
  const panel = openSheet(`<h1>Progress photo</h1><p class="muted">Tip: same spot, same light, same clothes each time. It stays on this phone and isn't backed up, so a new phone may not have it.</p>
    <div class="list"><button id="cam">${ic("camera")}<span>Take a photo</span>${ic("chevron-right", "sm")}</button><button id="lib">${ic("photos")}<span>Choose from photos</span>${ic("chevron-right", "sm")}</button></div>`);
  panel.querySelector("#cam").onclick = () => go("camera");
  panel.querySelector("#lib").onclick = () => go("photos");
}

async function viewPhoto(id) {
  const p = (state.prefs.photos || []).find((x) => x.id === id); if (!p) return;
  const panel = openSheet(`<h1>${esc(photoDay(p.day))}</h1>${p.lb ? `<p class="muted">${W(p.lb)} ${WU()} that day</p>` : ""}
    <img class="photo-big" alt="Progress photo"><button class="danger" id="delph">Delete photo</button>`);
  const src = await photoFiles.load(id); if (src) panel.querySelector("img").src = src;
  const del = panel.querySelector("#delph");
  del.onclick = async () => {
    if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "Tap again to delete for good"; return; }
    await photoFiles.remove(id);
    await savePrefs({ photos: dropPhoto(state.prefs.photos, id) });
    closeSheet(); toast("Photo deleted", "check"); progress();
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
    panel.querySelector("#cmpnote").textContent = p2 ? `${p2.days ? `${p2.days} day${p2.days === 1 ? "" : "s"} apart` : "Same day"}${p2.lost > 0 ? ` · ${W(p2.lost)} ${WU()} down` : ""}. Slide to see the change.` : "Pick two photos.";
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
    const csv = toCSV(mergeDays(r.days, state.outbox), myWeights(), await myShots(), state.me.medication || "");
    const name = `${FILE_NAME}-${to}.csv`;
    if (P.Filesystem && P.Share && !DEMO) {
      const f = await P.Filesystem.writeFile({ path: name, data: csv, directory: "CACHE", encoding: "utf8" });
      await P.Share.share({ title: `My ${BRAND} data`, files: [f.uri], dialogTitle: "Save or send your data" });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name; a.click();
      toast("Spreadsheet saved", "check");
    }
  } catch (e) { if (!/cancel/i.test(e?.message || "")) toast(e?.message || "Couldn't export."); }
}

// ---------- You ----------
// ---------- Sately 6b (spec 11): Monday note, coach memory, photo ranges, weekly share card, rating ----------
const CONFIDENCE = { low: "Estimate", medium: "Good guess", high: "Clear view, estimated portion" };
// A described meal has no picture, so it never says "view" (real-iPhone pass, build 2612200044).
const CONFIDENCE_WORDS = { ...CONFIDENCE, high: "Clear description, estimated portion" };
const confidenceWord = (m, photo) => (photo ? CONFIDENCE : CONFIDENCE_WORDS)[m.confidence];
let keptAwake = false;
function awake(on) {
  if (on === keptAwake || !P.KeepAwake) return;
  keptAwake = on;
  Promise.resolve().then(() => (on ? P.KeepAwake.keepAwake() : P.KeepAwake.allowSleep())).catch(() => {});
}
async function saveRange(id, r) {
  const all = Object.entries(state.prefs.ranges || {}).filter(([k]) => k !== String(id)).slice(-59);
  await savePrefs({ ranges: Object.fromEntries([...all, [String(id), r]]) });
}
// The latest Monday note. Cached on the phone; refreshed at most every 10 minutes. Never throws.
async function loadNote(force) {
  if (!force && state.noteAt && Date.now() - state.noteAt < 600000) return state.note;
  const uid = state.uid;
  try {
    const r = await api("/insights/latest");
    state.note = r?.insight?.headline ? r.insight : null; state.noteAt = Date.now();
    if (state.uid) store.put(K("note"), state.note).catch(() => {});
  } catch { if (uid !== state.uid) return null; state.noteAt = Date.now() - 480000; if (state.note === undefined) state.note = await store.json(K("note"), null); } // retry in 2 minutes
  return state.note ?? null;
}
const noteGone = new Set(); // shown in this session: stays until the app restarts, so it never vanishes mid-read
function noteShows(n, isToday) {
  if (!n?.headline || !isToday || !n.week_start) return false;
  if (state.prefs.noteGone === n.week_start || localDay() > addDays(n.week_start, 6)) return false; // last week's note lives on Progress
  return !n.seen || state.prefs.noteKeep === n.week_start || noteGone.has(n.week_start);
}
const words = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
// Same advice twice: the focus card wins and the note's "This week" row is left empty (CSS hides it).
function sameIdea(a, b) {
  const A = new Set(words(a)), B = words(b);
  if (!A.size || !B.length) return false;
  return B.filter((w) => A.has(w)).length / Math.min(A.size, B.length) >= 0.6;
}
async function markNoteSeen(n) {
  if (n.seen) return;
  n.seen = true; noteGone.add(n.week_start);
  $("#note")?.removeAttribute("data-unseen");
  if (state.uid) store.put(K("note"), n).catch(() => {});
  api("/insights/latest", { method: "POST", body: {} }).catch(() => {});
}
let noteObs = null;
function wireNote(n) {
  noteObs?.disconnect(); noteObs = null;
  const el = $("#note"); if (!el) return;
  if (!n.seen) noteGone.add(n.week_start);
  // Seen after 2 seconds at least half in view, or on "Got it".
  if (!n.seen && "IntersectionObserver" in window) {
    let t = null;
    noteObs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!t) t = setTimeout(() => { markNoteSeen(n); noteObs?.disconnect(); }, 2000); }
      else { clearTimeout(t); t = null; }
    }, { threshold: 0.5 });
    noteObs.observe(el);
  }
  $("#note-ok").onclick = async () => {
    tap(); markNoteSeen(n); noteGone.delete(n.week_start);
    await savePrefs({ noteGone: n.week_start, noteKeep: null });
    if (reduceMotion()) return el.remove();
    el.style.transition = "opacity var(--d-base) var(--ease)"; el.style.opacity = "0"; setTimeout(() => el.remove(), 260);
  };
  $("#note-keep")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget; // currentTarget is null once the await below returns
    select(); await savePrefs({ noteKeep: n.week_start }); btn.remove(); toast("Kept on Today until Sunday.", "check");
  });
}

// What the coach knows: likes, foods to avoid and a short note (GET/PUT /prefs).
const coachCount = (c) => { const k = (c.likes?.length || 0) + (c.avoid?.length || 0) + (c.notes?.trim() ? 1 : 0); return k ? `${k} item${k === 1 ? "" : "s"}` : "Nothing yet. Tell your AI coach what you like."; };
// Locked Pro cards (spec 18): the whole card opens the offer, by tap or Enter/Space.
function wireSeePro(root) {
  root.querySelectorAll("[data-see-pro]").forEach((b) => {
    const go = () => { track("pro_tap", { from: b.dataset.seePro }); showPaywall(); };
    b.onclick = go; b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });
}
// Pro (6.9): test builds without RevenueCat have everything on; otherwise the subscription decides.
const isPro = () => !CFG.rcKey || !!state.me?.access?.subscribed;
async function loadCoach() { try { state.coach = await api("/prefs"); } catch {} return state.coach; }
async function coachMemory() {
  const panel = openSheet(working("Loading your food preferences"), "Close", { bar: true });
  const c = (await loadCoach()) || null;
  if (!c) { panel.innerHTML = `<div class="grab"></div><div class="empty">${ic("cloud-off")}Couldn't load this right now. Try again when you're online.</div><button data-close>Close</button>`; return; }
  panel.classList.add("coach-memory");
  const d = { likes: [...(c.likes || [])], avoid: [...(c.avoid || [])], notes: c.notes || "" };
  // 6.9 (spec 18 + server PRO_PLAN): without Pro, saved items stay readable and removable (saved at once, with Undo);
  // likes and the note are Pro, while foods to skip stay free to add because they can be allergies (server keeps avoids free).
  const LIMIT = 12, MAXLEN = 40, NOTE = 300, pro = isPro();
  const chipsOf = (k) => d[k].map((x, i) => `<button type="button" class="chip" data-k="${k}" data-i="${i}" aria-label="Remove ${esc(x)}"><span>${esc(x)}</span>${ic("x")}</button>`).join("");
  const group = (k, label) => `<label id="cl-${k}" for="ci-${k}">${label}</label><div class="chips editable" role="group" aria-labelledby="cl-${k}" id="cg-${k}">${chipsOf(k)}</div>
    <input class="chip-input" id="ci-${k}"${pro || k === "avoid" ? "" : " hidden"} maxlength="${MAXLEN}" placeholder="${d[k].length >= LIMIT ? "12 is the limit" : "Add a food"}" ${d[k].length >= LIMIT ? "disabled" : ""} enterkeyhint="done" autocomplete="off" autocapitalize="sentences">`;
  // Food preferences (spec 16 §6): preferences, not allergy safety. Save is the checkmark in the sheet bar.
  panel.innerHTML = `<div class="grab"></div><div class="sheet-bar"><button type="button" class="round" data-close aria-label="Close">${ic("x")}</button>${pro ? `<button type="button" class="round ok" id="cm-save" aria-label="Save">${ic("check")}</button>` : ""}</div>
    <h1>Food preferences</h1><p class="lede">${pro ? "Your AI coach uses these for meal ideas and your Monday note. Change them any time." : "Your saved preferences stay here, and you can remove them anytime. With Pro, you can add more and your AI coach uses them in meal ideas."}</p>
    ${group("likes", "Foods you like")}${group("avoid", "Foods to skip")}
    ${pro ? `<label for="cm-note">Anything else</label><textarea id="cm-note" maxlength="${NOTE}" rows="3" placeholder="I work nights, or I'm trying to eat more fish">${esc(d.notes)}</textarea>
    <span class="count" id="cm-count" aria-live="polite"></span>` : d.notes ? `<label>Anything else</label><p class="cm-note-ro">${esc(d.notes)}</p>` : ""}
    <p class="err" id="cm-err" role="alert"></p>
    ${pro ? `<button type="button" class="danger-link" id="cm-clear">Clear all</button>` : `<button class="small" id="cm-pro">${ic("plus", "sm")}Add preferences<span class="pro-word">Pro</span></button>`}`;
  const dirty = () => (panel.dataset.dirty = "1");
  const q = (sel) => panel.querySelector(sel);
  let pendingSave = null; // a free user's removal waiting until its Undo has gone
  // Without Pro there's no Save: each change is saved at once (removals with Undo).
  const saveNow = async () => { try { state.coach = await api("/prefs", { method: "PUT", body: d }); q("#cm-err").textContent = ""; const el = $("#coachmem-n"); if (el) el.textContent = coachCount(state.coach); return true; } catch (e) { q("#cm-err").textContent = e.message; return false; } };
  const count = () => { if (!pro) return; const n = q("#cm-note").value.length, el = q("#cm-count"); el.textContent = n >= 250 ? `${n} / ${NOTE}` : ""; el.classList.toggle("near", n >= 280); };
  const redraw = (k) => {
    q(`#cg-${k}`).innerHTML = chipsOf(k);
    const inp = q(`#ci-${k}`), full = d[k].length >= LIMIT;
    inp.disabled = full; inp.placeholder = full ? "12 is the limit" : "Add a food";
    wireChips(k);
  };
  const wireChips = (k) => q(`#cg-${k}`).querySelectorAll(".chip").forEach((b) => (b.onclick = async () => {
    const i = +b.dataset.i, [gone] = d[k].splice(i, 1); select(); redraw(k);
    if (pro) { dirty(); q(`#ci-${k}`).focus(); return; }
    // The server treats putting a like back as adding one (Pro), so a removal is only saved once Undo is no
    // longer offered: Undo just puts the chip back, and nothing that was saved changes.
    clearTimeout(pendingSave);
    const commit = () => { pendingSave = null; if (!$("#toast").hidden && $("#toast .undo")) $("#toast").hidden = true; saveNow(); };
    pendingSave = setTimeout(commit, 6000);
    toast(`Removed ${gone}`, "", { undo: async () => { d[k].splice(Math.min(i, d[k].length), 0, gone); redraw(k); }, undoneText: "Put back" });
  }));
  for (const k of ["likes", "avoid"]) {
    wireChips(k);
    q(`#ci-${k}`).addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const v = e.target.value.trim().replace(/\s+/g, " ").slice(0, MAXLEN);
      if (!v || d[k].length >= LIMIT) return;
      const dup = d[k].findIndex((x) => x.toLowerCase() === v.toLowerCase());
      if (dup >= 0) { // no shake on errors: the chip that's already there flashes instead
        const el = q(`#cg-${k} [data-i="${dup}"]`); el?.classList.add("flash"); setTimeout(() => el?.classList.remove("flash"), 160);
        e.target.value = ""; return;
      }
      d[k].push(v); e.target.value = ""; tap(); redraw(k); q(`#ci-${k}`).focus();
      if (pro) dirty(); else saveNow();
    });
  }
  q("#cm-pro")?.addEventListener("click", () => { track("pro_tap", { from: "memory" }); closeSheet(); setTimeout(() => showPaywall(), 300); });
  if (!pro) return;
  q("#cm-note").oninput = () => { dirty(); count(); }; count();
  for (const k of ["likes", "avoid"]) q(`#ci-${k}`).addEventListener("input", dirty);
  q("#cm-save").onclick = guard(async () => {
    for (const k of ["likes", "avoid"]) { const v = q(`#ci-${k}`).value.trim().slice(0, MAXLEN); if (v && d[k].length < LIMIT && !d[k].some((x) => x.toLowerCase() === v.toLowerCase())) d[k].push(v); }
    d.notes = q("#cm-note").value.slice(0, NOTE);
    try { state.coach = await api("/prefs", { method: "PUT", body: d }); }
    catch (e) { q("#cm-err").textContent = e.message; return; }
    closeSheet(true); notify("SUCCESS"); toast("Food preferences saved.", "check"); if (state.tab === "settings") settings();
    const el = $("#coachmem-n"); if (el) el.textContent = coachCount(state.coach);
  });
  q("#cm-clear").onclick = () => {
    const p2 = openSheet(`<h1>Clear your food preferences?</h1><p>Foods you like, foods to skip and your note are deleted. This can't be undone.</p>
      <div class="actions"><button class="danger" id="cm-yes">Clear all</button></div>`, "Close", { bar: true });
    p2.querySelector("#cm-yes").onclick = guard(async () => {
      try { state.coach = await api("/prefs", { method: "PUT", body: { likes: [], avoid: [], notes: "" } }); }
      catch (e) { fail(e.message); return; }
      closeSheet(true); toast("Cleared", "check");
      if (state.tab === "settings") settings();
    });
  };
}

// Weekly share card (spec 11 §5): 1080×1920 on #0B0B0F whatever the theme. No absolute weight, no medicine name.
function weekShareData(days, g) {
  const end = localDay(), start = addDays(end, -6);
  const wk = days.filter((d) => d.day >= start && d.day <= end);
  const byDay = Object.fromEntries(wk.map((d) => [d.day, d]));
  const dots = Array.from({ length: 7 }, (_, i) => (byDay[addDays(start, i)]?.protein_g || 0) >= g.protein);
  const ws = myWeights().filter((w) => w.day <= end).sort((a, b) => (a.day < b.day ? -1 : 1));
  const latest = ws[ws.length - 1], before = [...ws].reverse().find((w) => w.day <= addDays(end, -6) && w !== latest);
  const change = latest && before ? Math.round((latest.lb - before.lb) * 10) / 10 : null;
  const a = new Date(`${start}T12:00:00`), b = new Date(`${end}T12:00:00`);
  const mo = (x) => x.toLocaleDateString("en-US", { month: "short" });
  const dates = `${mo(a)} ${a.getDate()} to ${mo(a) === mo(b) ? "" : `${mo(b)} `}${b.getDate()}`;
  return { dates, hit: dots.filter(Boolean).length, strength: wk.reduce((n, d) => n + (d.strength || 0), 0), dots, change,
    letters: dots.map((_, i) => "SMTWTFS"[new Date(`${addDays(start, i)}T12:00:00`).getDay()]),
    trend: change == null ? null : change <= -0.5 ? "down" : change >= 0.5 ? "up" : "steady" };
}
// Row 19 (Design, Dec 24): the app's own sky, and no "GLP-1", so sharing never tells the medicine.
// What people must read sits between y 250 and y 1650, clear of the bars that story apps lay over a 9:16 picture.
// The icon and the name logo are read from the page's own symbols, so they can't go stale.
function drawWeekCard(w, withWeight, dark) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
  const x = c.getContext("2d"), L = 96, R = 984, HZ = 1080, SX = 846, SY = HZ - 78, T = Math.PI * 2;
  const UI = '-apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif', SERIF = `"Fraunces", Georgia, serif`;
  const K = dark
    ? { sky: ["#22466A", "#1E3850", "#2A3A48"], sea: ["#1B2B3A", "#10171F"], hill: "#193550", cloud: "rgba(255,255,255,.07)", ink: "#FBF4EA", ink2: "rgba(251,244,234,.78)", glow: "255,170,90", glowA: .3,
        card: "rgba(255,255,255,.09)", edge: "rgba(255,255,255,.2)", line: "rgba(255,255,255,.16)", off: "rgba(251,244,234,.5)", rip: "255,255,255" }
    : { sky: ["#93C2E6", "#BBD9EC", "#DCE9EF"], sea: ["#B4CDDD", "#8DB9DA"], hill: "#85ABCB", cloud: "rgba(255,255,255,.5)", ink: "#1F1B16", ink2: "rgba(31,27,22,.8)", glow: "255,226,170", glowA: .75,
        card: "rgba(255,255,255,.52)", edge: "rgba(255,255,255,.85)", line: "rgba(31,27,22,.14)", off: "rgba(31,27,22,.5)", rip: "255,255,255" };
  const lin = (y0, y1, cs) => { const g = x.createLinearGradient(0, y0, 0, y1); cs.forEach((v, i) => g.addColorStop(i / (cs.length - 1), v)); return g; };
  const sun = (cx, cy, r) => { const g = x.createRadialGradient(cx - r * .2, cy - r * .28, 0, cx, cy, r); g.addColorStop(0, "#FFF0D0"); g.addColorStop(.55, "#FFCB7E"); g.addColorStop(1, "#F7A452"); return g; };
  const disc = (cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, T); x.fill(); };
  const text = (s, tx, ty, font, f, max) => { x.font = font; x.fillStyle = f; x.fillText(s, tx, ty, max); };
  x.textBaseline = "alphabetic"; x.textAlign = "left";

  // the app's sky: gradient, glow, clouds, far headland, sun
  x.fillStyle = lin(0, HZ, K.sky); x.fillRect(0, 0, 1080, HZ);
  const gl = x.createRadialGradient(SX, SY, 0, SX, SY, 460); gl.addColorStop(0, `rgba(${K.glow},${K.glowA})`); gl.addColorStop(.42, `rgba(${K.glow},${K.glowA * .3})`); gl.addColorStop(1, `rgba(${K.glow},0)`);
  x.fillStyle = gl; x.fillRect(0, 0, 1080, HZ);
  for (const [cx, cy, s] of [[900, 610, 1.25], [560, 985, .95], [60, 140, 1.3]]) { x.fillStyle = K.cloud; x.beginPath();
    for (const [dx, dy, rx, ry] of [[0, 0, 138, 27], [66, -18, 84, 32], [-54, -15, 60, 24]]) { x.moveTo(cx + (dx + rx) * s, cy + dy * s); x.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, T); } x.fill(); }
  disc(SX, SY, 62, sun(SX, SY, 62));
  x.fillStyle = K.hill; x.beginPath(); x.moveTo(0, HZ - 24); x.bezierCurveTo(76, HZ - 56, 162, HZ - 74, 254, HZ - 52); x.bezierCurveTo(330, HZ - 34, 405, HZ - 10, 530, HZ); x.lineTo(0, HZ); x.fill();
  // the sea, the sun's path on it, a few ripples
  x.fillStyle = lin(HZ, 1920, K.sea); x.fillRect(0, HZ, 1080, 1920 - HZ);
  const N = 11; for (let i = 0; i < N; i++) { const y = HZ + 4 + i * 24, half = 40 + i * 7, g = x.createLinearGradient(SX - half * 1.8, 0, SX + half * 1.8, 0), a = (dark ? .2 : .42) * (1 - i / N);
    g.addColorStop(0, `rgba(${K.glow},0)`); g.addColorStop(.5, `rgba(${K.glow},${a})`); g.addColorStop(1, `rgba(${K.glow},0)`); x.fillStyle = g; x.fillRect(SX - half * 1.8, y - 4, half * 3.6, 24); }
  x.lineCap = "round";
  for (const [rx, ry, rw] of [[150, 1112, 90], [420, 1128, 130], [640, 1108, 70], [90, 1690, 170], [560, 1722, 220], [250, 1786, 260], [700, 1840, 200]]) { const g = x.createLinearGradient(rx, 0, rx + rw, 0);
    g.addColorStop(0, `rgba(${K.rip},0)`); g.addColorStop(.5, `rgba(${K.rip},${dark ? .16 : .5})`); g.addColorStop(1, `rgba(${K.rip},0)`); x.strokeStyle = g; x.lineWidth = 3; x.beginPath(); x.moveTo(rx, ry); x.quadraticCurveTo(rx + rw / 2, ry - 3, rx + rw, ry); x.stroke(); }

  // the icon and the name logo, from the page's own symbols
  const box = (px, py, pw, ph, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + pw, py, px + pw, py + ph, r); x.arcTo(px + pw, py + ph, px, py + ph, r); x.arcTo(px, py + ph, px, py, r); x.arcTo(px, py, px + pw, py, r); x.closePath(); }; // roundRect needs iOS 16
  const S = 116, TY = 256;
  x.save(); box(L, TY, S, S, S * .2237); x.clip(); x.translate(L, TY); x.scale(S / 1024, S / 1024);
  x.fillStyle = lin(0, 1024, dark ? ["#1E1630", "#8A4A5C", "#C46A4C"] : ["#3E2A5C", "#A75277", "#F08F62"]); x.fillRect(0, 0, 1024, 1024); x.translate(28, -28);
  document.querySelectorAll("#i-mark path").forEach((p) => { const deg = +(p.getAttribute("transform")?.match(/rotate\((-?[\d.]+)/)?.[1] || 0);
    x.save(); x.translate(150, 874); x.rotate(deg * Math.PI / 180); x.translate(-150, -874); x.fillStyle = p.getAttribute("fill"); x.fill(new Path2D(p.getAttribute("d"))); x.restore(); });
  x.restore();
  const wm = document.querySelector("#i-wordmark"), k = 400 / 11813;
  x.save(); x.translate(L + S + 30 - 54 * k, TY + 57); x.scale(k, k); x.fillStyle = K.ink; x.fill(new Path2D(wm.querySelector("path").getAttribute("d"))); disc(11693, -175, 175, "#F2A65A"); x.restore();
  text(w.dates, L + S + 30, TY + 110, `500 36px ${UI}`, K.ink2);

  // the one big number
  text(`${w.hit} of 7`, L - 8, 712, `560 250px ${SERIF}`, K.ink, R - L);
  text(`protein ${w.hit === 1 ? "day" : "days"} this week`, L, 800, `500 52px ${UI}`, K.ink);

  // the week on glass: a sun for every day the goal was reached
  const more = []; if (w.strength > 0) more.push([String(w.strength), `strength session${w.strength === 1 ? "" : "s"}`]);
  // Weight direction only when the person turns it on: never a hidden hint, never an arrow that reads as good news.
  if (withWeight && w.change != null) more.push([`${w.change < 0 ? "−" : w.change > 0 ? "+" : ""}${W(Math.abs(w.change))} ${WU()}`, "weight this week"]);
  const top = 1170, h = more.length ? 404 : 216, step = (R - L - 96) / 7;
  x.save(); x.shadowColor = dark ? "rgba(0,0,0,.3)" : "rgba(30,55,95,.16)"; x.shadowBlur = 50; x.shadowOffsetY = 18; box(L, top, R - L, h, 56); x.fillStyle = dark ? "#22313F" : "#D6E4EE"; x.fill(); x.restore();
  box(L, top, R - L, h, 56); x.fillStyle = K.card; x.fill(); x.strokeStyle = K.edge; x.lineWidth = 2; x.stroke();
  w.dots.forEach((on, i) => { const cx = L + 48 + step * (i + .5), cy = top + 134;
    x.textAlign = "center"; text(w.letters[i], cx, top + 66, `600 32px ${UI}`, K.ink2);
    if (on) disc(cx, cy, 32, sun(cx, cy, 32)); else { x.strokeStyle = K.off; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 29, 0, T); x.stroke(); } });
  x.textAlign = "left";
  if (more.length) { x.fillStyle = K.line; x.fillRect(L + 48, top + 208, R - L - 96, 2);
    more.forEach(([v, l], i) => { const tx = L + 48 + i * (R - L - 48) / 2; text(v, tx, top + 302, `560 76px ${SERIF}`, K.ink, 380); text(l, tx, top + 352, `500 34px ${UI}`, K.ink2, 380); }); }

  // Story shares drop any text, so the words on the image are what people can follow (Growth, 1.0.1).
  text(`${BRAND} · AI meal coach on ${ANDROID ? "Google Play" : "the App Store"}`, L, 1640, `500 34px ${UI}`, dark ? K.ink2 : K.ink, R - L);
  return c.toDataURL("image/png");
}
function shareWeek(days, g) {
  const w = weekShareData(days, g);
  let withWeight = false;
  const panel = openSheet(`<h1>Share my week</h1><img class="preview" alt="Your week: protein goal on ${w.hit} of 7 days, ${w.strength} strength session${w.strength === 1 ? "" : "s"}">
    ${w.change != null ? `<label class="toggle"><span>Show weight change<small>Never your weight itself</small></span><input type="checkbox" id="sw-weight"><i></i></label>` : ""}
    <div class="actions"><button class="big" id="sw-share">${ic("share", "sm")}Share</button></div>`, "Cancel");
  panel.classList.add("share-week");
  const img = panel.querySelector(".preview"), draw = () => { img.src = drawWeekCard(w, withWeight, matchMedia("(prefers-color-scheme:dark)").matches); };
  draw();
  document.fonts?.load?.('560 250px "Fraunces"').then(() => img.isConnected && draw(), () => {}); // once more with the real letters
  panel.querySelector("#sw-weight")?.addEventListener("change", (e) => { withWeight = e.target.checked; select(); draw(); });
  panel.querySelector("#sw-share").onclick = guard(async () => {
    const data = img.src, name = `${FILE_NAME}-week-${localDay()}.png`;
    track("week_shared", { weight: withWeight });
    try {
      if (P.Filesystem && P.Share && !DEMO) {
        const f = await P.Filesystem.writeFile({ path: name, data: data.split(",")[1], directory: "CACHE" });
        await P.Share.share({ files: [f.uri], text: `My week with ${BRAND} ${CFG.share}`, dialogTitle: "Share your week" });
      } else {
        const a = Object.assign(document.createElement("a"), { href: data, download: name });
        document.body.append(a); a.click(); a.remove(); toast("Image saved", "check");
      }
    } catch (e) { if (!/cancel/i.test(e?.message || "")) fail("Couldn't share the image."); }
  });
}

// Rating (spec 11 §6): the system prompt only, no pre-prompt (Guideline 5.6.1). After the 3rd lifetime goal day,
// on a calm Today, never on a Queasy or Rough day, never in the first 7 days, once per app version.
function maybeAskReview() {
  const p = state.prefs, v = String(CFG.version || CFG.build || "web");
  if (!P.InAppReview || DEMO || (p.goalDays || []).length < 3 || p.reviewAskedVersion === v) return;
  if (!p.firstOpen || Date.now() - p.firstOpen < 7 * 864e5) return;
  const ck = p.checkin; if (ck?.day === localDay() && (ck.f === "nausea" || ck.f === "rough")) return;
  setTimeout(async () => {
    if (!calmOnToday() || state.prefs.reviewAskedVersion === v) return; // try again on the next goal day
    await savePrefs({ reviewAskedVersion: v });
    try { await P.InAppReview.requestReview(); } catch {}
  }, 2000);
}
function rateApp() {
  if (OS.review) location.href = OS.review;
  else Promise.resolve().then(() => P.InAppReview?.requestReview()).catch(() => {});
}

// You (spec 16 §6): Sately's own page, not a copy of iOS Settings. A hero with the plan, what the coach uses,
// the real entitlement, then plain Settings rows that each open a sheet.
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function medLine(me, pr) {
  if (!me.medication) return "Not set";
  if (pr.medStatus === "stopped") return `${me.medication}, stopped`;
  if (isPill(me.medication)) return `${me.medication}, every day`;
  const sch = normSchedule(pr.schedule);
  if (sch.weekdays?.length === 1) return `${me.medication}, every ${WEEKDAY[sch.weekdays[0]]}`;
  return `${me.medication}, ${scheduleLabel(pr.schedule).toLowerCase()}`;
}
function settings() {
  state.gen++;
  const me = state.me, a = me.access, pr = state.prefs;
  const c = state.coach;
  // Item 35: the same start as Progress: the earliest of the first day on this phone, the first weigh-in and the first
  // logged day, so You never says "Day 1" while Progress shows weeks of history (Auditor walk-through 9).
  const dayCount = () => {
    const start = [state.me.firstDay, state.prefs.since, state.prefs.firstLog, myWeights()[0]?.day, firstLoggedDay(state.hist?.days)].filter(Boolean).sort()[0];
    return start ? Math.max(1, Math.round((Date.parse(localDay() + "T12:00:00") - Date.parse(start + "T12:00:00")) / 864e5) + 1) : 1;
  };
  // Only the number changes when the history arrives: no redraw, so nothing scrolls or closes.
  if (!DEMO) history().then(() => { const b = $("#day-count"); if (b) b.textContent = `Day ${dayCount()}`; }).catch(() => {});
  const tags = c ? [...(c.likes || []).map((x) => `Likes ${tagFood(x)}`), ...(c.avoid || []).map((x) => `Skips ${tagFood(x)}`)] : [];
  const tagHtml = tags.length ? tags.slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join("") + (tags.length > 3 ? `<span>+${tags.length - 3} more</span>` : "") : `<span>Nothing yet. Tell your AI coach what you like.</span>`;
  const pro = !CFG.rcKey ? ["Test build", "Everything is on in this build."] : a.subscribed ? ["Pro", "Your AI coach, up to 20 chats a day, plus meal photos and ideas."]
    : [quotaLine(a).text, "Photo estimates, your AI coach, meal ideas and the full Monday note."];
  const ln = (id, icn, t, v = "") => `<button class="line" id="${id}">${ic(icn)}<span class="grow1">${t}</span>${v ? `<span class="val">${esc(v)}</span>` : ""}${ic("chevron-right", "chev")}</button>`;
  const remOn = Object.values(pr.reminders || {}).filter(Boolean).length;
  const noteDay = state.note?.week_start ? shortDate(state.note.week_start) : state.note?.created_at ? shortDate(String(state.note.created_at).slice(0, 10)) : "";
  screen.innerHTML = `<h1>You</h1>
    <section class="you-hero"><div class="who"><b>${esc(me.name || "You")}</b><span>${esc(medLine(me, pr))}</span></div>
      <div class="stats"><div><b>${me.proteinGoal} g</b><small>protein a day</small></div><div><b>${pr.goalWeight ? `${W(pr.goalWeight)} ${WU()}` : "Not set"}</b><small>goal weight</small></div><div><b id="day-count">Day ${dayCount()}</b><small>in the app</small></div></div>
      <button class="edit" id="plan">Edit plan</button></section>
    <section class="y-card"><div class="y-head"><div class="presence sm" aria-hidden="true"></div><b>What your AI coach uses</b><button class="act" id="prefs" aria-label="Edit food preferences">Edit</button></div>
      <div class="tags" id="ytags">${tagHtml}</div>
      ${ln("notes", "file", "Monday note", noteDay)}</section>
    <div class="pro-strip"><div class="grow1"><b>${esc(pro[0])}</b><span>${esc(pro[1])}</span></div><button id="sub">${a.subscribed && CFG.rcKey ? "Manage" : "See Pro"}</button></div>
    <p class="y-label">Settings</p>
    <section class="y-card y-list">${ln("rem", "bell", "Reminders", remOn ? `${remOn} on` : "Off")}${ln("units", "scale", "Units", `${WU()}, ${VU()}`)}${HEALTH_OK ? ln("hk", "heart", OS.health, pr.health ? "Connected" : "Off") : ""}${ln("ai", "shield", "AI and privacy")}${ln("acct", "person", "Account")}${ln("help", "message", "Help and feedback")}</section>
    <div class="you-foot"><svg class="wordmark" role="img" aria-label="${BRAND}"><use href="#i-wordmark"/></svg>${CFG.version || CFG.build ? `<span>${esc([CFG.version ? `Version ${CFG.version}` : "", CFG.build ? `(build ${CFG.build})` : ""].filter(Boolean).join(" "))}</span>` : ""}
      <p class="legal center">${BRAND} is a food and habit tracker, not a medical device. It doesn't diagnose or treat any condition. Ask your doctor or pharmacist for medical advice.</p></div>`;
  // The row says what will really arrive: with the phone's permission off, nothing does (QA 4).
  if (remOn) notifyOff().then((off) => { const v = $("#rem .val"); if (off && v) v.textContent = "Notifications off"; });
  $("#plan").onclick = planSheet;
  $("#prefs").onclick = coachMemory;
  $("#notes").onclick = notesSheet;
  $("#sub").onclick = () => (a.subscribed && CFG.rcKey ? (location.href = OS.subs) : (track("pro_tap", { from: "you" }), showPaywall()));
  $("#rem").onclick = remindersSheet;
  $("#units").onclick = unitsSheet;
  if ($("#hk")) $("#hk").onclick = healthSheet;
  $("#ai").onclick = aiSheet;
  $("#acct").onclick = accountSheet;
  $("#help").onclick = helpSheet;
  if (!state.coach) loadCoach().then((cc) => { if (cc && state.tab === "settings") settings(); });
  if (state.note === undefined) loadNote().then((n) => { if (n && state.tab === "settings") settings(); });
}
// Items 30 + 34: weight in lb or kg, water in oz or ml, and the glass the water + button adds. Saved on the tap.
function unitsSheet() {
  const glassL = (oz) => (VU() === "ml" ? `${V(oz)} ml` : `${oz} oz`);
  const segU = (key, opts, cur) => `<div class="seg units-set" role="radiogroup" data-key="${key}">${opts.map(([v, l]) => `<button type="button" role="radio" data-v="${v}" aria-checked="${String(v) === String(cur)}">${l}</button>`).join("")}</div>`;
  const draw = () => `<div class="grab"></div><h1>Units</h1>
    <label>Weight</label>${segU("w", [["lb", "Pounds (lb)"], ["kg", "Kilograms (kg)"]], WU())}
    <label>Water</label>${segU("v", [["oz", "Ounces (oz)"], ["ml", "Milliliters (ml)"]], VU())}
    <label>Your glass</label>${segU("glass", GLASSES.map((g) => [g, glassL(g)]), glassOz())}
    <p class="small muted">The water + button adds one glass. ${BRAND} keeps your history the same whichever you pick.</p>`;
  const panel = openSheet(draw().replace('<div class="grab"></div>', ""), "Done");
  const wire = () => panel.querySelectorAll(".units-set [data-v]").forEach((b) => (b.onclick = async () => {
    const key = b.parentElement.dataset.key; select();
    if (key === "glass") await savePrefs({ glass: Number(b.dataset.v) });
    else await savePrefs({ measure: { ...(state.prefs.measure || {}), [key]: b.dataset.v } });
    panel.querySelectorAll(".units-set").forEach((g) => g.querySelectorAll("[data-v]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.v === String({ w: WU(), v: VU(), glass: glassOz() }[g.dataset.key])))));
    panel.querySelectorAll('.units-set[data-key="glass"] [data-v]').forEach((x) => (x.textContent = glassL(Number(x.dataset.v))));
    const row = $("#units .val"); if (row) row.textContent = `${WU()}, ${VU()}`;
  }));
  wire();
}
function planSheet() {
  const me = state.me, pr = state.prefs;
  const panel = openSheet(`<h1>Your plan</h1><form id="g">
      <label for="medication">Your GLP-1 medicine</label>${medSelect(me.medication)}
      <label>Where are you with it?</label>${seg("medStatus", STATUS, pr.medStatus)}
      ${pill() ? "" : `<button type="button" class="toggle" id="sched"><span>Dose schedule<small id="sched-l">${esc(scheduleLabel(pr.schedule))}</small></span>${ic("chevron-right", "chev")}</button>`}
      <div class="row"><div><label for="goalWeight">Goal weight (${WU()})</label><input id="goalWeight" name="goalWeight" type="number" inputmode="decimal" step="any" value="${pr.goalWeight != null ? W(pr.goalWeight) : ""}"></div>
      <div><label for="proteinGoal">Protein (g a day)</label><input id="proteinGoal" name="proteinGoal" type="number" inputmode="numeric" min="20" max="300" value="${me.proteinGoal}"></div></div>
      <p class="small muted"><span id="psug"></span> <button class="link small" type="button" id="how">How</button></p>
      <div class="row"><div><label for="fiberGoal">Fiber (g a day)</label><input id="fiberGoal" name="fiberGoal" type="number" inputmode="numeric" min="5" max="80" value="${me.fiberGoal}"></div>
      <div><label for="waterGoal">Water (${VU()} a day)</label><input id="waterGoal" name="waterGoal" type="number" inputmode="numeric" value="${V(me.waterGoal)}"></div></div>
      <p class="err" id="err" role="alert"></p></form>`, "Close", { bar: true, save: "g" });
  const gw = panel.querySelector("#goalWeight"), sug = () => { const s = proteinFor(wIn(gw.value)); panel.querySelector("#psug").textContent = s ? `Suggested: ${s} g for a ${gw.value} ${WU()} goal.` : ""; };
  gw.oninput = sug; sug();
  const form = panel.querySelector("#g");
  form.addEventListener("input", () => (panel.dataset.dirty = "1"));
  form.addEventListener("change", () => (panel.dataset.dirty = "1"));
  form.querySelectorAll(".seg input").forEach((r) => r.addEventListener("change", () => select()));
  panel.querySelector("#how").onclick = () => howProtein(+panel.querySelector("#proteinGoal").value || undefined);
  panel.querySelector("#sched")?.addEventListener("click", () => scheduleSheet());
  form.onsubmit = guard(async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form).entries());
    const goalWeight = f.goalWeight ? wIn(f.goalWeight) : null;
    if (goalWeight != null && !(goalWeight >= 70 && goalWeight <= 700)) { panel.querySelector("#err").textContent = wBad(); return; }
    try {
      await api("/me", { method: "PUT", body: { name: me.name, medication: f.medication, proteinGoal: +f.proteinGoal, fiberGoal: +f.fiberGoal, waterGoal: Math.max(16, Math.min(200, fromV(f.waterGoal, VU()))), goalWeight, medStatus: f.medStatus } });
      await savePrefs({ goalWeight, medStatus: f.medStatus });
      await loadMe(); state.hist = null; scheduleReminders(); closeSheet(true); toast("Saved", "check"); settings();
    } catch (err) { panel.querySelector("#err").textContent = err.message; }
  });
}
async function notesSheet() {
  const n = await loadNote();
  openSheet(n ? `<h1>${esc(n.headline)}</h1><dl class="note-rows"><dt>Win</dt><dd>${esc(n.win || "")}</dd><dt>Watch</dt><dd>${esc(n.watch || "")}</dd><dt>This week</dt><dd>${esc(n.focus || "")}</dd></dl>${sourcesHtml(n.sources)}`
    : `<h1>Monday note</h1><p class="muted">Every Monday your AI coach writes a short note from your own week: one win, one thing to watch and one focus. Log a few meals and the first one arrives next Monday.</p>`, "Close", { bar: true });
}
/** A reminder with its own time. The phone's time picker opens from the time itself; the switch stays a separate target. */
const timeRow = (key, label, on, sub) => `<div class="timerow"><label class="toggle"><span>${label}<small>${sub}</small></span><input type="checkbox" data-rem="${key}" ${on ? "checked" : ""}><i></i></label>
    <span class="timebtn"><b aria-hidden="true">${clock(remAt(key))}</b><input type="time" data-time="${key}" value="${remAt(key)}" required aria-label="${label}, time"></span></div>`;
function remindersSheet() {
  const pr = state.prefs;
  const panel = openSheet(`<h1>Reminders</h1><div id="rem-off" role="status"></div><div class="card">
      ${timeRow("dose", pill() ? "Daily pill" : "Shot day", pr.reminders.dose, pill() ? "Every day" : "When your shot is due")}
      ${timeRow("protein", "Protein check", pr.reminders.protein, "Only if you're short of your goal")}
      ${timeRow("weigh", "Weigh-in", pr.reminders.weigh, "Mondays")}</div>
    ${pill() ? "" : `<p class="eyebrow" role="heading" aria-level="2">Around your shot</p><div class="card">
      ${timeRow("eve", "Night before", pr.reminders.eve, "The day before your shot")}
      ${toggleRow("after", "After a dose step-up", pr.reminders.after, "Gentle-food nudges on days 2 and 3, for 4 weeks")}
      ${toggleRow("month", "4 weeks on a new dose", pr.reminders.month, "A nudge to check in with your doctor")}</div>
      <p class="hint">${ic("info")}<span>${BRAND} never changes or suggests a dose. It only follows the one you log.</span></p>`}`, "Close", { bar: true });
  const inSettings = () => toast(`Turn on notifications for ${BRAND} in ${OS.settings}.`);
  const paintOff = async () => {
    const off = await notifyOff(), box = panel.querySelector("#rem-off"); if (!box) return;
    box.innerHTML = off ? `<div class="card rem-off"><p>Notifications are off, so no reminder will arrive. You can allow them here or in ${esc(OS.settings)}.</p><button class="small" id="rem-on">Turn on</button></div>` : "";
    box.querySelector("#rem-on")?.addEventListener("click", async () => {
      if (await notifyAllowed(true)) {
        // After "Not now" in setup every switch is off: turning on brings the three usual ones back.
        if (!Object.values(state.prefs.reminders).some(Boolean)) { await savePrefs({ reminders: { ...state.prefs.reminders, dose: true, protein: true, weigh: true } }); panel.querySelectorAll("[data-rem]").forEach((c) => (c.checked = !!state.prefs.reminders[c.dataset.rem])); }
        await scheduleReminders();
      } else inSettings();
      paintOff(); if (state.tab === "settings") settings();
    });
  };
  paintOff();
  panel.querySelectorAll("[data-rem]").forEach((c) => (c.onchange = async () => {
    select();
    await savePrefs({ reminders: { ...state.prefs.reminders, [c.dataset.rem]: c.checked } });
    if (c.checked && !(await notifyAllowed(true))) inSettings();
    paintOff(); scheduleReminders(); if (state.tab === "settings") settings();
  }));
  panel.querySelectorAll("[data-time]").forEach((c) => {
    c.onclick = () => { try { c.showPicker?.(); } catch {} };
    c.onchange = async () => {
      if (!isTime(c.value)) { c.value = remAt(c.dataset.time); return; } // cleared in the picker: the last time stays
      c.previousElementSibling.textContent = clock(c.value);
      await savePrefs({ reminderTimes: { ...state.prefs.reminderTimes, [c.dataset.time]: c.value } });
      scheduleReminders();
    };
  });
}
/** Item 23 (sheet 20): after the first shot on a higher dose, reminders that follow it. Save turns on the ones
 *  left switched on; Not now changes nothing. Shown once for each step-up. */
function stepUpSheet(up) {
  const r = state.prefs.reminders || {}, mg = `${up.mg} mg`;
  const row = (key, label, sub) => `<label class="toggle"><span>${label}<small>${sub}</small></span><input type="checkbox" data-su="${key}" checked><i></i></label>`;
  const panel = openSheet(`<p class="eyebrow">New dose · ${esc(mg)}</p><h1>Your reminders follow your new dose</h1>
    <p class="muted">Same shot day. Change any of these below.</p>
    <div class="card">
      <div class="toggle static"><span>Shot day<small>${esc(scheduleLabel(state.prefs.schedule))}, ${clock(remAt("dose"))}${r.dose ? "" : " · reminder off"}</small></span></div>
      ${row("eve", "Night before", "“Shot tomorrow. Pick a site.”")}
      ${row("after", "Days 2 and 3 after", "A gentle-food and fluids nudge at noon, for 4 weeks")}
      ${row("month", "In 4 weeks", "“Talk to your doctor before any next step-up.”")}</div>
    <p class="hint">${ic("info")}<span>${BRAND} never changes or suggests a dose. It only follows the one you log.</span></p>
    <div class="actions"><button class="big" id="su-save">Save reminders</button></div>`, "Not now");
  savePrefs({ stepSeen: up.key });
  panel.querySelector("#su-save").onclick = guard(async () => {
    const pick = {}; panel.querySelectorAll("[data-su]").forEach((c) => { pick[c.dataset.su] = c.checked; });
    await savePrefs({ reminders: { ...state.prefs.reminders, ...pick } });
    const ok = await notifyAllowed(true);
    closeSheet(); await scheduleReminders();
    if (ok) toast("Reminders saved", "check"); else toast(`Turn on notifications for ${BRAND} in ${OS.settings}.`);
    if (state.tab === "settings") settings();
  });
}
function healthSheet() {
  const panel = openSheet(`<h1>${OS.health}</h1><div class="card">
      <label class="toggle"><span>Sync with ${OS.health}</span><input type="checkbox" id="health" ${state.prefs.health ? "checked" : ""}><i></i></label>
      <p class="small muted">Weights you log go to ${OS.health}. Weights and strength workouts from other apps fill in here, and Today shows your steps and workouts. Steps stay on this phone. Health data stays between you and ${BRAND}, and is never used for ads or marketing.</p></div>`, "Close", { bar: true });
  panel.querySelector("#health").onchange = async (e) => {
    select();
    if (e.target.checked) { if (!(await healthConnect())) e.target.checked = false; }
    else { await savePrefs({ health: false }); toast(`${OS.health} sync is off. You can also change access in the ${OS.healthApp} app.`); }
    if (state.tab === "settings") settings();
  };
}
function aiSheet() {
  const panel = openSheet(`<h1>AI and privacy</h1><div class="card">
      <label class="toggle"><span>Use AI for meal checks and Coach<small>Shares the data below with Anthropic. Turn it off and nothing more is sent.</small></span><input type="checkbox" id="aiok" ${aiAllowed() ? "checked" : ""}><i></i></label>
      <label class="toggle"><span>Share usage stats<small>Off until you say yes. Steps like opening the app, logging a meal or starting Pro: we keep them and send them to PostHog. They carry your account number, not your name or email, and show you use an app for people on GLP-1 medicines. App errors, with your phone model and system version, go to Sentry. Where you heard about us goes to RevenueCat. Never what you eat, weigh or take, or anything you write. Turn it off here anytime.</small></span><input type="checkbox" id="share" ${statsOn() ? "checked" : ""}><i></i></label>
      </div>${aiWhatList()}
    <div class="list"><a href="${CFG.site}/privacy" target="_blank">${ic("file")}<span class="grow1">Privacy Policy</span>${ic("external", "chev")}</a>
      <a href="${CFG.site}/health-data-privacy" target="_blank">${ic("file")}<span class="grow1">Consumer Health Data Privacy</span>${ic("external", "chev")}</a>
      <a href="${CFG.site}/nevada-health-data-privacy" target="_blank">${ic("file")}<span class="grow1">Nevada Health Data Privacy</span>${ic("external", "chev")}</a>
      <a href="${CFG.site}/terms" target="_blank">${ic("file")}<span class="grow1">Terms of Use</span>${ic("external", "chev")}</a>
      <button id="clearchat">${ic("message")}<span class="grow1">Clear AI coach conversation</span></button></div>`, "Close", { bar: true });
  panel.querySelector("#aiok").onchange = async (e) => {
    select();
    const box = e.target;
    if (box.checked) {
      box.disabled = true; const ok = await allowAi().catch(() => false); box.disabled = false;
      if (!ok) box.checked = false;
      return toast(ok ? "AI is on." : "AI is still off. Check your connection and try again.");
    }
    await savePrefs({ aiOk: false }); const sent = await syncConsent(false); toast(sent ? "AI is off. Nothing is sent to the AI." : `AI is off on this phone. ${BRAND} will tell the server when you're back online.`); };
  panel.querySelector("#share").onchange = async (e) => { select(); await setSharing(e.target.checked); toast(e.target.checked ? "Thanks. Usage stats are on." : "Usage stats are off."); };
  panel.querySelector("#clearchat").onclick = guard(async () => { state.chat = []; await saveChat(true); closeSheet(true); toast("Coach conversation cleared", "check"); });
}
function accountSheet(done) {
  const me = state.me, a = me.access, l = signInWays();
  const ok = typeof done === "string" ? `<p class="acct-ok" role="status">${ic("check")}${esc(done)}</p>` : ""; // the You row calls this with its tap
  const row = (id, icon, title, value, sub) => `<button id="${id}">${ic(icon)}<span class="grow1">${title}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</span><span class="val">${esc(value)}</span>${ic("chevron-right", "chev")}</button>`;
  const panel = openSheet(`<h1>Account</h1>${ok || (!l ? `<p class="muted">${esc(signedInAs(me.email))}</p>` : l.via ? `<p class="muted">You sign in with ${l.via}.</p>` : "")}
    ${l ? `<div class="list acct-you">${row("c-name", "person", "Name", me.name || "Add")}
      ${row("c-mail", "mail", "Email", l.email ? "Change" : "Add", !l.email ? "" : l.hidden ? "Hidden by Apple" : me.email)}
      ${l.email ? row("c-pass", "lock", "Password", l.password === false ? "Add" : "Change") : ""}</div>` : ""}
    <div class="list">${native && CFG.rcKey && !a.subscribed ? `<button id="restore">${ic("refresh")}<span class="grow1">Restore purchase</span></button>` : ""}
      ${canRedeem() && !a.subscribed ? `<button id="redeem">${ic("sparkle")}<span class="grow1">Redeem a code</span></button>` : ""}
      ${CFG.rcKey && (a.subscribed || ANDROID) ? `<a href="${OS.subs}">${ic("sparkle")}<span class="grow1">Manage subscription</span>${ic("external", "chev")}</a>` : ""}
      <button id="out">${ic(l ? "logout" : "person")}<span class="grow1">Log out</span></button>
      <button id="delete" class="bad">${ic("x")}<span class="grow1">Delete account</span></button></div>`, "Close", { bar: true });
  panel.querySelector("#restore")?.addEventListener("click", restore);
  panel.querySelector("#redeem")?.addEventListener("click", redeem);
  panel.querySelector("#out").onclick = () => { closeSheet(true); signOut(false); };
  panel.querySelector("#c-name")?.addEventListener("click", nameSheet);
  panel.querySelector("#c-mail")?.addEventListener("click", () => emailSheet());
  panel.querySelector("#c-pass")?.addEventListener("click", () => (l.password === false ? addPasswordSheet() : passwordSheet()));
  panel.querySelector("#delete").onclick = () => {
    const p2 = openSheet(`<h1>Delete your account?</h1><p>This deletes your account and every meal and log right away. It can't be undone.</p>
      ${a.subscribed ? `<p class="small"><b>Your ${OS.store} subscription is separate.</b> Cancel it ${OS.cancel}, so you aren't charged again.</p>` : ""}
      <div class="actions"><button class="danger" id="confirm">Delete everything</button></div>`, "Close", { bar: true });
    p2.querySelector("#confirm").onclick = guard(async () => {
      try { await api("/account", { method: "DELETE" }); for (const ph of state.prefs.photos || []) await photoFiles.remove(ph.id); for (const k of [...ACCOUNT_KEYS, "days", "lastOpen"]) await store.del(K(k)); state.outbox = []; closeSheet(true); await signOut(true); accountGone(); } catch (err) { fail(err.message); }
    });
  };
}
// Everything is deleted. An account made with Apple is still listed in the person's Apple Account, and only they can take
// it off there (Apple TN3194, the way for apps that keep no Apple tokens), so iPhone shows the steps.
function accountGone() {
  if (ANDROID) return toast("Account deleted");
  openSheet(`<h1>Account deleted</h1><p>Your account and everything in it are gone.</p>
    <h3>Did you use Sign in with Apple?</h3><p>${BRAND} is still listed in your Apple Account. To take it off, open iPhone Settings, tap your name, tap Sign in with Apple, choose ${BRAND}, then tap Delete.</p>
    <div class="list"><a href="https://support.apple.com/en-us/102571" target="_blank">${ic("info")}<span class="grow1">Apple's steps</span>${ic("external", "chev")}</a></div>`, "Done");
}
// ---------- Account: name, email and password (row 23, Dec 24). Rules and words: Platform's rules.md. ----------
/** How this person gets in, from /me. A server that doesn't send it can't change these yet, so the rows stay away (null).
 *  password: true, false, or null when the server can't tell. proof: the company whose sign-in sheet this phone can open. */
function signInWays() {
  const m = state.me, l = m?.signIn;
  if (!l) return null;
  const proof = l.apple && P.Apple ? "apple" : l.google && P.Google ? "google" : "";
  return { ...l, via: l.apple ? "Apple" : l.google ? "Google" : "", proof, hidden: /@privaterelay\.appleid\.com$/i.test(m.email || "") };
}
/** One small form: the button says what it is doing, the error sits under its own field, nothing typed is lost. */
const ACCT_FIELD = { wrong_password: "#c-now", same_email: "#c-new", code_invalid: "#c-code", reset_invalid: "#c-code" };
const badField = (message, field) => Object.assign(new Error(message), { field });
function acctForm(html, busy, send) {
  const panel = openSheet(html, "Close", { bar: true }), q = (x) => panel.querySelector(x), err = q(".err"), home = document.createComment("");
  err.before(home);
  // Keyboard up: the button and any red message stay above it. If both can't fit (largest text), the field you type in wins.
  const keep = () => setTimeout(() => {
    const f = document.activeElement; if (!panel.isConnected || !panel.contains(f) || !f.matches("input")) return;
    const b = [...panel.querySelectorAll("form button.big")].find((x) => x.offsetHeight), top = Math.min(f.getBoundingClientRect().top, err.textContent ? err.getBoundingClientRect().top : Infinity) - 32;
    (b.getBoundingClientRect().bottom - top <= panel.clientHeight - 64 ? b : err.textContent && err.previousElementSibling === f ? err : f).scrollIntoView({ block: "nearest" });
  }, 420);
  panel.addEventListener("focusin", keep);
  const run = (proof) => guard(async (e) => {
    e?.preventDefault?.();
    const b = proof ? q("#c-via") : q("#c-go"), was = b.innerHTML;
    err.textContent = ""; home.after(err);
    panel.querySelectorAll("[aria-invalid]").forEach((x) => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-errormessage"); });
    b.textContent = busy;
    try { await send(q, proof); }
    catch (x) {
      if (x.gone || !home.isConnected) return; // logged out, or another sheet took this one's place
      const f = q(x.field || ACCT_FIELD[x.code] || "#none");
      if (f) { f.after(err); f.setAttribute("aria-invalid", "true"); f.setAttribute("aria-errormessage", "c-err"); f.focus({ preventScroll: true }); }
      err.textContent = x.message; err.scrollIntoView({ block: "nearest" }); keep();
    } finally { if (b.isConnected) b.innerHTML = was; }
  });
  q("form").onsubmit = run(false);
  if (q("#c-via")) q("#c-via").onclick = run(true);
  return q;
}
const ERR = `<p class="err" id="c-err" role="alert"></p>`, goButton = (label) => `<button class="big" id="c-go">${label}</button>`;
const codeField = `<label for="c-code">Code</label><input id="c-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" required>`;
const newPassword = `<label for="c-pw">New password</label><input id="c-pw" type="password" autocomplete="new-password" minlength="8" maxlength="200" required aria-describedby="c-help"><p class="small muted" id="c-help">At least 8 characters.</p>`;
const readCode = (q) => { const code = q("#c-code").value.replace(/\D/g, ""); if (code.length !== 6) throw badField("Enter the 6-digit code from the email.", "#c-code"); return code; };
const readPassword = (q) => { if (q("#c-pw").value.length < 8) throw badField("Password needs at least 8 characters.", "#c-pw"); return q("#c-pw").value; };
/** The change is on the server. The phone knows it at once, also if the next answer doesn't come. */
async function acctDone(message, changed = {}) {
  state.me = { ...state.me, ...changed };
  if (state.uid) await store.put(K("me"), state.me);
  await loadMe().catch(() => {});
  if (!state.me) return;
  render(); accountSheet(message); notify("SUCCESS");
}
/** "Send a new code" wakes up after 60 seconds. */
function resendLater(b, again) {
  const until = Date.now() + 60000;
  const tick = () => { if (!b.isConnected) return; const n = Math.ceil((until - Date.now()) / 1000); b.disabled = n > 0; b.textContent = n > 0 ? `Send a new code in ${n} s` : "Send a new code"; if (n > 0) setTimeout(tick, 1000); };
  tick(); b.onclick = again;
}
function nameSheet() {
  acctForm(`<h1>Your name</h1><p class="lede">Used in your greeting and by your AI coach.</p>
    <form class="acct-f" novalidate><label for="c-n">First name</label><input id="c-n" autocomplete="given-name" autocapitalize="words" maxlength="60" value="${esc(state.me.name || "")}">${ERR}${goButton("Save")}</form>`, "Saving…", async (q) => {
    const name = q("#c-n").value.trim(), me = await api("/me"); // the newest goals, so a change made on another phone isn't undone
    await api("/me", { method: "PUT", body: { name, medication: me.medication || "", proteinGoal: me.proteinGoal, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal } });
    await acctDone("Name saved", { name });
  });
}
function emailSheet(email = "") {
  const l = signInWays(), pw = l.password !== false, via = l.proof && l.password !== true, company = l.proof === "apple" ? "Apple" : "Google";
  if (!pw && !via) { // Apple only, on a phone that can't open Apple's sheet
    openSheet(`<h1>${l.email ? "Change your email" : "Add your email"}</h1><p>${l.email ? "Add a password first. Then you can change your email here." : `You can do this on your iPhone, where you sign in with ${l.via}.`}</p>`, "Close", { bar: true });
    return;
  }
  const q = acctForm(`<h1>${l.email ? "Change your email" : "Add your email"}</h1><p class="lede">${!l.email ? `${l.via} didn't share an address with us.` : l.hidden ? "Your address is hidden by Apple now." : `You use ${esc(state.me.email)} now.`} Your other devices will be logged out.</p>
    <form class="acct-f" novalidate><label for="c-new">${l.email ? "New email" : "Email"}</label><input id="c-new" type="email" autocomplete="email" inputmode="email" autocapitalize="off" value="${esc(email)}" required>
    ${pw ? `<label for="c-now">Your password</label><input id="c-now" type="password" autocomplete="current-password" required>` : ""}
    ${ERR}${pw ? goButton("Send code") : `<p class="small muted">${company} confirms it's you. Then we send a code to this email.</p>`}
    ${via ? `${pw ? `<p class="or center small muted"><span>or, without a password</span></p>` : ""}<button type="button" class="big ${l.proof}" id="c-via">${l.proof === "apple" ? ic("apple") : `<svg class="g" aria-hidden="true"><use href="#i-google"/></svg>`}Continue with ${company}</button>` : ""}
    ${pw ? `<p class="center"><button type="button" class="link" id="c-forgot">Forgot password?</button></p>` : ""}</form>`, "Sending…", async (q, byCompany) => {
    const em = q("#c-new").value.trim();
    if (!/.+@.+\..+/.test(em)) throw badField("Enter a valid email.", "#c-new");
    let proof;
    if (byCompany || !pw) { const p = await (l.proof === "apple" ? appleProof() : googleProof()); if (!p) return; proof = { [l.proof]: { identityToken: p.identityToken, nonce: p.nonce } }; }
    else { if (!q("#c-now").value) throw badField("Enter your password.", "#c-now"); proof = { password: q("#c-now").value }; }
    await api("/account/email", { body: { email: em, ...proof } }).catch((e) => { throw e.offline ? new Error("No connection. Nothing was changed. Check your internet and try again.") : e; });
    emailCode(em);
  });
  q("#c-forgot")?.addEventListener("click", () => resetPassword(l.hidden || !l.email ? "" : state.me.email));
}
function emailCode(em) {
  const q = acctForm(`<h1>Check your new inbox</h1><p class="lede">If ${esc(em)} can be used, a <span class="nb">6-digit</span> code is there. Your email changes once you enter it here.</p>
    <form class="acct-f" novalidate>${codeField}${ERR}${goButton("Change email")}<p class="center"><button type="button" class="link" id="c-again"></button></p></form>`, "Checking…", async (q) => {
    const code = readCode(q); let r;
    try { r = await api("/account/email/confirm", { body: { code } }); }
    catch (e) {
      // The connection can drop after the server has made the change: ask before saying that it failed.
      const me = e.offline || e.code === "code_invalid" ? await api("/me").catch(() => null) : null;
      if (me?.email?.toLowerCase() !== em.toLowerCase()) throw e;
    }
    await acctDone("Email changed", { email: r?.email || em });
  });
  resendLater(q("#c-again"), () => emailSheet(em));
}
function passwordSheet() {
  const unsure = signInWays().password === null;
  const q = acctForm(`<h1>Change your password</h1><p class="lede">You stay logged in here. Your other devices will be logged out.</p>
    <form class="acct-f" novalidate><label for="c-now">Current password</label><input id="c-now" type="password" autocomplete="current-password" required>${newPassword}${ERR}${goButton("Change password")}
    <p class="center"><button type="button" class="link" id="c-forgot">${unsure ? "No password yet, or forgot it?" : "Forgot password?"}</button></p></form>`, "Saving…", async (q) => {
    if (!q("#c-now").value) throw badField("Enter your current password.", "#c-now");
    await api("/account/password", { body: { current: q("#c-now").value, password: readPassword(q) } })
      .catch((e) => { throw e.offline ? new Error("No connection. Try again. If it then says your current password is wrong, the new one is already saved.") : e; }); // it may have gone through before the connection dropped
    await acctDone("Password changed");
  });
  q("#c-forgot").onclick = () => (unsure ? addPasswordSheet() : resetPassword(state.me.email));
}
// Adding a password uses the reset code we already have, sent to the account's own address.
function addPasswordSheet() {
  const l = signInWays();
  acctForm(`<h1>Add a password</h1><p class="lede">Then you can also log in without ${l.via}, for example on another phone. ${l.via} keeps working.</p>
    <form class="acct-f" novalidate><p>We'll send a <span class="nb">6-digit</span> code to ${l.hidden ? "your hidden Apple address" : esc(state.me.email)}.</p>${ERR}${goButton("Send code")}</form>`, "Sending…", async () => {
    await api("/auth/reset-request", { body: { email: state.me.email } }).catch((e) => { throw e.status === 429 ? new Error("Too many tries. Please wait a bit and try again.") : e; });
    addPasswordCode();
  });
}
function addPasswordCode() {
  const l = signInWays(), email = state.me.email;
  const q = acctForm(`<h1>Check your email</h1><p class="lede">We sent a <span class="nb">6-digit</span> code to ${l.hidden ? "your hidden Apple address" : esc(email)}. Your other devices will be logged out.</p>
    <form class="acct-f" novalidate>${codeField}${newPassword}${ERR}${goButton("Add password")}<p class="center"><button type="button" class="link" id="c-again"></button></p></form>`, "Saving…", async (q) => {
    const r = await api("/auth/reset", { body: { email, code: readCode(q), password: readPassword(q) } })
      .catch((e) => { throw e.code === "reset_invalid" ? badField("That code is wrong or too old. Check the newest email, or send a new code.", "#c-code") : e; });
    state.token = r.token; await store.set("token", r.token); // a reset ends every login, this phone's too, and gives it a new one
    await acctDone("Password added", { signIn: { ...state.me.signIn, password: true } });
  });
  resendLater(q("#c-again"), addPasswordSheet);
}
function helpSheet() {
  const panel = openSheet(`<h1>Help and feedback</h1><div class="list">
      <a href="${CFG.site}/support" target="_blank">${ic("info")}<span class="grow1">Support</span>${ic("external", "chev")}</a>
      <button id="feedback">${ic("pencil")}<span class="grow1">Send feedback</span>${ic("chevron-right", "chev")}</button>
      ${native && !DEMO ? `<button id="rate">${ic("star")}<span class="grow1">Rate ${BRAND}</span>${ic("external", "chev")}</button>` : ""}</div>`, "Close", { bar: true });
  panel.querySelector("#feedback").onclick = () => { closeSheet(true); sendFeedback("you"); };
  panel.querySelector("#rate")?.addEventListener("click", rateApp);
}

// Registered once for the whole session, so they also work after a fresh signup or login.
// Signal is back: send what was saved on the phone and refresh.
window.addEventListener("online", async () => {
  if (!state.me) return;
  if (state.offline) await loadMe().catch(() => {});
  await sync(); state.hist = null;
  if (state.tab === "today") today(); else refreshOldCharts();
});
/** Progress showed saved charts, or none: it asks again by itself once the internet or the person is back. */
function refreshOldCharts() { if (state.me && state.tab === "progress" && (state.histWhy || $("#retry"))) progress(); }
// Midnight while the app is open: a screen showing "today" moves to the new day before anything is logged on the old one.
let shownToday = localDay();
setInterval(() => {
  if (document.visibilityState !== "visible") return; // hidden: the return handler moves the day and repaints (QA 31f8f6b)
  const now = localDay();
  if (now !== shownToday && state.me && state.day === shownToday) {
    // QA 1.0.1 #4: the day rolls over on every tab, not only Today; Today repaints only when on screen.
    state.day = now;
    if (state.tab === "today" && document.visibilityState === "visible") today();
  }
  shownToday = now;
}, 30000);
// Coming back to the app: send anything saved offline, and jump to a new day.
let dayWasToday = true; // was the shown day "today" when the app went to the background?
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState === "hidden") { dayWasToday = state.day === localDay(); return; }
  bigType(); // QA 1.0.1 #3: a text size changed in iOS Settings applies on return, not only after a relaunch
  if (!state.me) return;
  // QA 1.0.1 #4: back on a new day from any tab, "today" moves to the new day (a past day picked on purpose stays).
  if (dayWasToday && state.day !== localDay()) { state.day = localDay(); shownToday = state.day; if (state.tab === "today") today(); }
  scheduleReminders(); // permission or the day may have changed while away
  state.quiet = false; // a new visit: cards held back after a log may show again
  if (state.outbox.length || unread.has(K("outbox"))) { await sync(); state.hist = null; if (state.tab === "today") today(); }
  if (await healthPull()) render(); else refreshOldCharts();
  trialReminderCheck();
  redeemCheck(); // back from Apple's redeem sheet or the App Store
});

// ---------- age range (US app age laws, from January 1, 2027) ----------
// The phone is asked only where it says a law requires it (SatelyAge). It answers with one word, never the range, and
// that word goes nowhere: not to our server, usage counts, crash reports or the App Store service.
// Kept on this phone, one note: "done" after 18 or older; "under18" after under 18; otherwise the day we last asked, so
// it is once a day at most. "under18" is asked again at every open, because the answer can be wrong or a birthday
// passes, but only an 18 or older answer clears it: no answer (airplane mode) or a log out never opens the app.
const AGE_KEY = "ageAsked";
let ageBusy = false, ageAt = 0, underAge = false, appStarted = false;
async function ageCheck() {
  if (!native || DEMO || ageBusy || (underAge && Date.now() - ageAt < 60000)) return;
  ageBusy = true;
  try {
    const last = await store.get(AGE_KEY);
    if (last === "done" || last === localDay()) return;
    if (last === "under18" && CFG.adultsOnly) forAdults();
    const answer = await plugin("SatelyAge").check().then((r) => r?.answer, () => "none"); // no answer: the person comes in
    ageAt = Date.now();
    if (answer === "adult") { await store.set(AGE_KEY, "done"); if (underAge) location.reload(); }
    else if (answer === "minor" && CFG.adultsOnly) {
      await store.set(AGE_KEY, "under18");
      if (appStarted) location.reload(); else forAdults(); // a late answer: start again, so nothing goes on behind the screen
    }
    else if (!underAge) await store.set(AGE_KEY, localDay());
  } catch {} finally { ageBusy = false; }
}
function forAdults() {
  if (underAge) return;
  underAge = true;
  const el = document.createElement("div"); el.id = "adults"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "adults-h"); el.tabIndex = -1;
  el.innerHTML = `<section class="hero">
    <div class="brand-lockup">${MARK.replace(`role="img" aria-label="${BRAND}"`, 'aria-hidden="true"')}<svg class="wordmark" role="img" aria-label="${BRAND}"><use href="#i-wordmark"/></svg></div>
    <h1 id="adults-h">${BRAND} is for adults.</h1>
    <p class="muted">It's made for people 18 and older, so it isn't available here right now.</p>
    <p class="muted">For questions about food or medicine, talk with a parent, a doctor or another adult you trust.</p>
    <div class="cta"><p class="center"><a class="link" href="${CFG.site}/support" target="_blank">Help and support</a></p></div></section>`;
  document.body.append(el); document.body.classList.add("adults-only"); // app.css hides everything else, for touch and VoiceOver
  el.focus({ preventScroll: true });
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") ageCheck(); });

// ---------- start ----------
(async function start() {
  await Promise.race([ageCheck(), new Promise((r) => setTimeout(r, 1500))]); // a slow phone never holds the app back
  if (underAge) return;
  appStarted = true;
  state.prefs = { ...DEFAULT_PREFS };
  state.token = await store.get("token");
  if (!state.token) return welcome();
  const uid = await store.get("uid");
  if (uid) await useAccount(uid);
  track("app_open"); // after the account's own answer about usage stats is known
  try { await sync(); await loadMe(); render(); if (!state.offline) scheduleReminders(); askSharing(); }
  catch (e) {
    if (!state.token) return; // a 401 already signed out and showed Welcome
    // Signed in but nothing cached to show yet: say so and retry, never look logged out.
    $("#tabs").hidden = true;
    screen.innerHTML = `<div class="card"><div class="empty">${ic("cloud-off")}${esc(e.message || "No connection.")}</div><button class="ghost" id="retry">Try again</button></div>`;
    $("#retry").onclick = () => location.reload();
    window.addEventListener("online", () => location.reload(), { once: true });
    return;
  }
  healthPull().then((n) => { if (n) render(); });
  trialReminderCheck();
})();
