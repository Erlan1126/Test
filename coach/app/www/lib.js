// Pure helpers shared by the screens. No DOM or plugins here, so node can test them.
import { TZ_COORDS } from "./tzcoords.js";
const BRAND = globalThis.APP_CONFIG?.brand || "Goodserving"; // from config.js; the fallback is for node tests (scripts/rename.mjs keeps it right)
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The phone's local date as YYYY-MM-DD (not UTC: a late dinner still counts for today). */
export function localDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

export function dayLabel(day, today = localDay()) {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** SVG progress ring. value/goal capped at 100%. */
export function ring(value, goal, color, unit) {
  const r = 40, c = 2 * Math.PI * r, f = goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
  return `<div class="ring"><svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true">
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="#e8eee9" stroke-width="9"/>
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg>
    <div class="v">${Math.round(value)}<small>/ ${goal} ${unit}</small></div></div>`;
}

export const SYMPTOMS = ["nausea", "constipation", "diarrhea", "heartburn", "fatigue", "headache", "no appetite", "food noise"];
export const MEDICATIONS = ["Ozempic", "Wegovy", "Mounjaro", "Zepbound", "Wegovy pill", "Foundayo", "Rybelsus", "Compounded semaglutide", "Compounded tirzepatide", "Other"];
/** Daily pills (Wegovy pill launched Jan 2026; Foundayo approved Apr 2026). */
export const isPill = (med = "") => /pill|foundayo|rybelsus/i.test(med);
/** Oral semaglutide is taken on an empty stomach with a 30-minute wait before eating. */
export const waitToEat = (med = "") => /wegovy pill|rybelsus/i.test(med);
/** Next rating when a symptom chip is tapped: 0 → 1 → 2 → 3 → 0. */
export const nextLevel = (n) => (n >= 3 ? 0 : n + 1);

/** Plain-text summary a user can paste into a message to their doctor. */
export function doctorSummary(days, goals, medication, extra = {}) {
  const any = days.filter((d) => d.protein_g || d.fiber_g || d.water_oz || d.shot || d.strength || Object.keys(d.symptoms || {}).length);
  const w = extra.weight;
  if (!any.length && !(w && w.count)) return "No days logged in this period yet.";
  const from = days[0].day, to = days[days.length - 1].day;
  // Each average uses only the days that have that kind of entry, with the count shown.
  const avg = (k) => { const ds = days.filter((d) => d[k] > 0); return ds.length ? `${Math.round(ds.reduce((s, d) => s + d[k], 0) / ds.length)}` : null; };
  // Food averages share one base: every day with food logged, real zeros included (a day of food with 0 g fiber counts as 0).
  const foodDays = days.filter((d) => d.protein_g > 0 || d.fiber_g > 0 || d.meals > 0);
  const foodAvg = (k) => (foodDays.length ? `${Math.round(foodDays.reduce((s, d) => s + (d[k] || 0), 0) / foodDays.length)}` : null);
  const nFood = foodDays.length, nWater = days.filter((d) => d.water_oz > 0).length;
  const sym = {};
  for (const d of days) for (const [k, v] of Object.entries(d.symptoms || {})) { sym[k] = sym[k] || [0, 0]; sym[k][0]++; sym[k][1] = Math.max(sym[k][1], v); }
  const words = ["", "mild", "moderate", "bad"];
  const lines = [
    `Food and symptom log, ${from} to ${to} (${any.length} day${any.length === 1 ? "" : "s"} with entries)${medication ? `. Medicine: ${medication}` : ""}.`,
    nFood ? `Protein ${foodAvg("protein_g")} g/day (goal ${goals.protein}) and fiber ${foodAvg("fiber_g")} g/day (goal ${goals.fiber}), averaged over the ${nFood} day${nFood === 1 ? "" : "s"} with food logged.` : "No food logged in this period.",
    nWater ? `Water ${avg("water_oz")} oz/day (goal ${goals.water}) over ${nWater} day${nWater === 1 ? "" : "s"} with water logged.` : "No water logged in this period.",
    `Doses logged: ${days.filter((d) => d.shot).map((d) => `${d.day}${d.shots?.[0] ? ` (${d.shots[0]})` : ""}`).join(", ") || "none"}.`,
    `Side effects: ${Object.entries(sym).map(([k, [n, v]]) => `${k} on ${n} day${n > 1 ? "s" : ""} (worst: ${words[v] || "logged"})`).join("; ") || "none logged"}. Days without a check-in are not counted as symptom-free.`,
  ];
  if (w && w.count > 1) lines.push(`Weight: ${w.start} lb on ${w.first} to ${w.latest} lb on ${w.last} (${w.lost >= 0 ? "down" : "up"} ${Math.abs(w.lost)} lb, ${Math.abs(w.pct)}%, since the first weigh-in in ${BRAND}).`);
  else if (w && w.count) lines.push(`Weight: latest ${w.latest} lb on ${w.last}.`);
  const st = days.reduce((n, d) => n + (d.strength ? 1 : 0), 0);
  if (st) lines.push(`Strength training on ${st} day${st === 1 ? "" : "s"}.`);
  if (extra.pattern) lines.push(`Pattern (last 8 weeks): ${extra.pattern}`);
  for (const l of extra.more || []) lines.push(l);
  lines.push("Nutrition numbers are estimates: from AI photo or text checks, package labels, or typed in by the user.");
  return lines.join("\n");
}

/**
 * The doctor summary's sections (item 22, sheet 20), built only from what was logged in `days` (oldest first,
 * usually 28): dose steps and sites, side-effect days with a plain pattern note, the weight trend and eating
 * averages. Every note is a count or a date range, never advice, and a day without a check-in is not counted as
 * symptom-free.
 *  - shots: [{ day, label }] (any order, pills left out). weights: [{ day, lb }].
 */
export function doctorReport({ days = [], shots = [], weights = [], goals = {}, schedule } = {}) {
  if (!days.length) return null;
  const from = days[0].day, to = days[days.length - 1].day, inside = (d) => d >= from && d <= to;
  const real = shots.filter((x) => x && x.label !== "pill" && /^\d{4}-\d{2}-\d{2}$/.test(x.day || "")).sort((a, b) => a.day.localeCompare(b.day));
  // Dose: every step that touches the period, the shots inside it, long gaps, and the sites used.
  const every = normSchedule(schedule).every || 7;
  const steps = doseSteps(real).map((st, i, all) => ({ ...st, stepUp: i > 0 && st.mg > all[i - 1].mg, stepDown: i > 0 && st.mg < all[i - 1].mg })).filter((st) => st.last >= from && st.from <= to);
  const inShots = real.filter((x) => inside(x.day));
  let gaps = 0; for (let i = 1; i < inShots.length; i++) if (dayNum(inShots[i].day) - dayNum(inShots[i - 1].day) > every + 3) gaps++;
  const sites = [...new Set(inShots.map((x) => parseShot(x.label).site).filter(Boolean))];
  // Side effects: days with each, the worst level, and one pattern note.
  const sym = {};
  for (const d of days) for (const [k, v] of Object.entries(d.symptoms || {})) (sym[k] ||= []).push({ day: d.day, v: Number(v) || 0 });
  const afterShot = (day) => { let last = null; for (const x of real) { if (x.day <= day) last = x.day; else break; } return last ? dayNum(day) - dayNum(last) + 1 : null; };
  const weekOf = (day) => Math.min(Math.ceil(days.length / 7), Math.floor((dayNum(day) - dayNum(from)) / 7) + 1);
  const lastWeekFrom = addDays(to, -6);
  const effects = Object.entries(sym).map(([name, list]) => {
    const n = list.length; let note = "";
    const idx = list.map((e) => afterShot(e.day)).filter((k) => k != null && k <= every);
    if (n >= 3 && idx.length === n) {
      // The two neighbouring days after a shot that hold the most of them.
      let best = null; for (let k = 1; k < every; k++) { const c = idx.filter((x) => x === k || x === k + 1).length; if (!best || c > best.c) best = { k, c }; }
      if (best && best.c / n >= 0.6) note = `Mostly days ${best.k}–${best.k + 1} after a shot`;
    }
    const weeks = [...new Set(list.map((e) => weekOf(e.day)))];
    if (!note && weeks.length === 1 && days.length > 7) note = `Week ${weeks[0]} of ${Math.ceil(days.length / 7)}`;
    if (!note && n >= 2 && !list.some((e) => e.day >= lastWeekFrom)) note = "None logged in the last 7 days";
    return { name, days: n, worst: Math.max(...list.map((e) => e.v)), note };
  }).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
  // Weight: the weigh-ins inside the period.
  const wl = weights.filter((w) => w.lb > 0 && inside(w.day)).sort((a, b) => a.day.localeCompare(b.day));
  let weight = null;
  if (wl.length) {
    const a = wl[0], b = wl[wl.length - 1], span = dayNum(b.day) - dayNum(a.day), change = +(b.lb - a.lb).toFixed(1);
    weight = { start: a.lb, latest: b.lb, first: a.day, last: b.day, count: wl.length, change, perWeek: span >= 7 ? +(change / (span / 7)).toFixed(1) : null, points: wl.map((w) => ({ day: w.day, lb: w.lb })) };
  }
  // Eating: averages over the days that have food (or water) logged.
  const food = days.filter((d) => d.protein_g > 0 || d.fiber_g > 0 || d.meals > 0), water = days.filter((d) => d.water_oz > 0);
  const mean = (list, k) => (list.length ? Math.round(list.reduce((t, d) => t + (d[k] || 0), 0) / list.length) : null);
  const eating = { foodDays: food.length, protein: mean(food, "protein_g"), fiber: mean(food, "fiber_g"), proteinGoal: goals.protein ?? null, fiberGoal: goals.fiber ?? null,
    goalDays: goals.protein ? food.filter((d) => d.protein_g >= goals.protein).length : null, waterDays: water.length, water: mean(water, "water_oz"), waterGoal: goals.water ?? null,
    strengthDays: days.filter((d) => d.strength).length };
  return { from, to, dose: { steps, shots: inShots.length, gaps, sites, every }, effects, checkinDays: days.filter((d) => Object.keys(d.symptoms || {}).length).length, weight, eating };
}
/** The report's dose and side-effect lines for the plain-text and PDF summary. */
export function doctorReportLines(r) {
  if (!r) return [];
  const out = [];
  if (r.dose.steps.length) out.push(`Dose steps: ${r.dose.steps.map((st) => `${st.mg} mg from ${st.from} (${st.count} shot${st.count === 1 ? "" : "s"}${st.stepUp ? ", step-up" : st.stepDown ? ", step-down" : ""})`).join("; ")}.`);
  if (r.dose.shots) out.push(`${r.dose.shots} dose${r.dose.shots === 1 ? "" : "s"} logged in this period${r.dose.gaps ? `, with ${r.dose.gaps} gap${r.dose.gaps === 1 ? "" : "s"} longer than ${r.dose.every + 3} days` : ""}.${r.dose.sites.length ? ` Sites used: ${r.dose.sites.join(", ").toLowerCase()}.` : ""}`);
  const noted = r.effects.filter((e) => e.note);
  if (noted.length) out.push(`Side-effect patterns: ${noted.map((e) => `${e.name}: ${e.note.toLowerCase()}`).join("; ")}.`);
  if (r.weight && r.weight.perWeek != null && r.weight.change) out.push(`Weight trend in this period: ${r.weight.change < 0 ? "down" : "up"} about ${Math.abs(r.weight.perWeek)} lb a week over ${r.weight.count} weigh-ins.`);
  return out;
}

// ---------- the shot week ----------

/** Injection sites in the order Goodserving suggests rotating them. */
export const SITES = ["Left belly", "Right belly", "Left thigh", "Right thigh", "Left arm", "Right arm"];

/** A shot log's label is "dose · site" (either part may be missing). */
export function parseShot(label = "") {
  const [a = "", b = ""] = String(label).split(" · ").map((s) => s.trim());
  if (!b && SITES.includes(a)) return { dose: "", site: a };
  return { dose: a, site: SITES.includes(b) ? b : "" };
}
export const shotLabel = (dose, site) => [String(dose || "").trim(), site].filter(Boolean).join(" · ").slice(0, 60);

/** The site after the most recent one used, so the same spot isn't hit twice in a row. */
export function nextSite(shots = []) {
  const last = shots.map((s) => parseShot(s.label).site).find(Boolean);
  return last ? SITES[(SITES.indexOf(last) + 1) % SITES.length] : SITES[0];
}

const daysBetween = (a, b) => {
  const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

/**
 * How often the dose is due. `{ every: N }` = every N days (7 = weekly, the default);
 * `{ weekdays: [1, 4] }` = on chosen weekdays (0 = Sunday). Bad input falls back to weekly.
 */
export function normSchedule(s) {
  const wd = Array.isArray(s?.weekdays) ? [...new Set(s.weekdays.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [];
  if (wd.length) return { weekdays: wd };
  const n = Math.round(Number(s?.every));
  return { every: n >= 1 && n <= 28 ? n : 7 };
}

const weekdayOf = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d).getDay(); };

/** The day the next dose is due after `lastShotDay` (or today when there is none). */
export function nextDueDay(lastShotDay, schedule, today = localDay()) {
  const s = normSchedule(schedule);
  if (!lastShotDay) return today;
  if (s.every) return addDays(lastShotDay, s.every);
  for (let i = 1; i <= 7; i++) { const d = addDays(lastShotDay, i); if (s.weekdays.includes(weekdayOf(d))) return d; }
  return addDays(lastShotDay, 7);
}

/** "Weekly", "Every 10 days", "Mon and Thu". */
export function scheduleLabel(schedule) {
  const s = normSchedule(schedule);
  if (s.weekdays) {
    const n = s.weekdays.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]);
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0];
  }
  return s.every === 7 ? "Weekly" : s.every === 1 ? "Daily" : `Every ${s.every} days`;
}

/**
 * The 7 days shown in the shot strip. With a dose logged that is not yet overdue, the strip
 * starts on that dose day; otherwise it starts today and `due` is true. `next` marks the
 * day the next dose is due when it falls inside the strip.
 */
export function shotWeek(lastShotDay, today = localDay(), schedule) {
  const nextDue = nextDueDay(lastShotDay, schedule, today);
  const since = lastShotDay ? daysBetween(lastShotDay, today) : Infinity;
  const inCycle = since >= 0 && today < nextDue;
  const start = inCycle && since < 7 ? lastShotDay : today;
  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const days = [...Array(7)].map((_, i) => {
    const day = addDays(start, i);
    return { day, letter: letters[weekdayOf(day)], n: i + 1, shot: inCycle && day === lastShotDay, next: inCycle && day === nextDue, today: day === today };
  });
  // `due` also covers "no shot known" and "overdue". Only `dueToday` may tell someone that today is shot day.
  return { days, dayOfWeek: inCycle ? since + 1 : 0, due: !inCycle, dueToday: !!lastShotDay && nextDue === today, since: lastShotDay ? since : null, nextDue };
}

/**
 * "Your week with Pro" (next update item 7): the 7 days ahead, from the person's own shot day, with what Pro adds.
 * Shot users with a logged dose start on the next dose day when it falls in the coming week (else today); the two
 * days after it are gentle days. Every week has one Monday, the day of the full Monday note. No dose known: no shot tags.
 */
export function proWeek({ lastShotDay = null, schedule, today = localDay(), pill = false, stopped = false } = {}) {
  const letters = ["S", "M", "T", "W", "T", "F", "S"], names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const shots = !pill && !stopped && !!lastShotDay;
  const next = shots ? nextDueDay(lastShotDay, schedule, today) : null;
  const shotToday = shots && lastShotDay === today;
  const start = shotToday ? today : next && next >= today && daysBetween(today, next) < 7 ? next : today;
  const shotAt = shotToday || (next && start === next) ? 0 : -1;
  const days = [...Array(7)].map((_, i) => {
    const day = addDays(start, i), dow = weekdayOf(day);
    const tag = i === shotAt ? "shot" : shotAt === 0 && (i === 1 || i === 2) ? "gentle" : dow === 1 ? "note" : "";
    return { day, dow, letter: letters[dow], tag };
  });
  const lines = [];
  if (shotAt === 0) {
    lines.push({ when: `${names[days[0].dow]}, shot day`, what: "A protein-first breakfast before your shot" });
    lines.push({ when: `${names[days[1].dow]} and ${names[days[2].dow]}`, what: "Gentle days: cool, easy foods in 15–20 g bites" });
  } else lines.push({ when: "Every day", what: "An AI coach that remembers what you like" });
  lines.push({ when: "Mon", what: "Your first Monday note from your AI coach" });
  return { days, lines };
}

/**
 * Every day the protein goal was hit. Days older than the loaded history are kept from the phone;
 * days inside it are counted again from the meals and the goal as they are now, so this number
 * always agrees with the streak and the "of 28 days" beside it (real-iPhone pass, build 2612200044:
 * "2 Goal days" next to "0 of 28 days" after the goal went up).
 */
export function mergeGoalDays(prev, days, goal) {
  const list = days || [], first = list.length ? list.reduce((m, d) => (d.day < m ? d.day : m), list[0].day) : null;
  const set = new Set((prev || []).filter((d) => first === null || d < first));
  for (const d of list) if (goal > 0 && d.protein_g >= goal) set.add(d.day);
  return [...set].sort().slice(-1000);
}

/** The one-line status under the protein ring on Today. Plain, calm, first match wins. */
export function statusLine({ isToday = true, dayName = "", proteinLeft = 0, perMeal = 30, queasy = false, lowAppetite = false, week = null, shotLogged = false, mealsCount = 0, status = "on", roughDays = [], roughDay = false, regain = false, hour = 12 }) {
  if (!isToday) return ""; // a past day says its result under its own title (skyBand)
  if (queasy || lowAppetite) return "Go gentle today: small, cool, high-protein bites. Can't keep fluids down? Call your doctor.";
  if (status !== "stopped" && week?.dueToday && !shotLogged) return "Shot day. Log it when it's done.";
  if (roughDay) {
    const l = roughDays.length ? roughDays : [week?.dayOfWeek].filter(Boolean);
    const span = l.length > 1 ? `Days ${l.slice(0, -1).join(", ")} and ${l[l.length - 1]} after your shot tend` : `Day ${l[0]} after your shot tends`;
    return `${span} to be harder. Plan easy protein.`;
  }
  if (regain) return "Up a little from your low. Keep protein and strength steady.";
  if (proteinLeft <= 0) return "Goal reached. Nice work today.";
  if (!mealsCount && hour < 11) return `Start with protein at breakfast, about ${perMeal} g.`;
  return `${Math.ceil(proteinLeft)} g to go. Aim for about ${perMeal} g at your next meal.`;
}

/** "This week" on Progress, from the last 7 days of the summary. Only says what the data shows. */
export function weekSummary(days, goals) {
  const week = days.slice(-7);
  const logged = week.filter((d) => d.protein_g || d.water_oz || d.shot || Object.keys(d.symptoms || {}).length);
  if (logged.length < 2) return null;
  const hit = week.filter((d) => d.protein_g >= goals.protein).length;
  const water = week.filter((d) => d.water_oz >= goals.water).length;
  const fiberAvg = Math.round(logged.reduce((s, d) => s + d.fiber_g, 0) / logged.length);
  const sick = week.filter((d) => Object.keys(d.symptoms || {}).length).length;
  const strength = week.reduce((s, d) => s + (d.strength || 0), 0);
  const lines = [`Protein goal on ${hit} of 7 days`, `Water goal on ${water} of 7 days`,
    fiberAvg >= goals.fiber ? `Fiber averaged ${fiberAvg} g a day, on goal` : `Fiber averaged ${fiberAvg} g a day (goal ${goals.fiber} g)`];
  if (strength) lines.push(`${strength} strength session${strength > 1 ? "s" : ""}`);
  if (sick) lines.push(`Side effects on ${sick} day${sick > 1 ? "s" : ""}. If they get worse or don't stop, tell your doctor.`);
  return { lines, hit };
}

// ---------- body, muscle, shot cycle ----------

/**
 * Suggested daily protein from goal weight in pounds. The 2025 joint GLP-1 nutrition advisory
 * (ACLM, ASN, OMA, TOS) cites 1.2-1.6 g/kg during weight loss, or a flat 80-120 g a day for
 * adherence. We use 1.4 g per kg of goal weight, rounded to 5 and kept between 80 and 120 g.
 */
export function proteinFor(goalLb) {
  const w = Number(goalLb);
  if (!w || w < 70 || w > 700) return null;
  return Math.max(80, Math.min(120, Math.round(((w / 2.2046) * 1.4) / 5) * 5));
}

/** About how much protein to aim for at each meal (spread over ~4 eating times, 20-35 g). */
export const proteinPerMeal = (goal) => Math.max(20, Math.min(35, Math.round(Number(goal || 100) / 4 / 5) * 5));

/**
 * Maintenance: where the latest weight sits against a kept range {low, high} in pounds, and
 * how many of the weigh-ins in the last 28 days landed inside it.
 */
export function maintainStatus(entries, range) {
  if (!range || !(range.low > 0) || !(range.high >= range.low) || !entries.length) return null;
  const list = entries.slice().sort((a, b) => (a.day < b.day ? -1 : 1));
  const last = list[list.length - 1];
  const recent = list.filter((e) => dayNum(last.day) - dayNum(e.day) <= 28);
  const inside = (lb) => lb >= range.low && lb <= range.high;
  return { latest: last.lb, state: inside(last.lb) ? "in" : last.lb > range.high ? "above" : "below",
    inRange: recent.filter((e) => inside(e.lb)).length, of: recent.length, over: +Math.max(0, last.lb - range.high).toFixed(1) };
}

/** A spreadsheet (CSV) of the days and weigh-ins, for the user to keep or share. */
export function toCSV(days, weights = [], shots = [], medication = "") {
  const w = Object.fromEntries(weights.map((e) => [e.day, e.lb]));
  const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const rows = [["date", "protein_g", "fiber_g", "calories", "water_oz", "dose_logged", "strength", "weight_lb", "side_effects", "dose", "injection_site", "current_medicine"]];
  // Dose and site come from each shot as it was logged. The medicine is the one in the plan now: older shots never stored theirs.
  const given = (day, part) => shots.filter((s) => s.day === day).reverse().map((s) => (s.label === "pill" ? "" : parseShot(s.label)[part])).filter(Boolean).join("; ");
  for (const d of days) rows.push([d.day, Math.round(d.protein_g), Math.round(d.fiber_g), Math.round(d.calories || 0), Math.round(d.water_oz), d.shot ? "yes" : "", d.strength || 0, w[d.day] ?? d.weight ?? "",
    Object.entries(d.symptoms || {}).map(([k, v]) => `${k} ${v}/3`).join("; "),
    given(d.day, "dose"), given(d.day, "site"), d.shot ? medication : ""]);
  return "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\n");
}

/** Half-life in days by medicine (FDA labels: semaglutide ~1 week, tirzepatide ~5 days). */
export const knownDrug = (medication = "") => /ozempic|wegovy|semaglutide|mounjaro|zepbound|tirzepatide/i.test(medication) && !/pill|rybelsus|oral/i.test(medication);
export function halfLife(medication = "") {
  if (/ozempic|wegovy|semaglutide/i.test(medication)) return 7;
  if (/mounjaro|zepbound|tirzepatide/i.test(medication)) return 5;
  return 6;
}

/** The milligrams in a dose like "2.5 mg" or ".5 mg"; null for units, clicks or no number. */
export function doseNumber(label = "") {
  const txt = String(parseShot(label).dose || label);
  if (/unit|click|\bu\b/i.test(txt)) return null; // syringe units or pen clicks are not milligrams
  const m = txt.match(/(\d*\.?\d+)\s*mg/i) || txt.match(/(\d*\.\d+|\d+)/);
  return m ? Number(m[1]) : null;
}

/** Pen strengths on the FDA labels, in mg, for the dose chips; [] for medicines without a fixed set (compounded, other). */
export function doseStrengths(med = "") {
  if (/mounjaro|zepbound/i.test(med) && !/compounded/i.test(med)) return [2.5, 5, 7.5, 10, 12.5, 15];
  if (/^ozempic$/i.test(med.trim())) return [0.25, 0.5, 1, 2];
  if (/^wegovy$/i.test(med.trim())) return [0.25, 0.5, 1, 1.7, 2.4];
  return [];
}

/** A typed dose as milligrams: "5", "2.5 mg", ",5" -> 5, 2.5, 0.5; null when empty, not a number, or out of 0-60 mg. */
export function parseMg(text = "") {
  const t = String(text).trim().replace(",", ".").replace(/\s*mg$/i, "");
  if (!t || !/^\d*\.?\d+$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 60 ? Math.round(n * 100) / 100 : null;
}

/**
 * The dose steps from the logged shots, oldest first: each time the milligrams change a new step starts
 * ("2.5 mg from Oct 1, 4 shots"). Shots without a milligram number are left out. Only records what was logged:
 * Goodserving never suggests a dose.
 */
export function doseSteps(shots = []) {
  const known = shots.filter((s) => s && s.label !== "pill" && /^\d{4}-\d{2}-\d{2}$/.test(s.day || ""))
    .map((s) => ({ day: s.day, mg: doseNumber(s.label) })).filter((s) => s.mg > 0)
    .sort((a, b) => a.day.localeCompare(b.day));
  const steps = [];
  for (const s of known) {
    const cur = steps[steps.length - 1];
    if (cur && cur.mg === s.mg) { cur.last = s.day; cur.count++; }
    else steps.push({ mg: s.mg, from: s.day, last: s.day, count: 1 });
  }
  return steps;
}

/**
 * The newest dose step when it is a step-up: more milligrams than the step before it. null when there is no
 * earlier step, the dose went down, or shots carry no milligrams. Only reads what was logged.
 */
export function doseStepUp(shots = []) {
  const st = doseSteps(shots), cur = st[st.length - 1], prev = st[st.length - 2];
  return cur && prev && cur.mg > prev.mg ? { ...cur, prev: prev.mg, key: `${cur.mg}@${cur.from}` } : null;
}

/**
 * Shot reminders beyond the dose-day one (item 23, sheet 20: "Your reminders follow your new dose"). Each is a
 * local notification { id, day, hour, title, body }, only for moments still ahead of `today`/`hourNow`:
 *  - eve (id 6): the evening before (7 PM unless changed) the next dose is due.
 *  - after (ids 7, 8): noon on days 2 and 3 after a shot, for the first 4 weeks on a stepped-up dose, when the
 *    stomach effects are most common (FDA labels for semaglutide and tirzepatide: mostly during dose escalation).
 *  - month (id 9): 9 AM four weeks after the first shot on the stepped-up dose.
 * Goodserving never changes or suggests a dose: every date here comes from shots the person logged.
 */
export function shotNudges({ shots = [], schedule, reminders = {}, today = localDay(), hourNow = new Date().getHours(), minuteNow = 0, eveAt = "19:00" } = {}) {
  const real = shots.filter((s) => s && s.label !== "pill" && /^\d{4}-\d{2}-\d{2}$/.test(s.day || "")).sort((a, b) => b.day.localeCompare(a.day));
  const last = real[0], out = [];
  if (!last) return out;
  const add = (id, day, at, title, body) => {
    const [hour, minute] = at.split(":").map(Number);
    if (day > today || (day === today && hourNow * 60 + minuteNow < hour * 60 + minute)) out.push({ id, day, hour, minute, title, body });
  };
  if (reminders.eve) { const due = nextDueDay(last.day, schedule, today); add(6, addDays(due, -1), eveAt, "Shot tomorrow", "Pick a site and keep gentle foods handy."); }
  const up = doseStepUp(real), mg = up ? `${up.mg} mg` : "";
  if (up && reminders.after && last.day >= up.from && last.day <= addDays(up.from, 27)) {
    add(7, addDays(last.day, 1), "12:00", "Go gentle today", `Day 2 after your shot on ${mg}. Small meals and extra fluids often help.`);
    add(8, addDays(last.day, 2), "12:00", "Go gentle today", `Day 3 after your shot on ${mg}. Protein first, in small bites.`);
  }
  if (up && reminders.month) add(9, addDays(up.from, 28), "09:00", `4 weeks on ${mg}`, "Talk to your doctor before any next step-up.");
  return out;
}

/** Reminder times the person can change (big update, row 6). "HH:MM" on the phone's own clock; a bad value falls back. */
export const REMINDER_TIMES = { dose: "09:00", pill: "08:00", protein: "16:00", weigh: "08:00", eve: "19:00" };
export const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || "");
export const reminderTime = (times, key, pill = false) => (isTime(times?.[key]) ? times[key] : REMINDER_TIMES[key === "dose" && pill ? "pill" : key]);
export const minutesOf = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

/**
 * The days a shot reminder fires (row 6, QA 2: one forgotten log used to end them for good). The first is the day the
 * next dose is due. After a due day with nothing logged, up to three follow, at least a week apart, each on a day the
 * schedule names. Those are marked `missed`: they ask about the log and never say a dose is due.
 */
export function doseReminderDays({ last, schedule, today = localDay(), nowMin = 0, at = 540 } = {}) {
  if (!last) return [];
  const out = [], ahead = (d) => d > today || (d === today && nowMin < at);
  let d = nextDueDay(last, schedule, today), prev = null;
  if (ahead(d)) out.push({ day: d, missed: false });
  prev = d;
  for (let i = 0; i < 2000 && out.filter((x) => x.missed).length < 3; i++) {
    d = nextDueDay(d, schedule, today);
    if (daysBetween(prev, d) < 7) continue;
    prev = d;
    if (ahead(d)) out.push({ day: d, missed: true });
  }
  return out;
}

/** The next `n` days with a protein check: not today once the goal is met or the time has passed. */
export function proteinCheckDays({ today = localDay(), metToday = false, nowMin = 0, at = 960, n = 14 } = {}) {
  const from = metToday || nowMin >= at ? 1 : 0;
  return Array.from({ length: n }, (_, i) => addDays(today, i + from));
}

const dayNum = (day) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

/**
 * Rough medicine level for each day from `from` to `to`, from the logged shots and the
 * medicine's half-life. Each shot rises over ~1-2 days, then halves every half-life.
 * Values are relative (the highest point is 1). Not a blood test.
 */
export function medLevels(shots, medication, from, to) {
  const hl = halfLife(medication), ka = Math.log(2) / 0.8, ke = Math.log(2) / hl;
  if (!knownDrug(medication) || !shots.length) return [];
  // Doses without a milligram number borrow the typical logged dose, so timing still shapes the curve.
  const known = shots.map((s) => doseNumber(s.label)).filter((d) => d > 0).sort((a, b) => a - b);
  const typical = known.length ? known[Math.floor(known.length / 2)] : 1;
  const pts = shots.map((s) => ({ t: dayNum(s.day), dose: doseNumber(s.label) || typical }));
  const out = [];
  for (let t = dayNum(from), end = dayNum(to); t <= end && out.length < 200; t += 0.5) {
    let v = 0;
    for (const p of pts) { const dt = t - p.t; if (dt >= 0) v += p.dose * (ka / (ka - ke)) * (Math.exp(-ke * dt) - Math.exp(-ka * dt)); }
    out.push({ t: t - dayNum(from), v });
  }
  const max = Math.max(...out.map((p) => p.v), 0);
  return out.map((p) => ({ t: p.t, v: max ? p.v / max : 0 }));
}

/**
 * Which day of the shot week side effects tend to show up, from history days that carry
 * `shot` and `symptoms`. Needs at least 2 shot weeks with a symptom logged.
 */
export function cyclePattern(days) {
  let start = null; const byDay = Array.from({ length: 7 }, () => ({ n: 0, sick: 0 })); let weeks = 0;
  for (const d of days) {
    if (d.shot) { start = d.day; weeks++; }
    if (!start) continue;
    const i = Math.round(dayNum(d.day) - dayNum(start));
    if (i < 0 || i > 6) continue;
    byDay[i].n++;
    if (d.symptoms?.nausea || d.symptoms?.["no appetite"] || d.symptoms?.fatigue) byDay[i].sick++;
  }
  const sickDays = byDay.map((b, i) => ({ day: i + 1, rate: b.n ? b.sick / b.n : 0, sick: b.sick })).filter((b) => b.sick >= 2 && b.rate >= 0.5);
  if (weeks < 2 || !sickDays.length) return { weeks, days: [], text: "" };
  const list = sickDays.map((b) => b.day);
  const span = list.length === 1 ? `day ${list[0]}` : list.length === 2 ? `days ${list[0]} and ${list[1]}` : `days ${list[0]} to ${list[list.length - 1]}`;
  return { weeks, days: list, text: `You tend to feel off on ${span} after your shot. Plan easy protein for then.` };
}

/** Weight trend from [{day, lb}] (any order). */
export function weightStats(entries, goalLb = 0) {
  const list = entries.filter((e) => e.lb > 0).slice().sort((a, b) => (a.day < b.day ? -1 : 1));
  if (!list.length) return null;
  const first = list[0], last = list[list.length - 1];
  const lowest = list.reduce((m, e) => (e.lb < m.lb ? e : m), first);
  const weeks = Math.max(1, (dayNum(last.day) - dayNum(first.day)) / 7);
  const lost = +(first.lb - last.lb).toFixed(1);
  // Regain watch: up 3% or more from the lowest point logged in the last 60 days.
  const recentLow = list.filter((e) => dayNum(last.day) - dayNum(e.day) <= 60).reduce((m, e) => (e.lb < m.lb ? e : m), last);
  const regain = last.lb >= recentLow.lb * 1.03 && last.day !== recentLow.day;
  const toGo = goalLb > 0 ? +Math.max(0, last.lb - goalLb).toFixed(1) : null;
  return { start: first.lb, latest: last.lb, lost, pct: +((lost / first.lb) * 100).toFixed(1), perWeek: list.length > 1 ? +(lost / weeks).toFixed(1) : 0,
    lowest: lowest.lb, regain, toGo, count: list.length, first: first.day, last: last.day };
}

/** Days in a row (ending today or yesterday) where protein reached the goal. */
export function proteinStreak(days, goal) {
  let n = 0;
  const list = days.slice().sort((a, b) => (a.day < b.day ? 1 : -1));
  for (let i = 0; i < list.length; i++) {
    const hit = list[i].protein_g >= goal;
    if (i === 0 && !hit) continue; // today isn't over yet
    if (!hit || (i > 0 && dayNum(list[i - 1].day) - dayNum(list[i].day) !== 1)) break;
    n++;
  }
  return n;
}

/** Longest run of consecutive protein-goal days in the list. */
export function bestStreak(days, goal) {
  let run = 0, best = 0, prev = null;
  for (const d of days.slice().sort((a, b) => (a.day < b.day ? -1 : 1))) {
    const next = prev !== null && dayNum(d.day) - prev === 1;
    run = d.protein_g >= goal ? (next ? run + 1 : 1) : 0;
    prev = dayNum(d.day); best = Math.max(best, run);
  }
  return best;
}

/** Strength sessions in the 7 days ending on `today`. */
export const strengthThisWeek = (days, today = localDay()) =>
  days.filter((d) => dayNum(today) - dayNum(d.day) < 7 && dayNum(today) >= dayNum(d.day)).reduce((s, d) => s + (d.strength || 0), 0);

/** Milestones, earned from history: id, name, how to earn it, line icon. */
export const BADGES = [
  ["first-meal", "First meal logged", "Log your first meal", "utensils"],
  ["first-shot", "First dose logged", "Log your first shot or pill", "syringe"],
  ["protein-1", "First protein goal", "Reach your protein goal once", "target"],
  ["streak-3", "3-day streak", "Protein goal 3 days in a row", "flame"],
  ["streak-7", "7-day streak", "Protein goal 7 days in a row", "trophy"],
  ["strong-2", "Two strength days", "2 strength sessions in one week", "dumbbell"],
  ["water-5", "Hydrated", "Water goal on 5 days", "drop"],
  ["weigh-4", "Four weigh-ins", "Log your weight 4 times", "scale"],
];
export function earnedBadges({ days = [], goals = { protein: 100, water: 64 }, weights = 0, meals = 0, today = localDay() }) {
  const got = new Set();
  if (meals > 0 || days.some((d) => d.protein_g > 0)) got.add("first-meal");
  if (days.some((d) => d.shot)) got.add("first-shot");
  if (days.some((d) => d.protein_g >= goals.protein)) got.add("protein-1");
  let run = 0, best = 0, prev = null;
  for (const d of days.slice().sort((a, b) => (a.day < b.day ? -1 : 1))) {
    const next = prev !== null && dayNum(d.day) - prev === 1;
    run = d.protein_g >= goals.protein ? (next ? run + 1 : 1) : 0;
    prev = dayNum(d.day); best = Math.max(best, run);
  }
  if (best >= 3) got.add("streak-3");
  if (best >= 7) got.add("streak-7");
  for (const d of days) if (strengthThisWeek(days, d.day) >= 2) { got.add("strong-2"); break; }
  if (days.filter((d) => d.water_oz >= goals.water).length >= 5) got.add("water-5");
  if (weights >= 4) got.add("weigh-4");
  return BADGES.filter(([id]) => got.has(id)).map(([id]) => id);
}

/** The day each milestone was reached, read from the history itself: the first day by which it was true. */
export function milestoneDates({ days = [], goals, weightDays = [] }) {
  const out = {}, sorted = days.slice().sort((a, b) => (a.day < b.day ? -1 : 1));
  sorted.forEach((d, i) => { for (const id of earnedBadges({ days: sorted.slice(0, i + 1), goals })) out[id] ??= d.day; });
  const w = weightDays.slice().sort(); if (w.length >= 4) out["weigh-4"] = w[3];
  return out;
}

/** One-tap foods that go down easy on queasy or low-appetite days. Typical US label values. */
export const EASY_PROTEIN = [
  { name: "Protein shake", protein_g: 30, fiber_g: 1, calories: 160, serving: "1 bottle (11 oz)" },
  { name: "Greek yogurt cup", protein_g: 16, fiber_g: 0, calories: 120, serving: "1 cup (150 g)" },
  { name: "Cottage cheese, ½ cup", protein_g: 13, fiber_g: 0, calories: 100, serving: "½ cup (113 g)" },
  { name: "2 boiled eggs", protein_g: 12, fiber_g: 0, calories: 140, serving: "2 large eggs" },
  { name: "String cheese", protein_g: 7, fiber_g: 0, calories: 80, serving: "1 stick (28 g)" },
  { name: "Bone broth, 1 cup", protein_g: 9, fiber_g: 0, calories: 45, serving: "1 cup (240 ml)" },
  { name: "Turkey slices, 2 oz", protein_g: 12, fiber_g: 0, calories: 60, serving: "2 oz (56 g)" },
  { name: "Protein bar", protein_g: 20, fiber_g: 5, calories: 200, serving: "1 bar (60 g)" },
];

/** Day totals, same as the server's, so things saved on the phone add up too. */
export function dayTotals(meals, logs) {
  const r1 = (n) => Math.round(n * 10) / 10;
  const symptoms = {};
  for (const l of logs) if (l.kind === "symptom") symptoms[l.label] = Math.max(symptoms[l.label] ?? 0, Number(l.amount));
  const w = logs.filter((l) => l.kind === "weight").map((l) => Number(l.amount));
  return {
    protein_g: r1(meals.reduce((s, m) => s + Number(m.protein_g), 0)), fiber_g: r1(meals.reduce((s, m) => s + Number(m.fiber_g), 0)),
    calories: Math.round(meals.reduce((s, m) => s + Number(m.calories), 0)),
    water_oz: r1(logs.filter((l) => l.kind === "water").reduce((s, l) => s + Number(l.amount), 0)),
    shot: logs.some((l) => l.kind === "shot"), strength: logs.filter((l) => l.kind === "strength").length, weight: w.length ? w[w.length - 1] : null, symptoms,
  };
}

/** Joins two saved texts of the same thing (a list, or days by date): the older one first, the newer one wins, nothing twice. */
export function joinSaved(older, newer) {
  const read = (t) => { try { return JSON.parse(t); } catch { return null; } };
  const a = read(older), b = read(newer);
  if (a == null || b == null) return b == null ? older : newer;
  if (!Array.isArray(a) || !Array.isArray(b)) return JSON.stringify(Array.isArray(a) || Array.isArray(b) ? b : { ...a, ...b });
  const key = (x) => x?.id ?? x?.cid ?? JSON.stringify(x), have = new Set(b.map(key));
  return JSON.stringify([...a.filter((x) => !have.has(key(x))), ...b]);
}

/** Adds what is saved on the phone (not yet on the server) to the history days. */
export function mergeDays(days, items) {
  return days.map((d) => {
    const mine = items.filter((i) => i.body.day === d.day);
    if (!mine.length) return { strength: 0, weight: null, ...d };
    const out = { strength: 0, weight: null, ...d, symptoms: { ...(d.symptoms || {}) } };
    for (const { path, body: b } of mine) {
      if (path === "/meals" && b.quick) { out.protein_g += b.quick.protein_g; out.fiber_g += b.quick.fiber_g; out.calories = (out.calories || 0) + b.quick.calories; }
      else if (b.kind === "water") out.water_oz += b.amount;
      else if (b.kind === "strength") out.strength++;
      else if (b.kind === "weight") out.weight = b.amount;
      else if (b.kind === "shot") { out.shot = true; out.shots = [...(out.shots || []), b.label]; }
      else if (b.kind === "symptom") out.symptoms[b.label] = Math.max(out.symptoms[b.label] || 0, b.amount);
    }
    return out;
  });
}

/** Workout types from Apple Health that count as a strength (muscle shield) session. */
// Only types that are resistance work by definition; mixed cardio types (HIIT, boot camp, barre, cross training) are left out.
export const STRENGTH_WORKOUTS = new Set(["traditionalStrengthTraining", "functionalStrengthTraining", "strengthTraining", "weightlifting", "calisthenics"]);

/** Our own app in the health stores: Apple's id, and Google Play's (its own since Dec 24, 2026). */
const OWN_APPS = ["com.erlenco.sately", "com.erlanandco.goodserving"];
/**
 * What to bring in from Apple Health: the last weight of each day Goodserving has no weight for, and one
 * strength session per day Goodserving has none for. Skips Goodserving's own writes and anything already imported.
 */
export function healthImports({ samples = [], workouts = [], weightDays = [], strengthDays = [], seen = [], own = OWN_APPS }) {
  const haveW = new Set(weightDays), haveS = new Set(strengthDays), done = new Set(seen);
  const byDay = {};
  for (const s of samples) {
    if (own.includes(s.sourceId) || !(s.value > 20 && s.value < 320)) continue; // kg
    const day = localDay(new Date(s.startDate));
    if (haveW.has(day) || done.has(`w:${day}`)) continue;
    if (!byDay[day] || s.startDate > byDay[day].at) byDay[day] = { at: s.startDate, lb: Math.round(s.value * 2.20462 * 10) / 10 };
  }
  const weights = Object.entries(byDay).map(([day, v]) => ({ day, lb: v.lb })).sort((a, b) => (a.day < b.day ? -1 : 1));
  const sDays = {};
  for (const w of workouts) {
    if (!STRENGTH_WORKOUTS.has(w.workoutType) || own.includes(w.sourceId)) continue;
    const day = localDay(new Date(w.startDate));
    if (haveS.has(day) || done.has(`s:${day}`)) continue;
    sDays[day] = Math.max(sDays[day] || 0, Math.round((w.duration || 0) / 60));
  }
  const strength = Object.entries(sDays).map(([day, minutes]) => ({ day, minutes: Math.max(1, minutes) })).sort((a, b) => (a.day < b.day ? -1 : 1));
  return { weights, strength };
}

const WORKOUT_WORDS = { walking: "walk", running: "run", cycling: "ride", hiking: "hike", swimming: "swim", traditionalStrengthTraining: "strength training", functionalStrengthTraining: "strength training", strengthTraining: "strength training", highIntensityIntervalTraining: "interval training", yoga: "yoga", other: "workout" };
/** "traditionalStrengthTraining" -> "strength training", "walking" -> "walk", "tableTennis" -> "table tennis". */
export const workoutWord = (type = "") => WORKOUT_WORDS[type] || String(type || "workout").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/**
 * Today's Activity card (item 6, sheet 04) from Apple Health, for the day shown: steps, the minutes and kind of
 * that day's workouts, the last 7 days of steps for the small bars, and a neutral headline that compares the day
 * with the person's own recent days. No goal and no health claim. `buckets` are day totals
 * [{ startDate, value }], `workouts` are [{ workoutType, duration (seconds), startDate }].
 */
export function activityDay({ buckets = [], workouts = [], day = localDay(), isToday = true } = {}) {
  const byDay = {};
  for (const b of buckets) { const v = Math.round(Number(b?.value) || 0); if (v > 0 && b.startDate) { const d = localDay(new Date(b.startDate)); byDay[d] = (byDay[d] || 0) + v; } }
  const week = Array.from({ length: 7 }, (_, i) => { const d = addDays(day, i - 6); return { day: d, steps: byDay[d] || 0 }; });
  const steps = week[6].steps;
  const mine = workouts.filter((w) => w?.startDate && localDay(new Date(w.startDate)) === day && w.duration > 0).map((w) => ({ type: w.workoutType || "other", minutes: Math.max(1, Math.round(w.duration / 60)) }));
  const minutes = mine.reduce((t, w) => t + w.minutes, 0);
  const top = mine.slice().sort((a, b) => b.minutes - a.minutes)[0];
  const label = !mine.length ? "" : mine.every((w) => workoutWord(w.type) === workoutWord(top.type)) ? workoutWord(top.type) : `${mine.length} workouts`;
  const prior = week.slice(0, 6).filter((d) => d.steps > 0), avg = prior.length ? prior.reduce((t, d) => t + d.steps, 0) / prior.length : 0;
  const headline = !steps && !minutes ? (isToday ? "No steps yet today" : "No steps that day")
    : prior.length < 3 ? (isToday ? "Today so far" : "That day")
    : steps >= avg * 1.25 ? "An active day" : steps >= avg * 0.6 ? "A steady day" : isToday ? "Today so far" : "A quieter day";
  return { steps, minutes, label, week, headline, any: week.some((d) => d.steps > 0) || minutes > 0 };
}

// "Usuals": meals the person logs again and again, kept on the phone. Favorites first, then most recent.
export const bookKey = (name = "") => String(name).trim().toLowerCase().replace(/\s+/g, " ");
const isEasyFood = (k) => EASY_PROTEIN.some((f) => bookKey(f.name) === k);
/** `pin`: the person asked for it by name, so the easy protein foods count too (QA, Dec 24: "Pinned" saved nothing). */
export function remember(book = {}, m, { now = Date.now(), bump = true, max = 60, pin = false } = {}) {
  const k = bookKey(m?.name), old = book[k];
  if (!k || (isEasyFood(k) && !old && !pin)) return book;
  if (old && !bump) return book;
  const nums = { protein_g: Math.round(+m.protein_g || 0), fiber_g: Math.round(+m.fiber_g || 0), calories: Math.round(+m.calories || 0) };
  const next = { ...book, [k]: { name: String(m.name).trim().replace(/\s+/g, " ").slice(0, 80), ...nums, n: (old?.n || 0) + (bump ? 1 : 0), last: now, first: old ? old.first ?? old.last : now, fav: !!old?.fav } };
  // The numbers from before this log, so deleting this meal can bring them back (forgetMeal).
  if (old && !old.off && !sameNums(old, nums)) next[k].was = { protein_g: old.protein_g, fiber_g: old.fiber_g, calories: old.calories };
  const keys = Object.keys(next);
  if (keys.length > max) {
    const drop = keys.filter((x) => !next[x].fav).sort((a, b) => next[a].last - next[b].last).slice(0, keys.length - max);
    for (const x of drop) delete next[x];
  }
  return next;
}
const sameNums = (a, b) => ["protein_g", "fiber_g", "calories"].every((f) => Math.round(+a?.[f] || 0) === Math.round(+b?.[f] || 0));
/**
 * A deleted or undone meal leaves the usuals too (Android phone, Dec 21: it stayed under "Your usuals" for good).
 * A pinned one stays, and so does one logged before this meal; if this meal had changed its numbers, the old ones return.
 */
export function forgetMeal(book = {}, m, day) {
  const k = bookKey(m?.name), e = book[k];
  if (!e) return book;
  const { was, ...kept } = e, back = was && sameNums(e, m) ? { ...kept, ...was } : e;
  if (e.fav || (e.n || 0) > 1 || (day && localDay(new Date(e.first ?? e.last)) < day)) return { ...book, [k]: { ...back, n: Math.max(0, (e.n || 0) - 1) } };
  const next = { ...book }; delete next[k]; return next;
}
/** "Remove from usuals": hidden until it is logged or pinned again, even while the meal itself is still in the diary. */
export function hideUsual(book = {}, name) {
  const k = bookKey(name);
  return book[k] ? { ...book, [k]: { ...book[k], fav: false, off: true } } : book;
}
export function starMeal(book = {}, name, fav) {
  const k = bookKey(name);
  if (book[k] && !fav && isEasyFood(k)) { const next = { ...book }; delete next[k]; return next; } // back to its place under Quick add
  return book[k] ? { ...book, [k]: { ...book[k], fav, off: fav ? false : book[k].off } } : book;
}
export function usuals(book = {}, limit = 8) {
  return Object.values(book).filter((x) => !x.off)
    .sort((a, b) => (b.fav - a.fav) || (a.fav && b.fav ? b.n - a.n : 0) || b.last - a.last)
    .slice(0, limit);
}
/**
 * A meal got another name (row 33). The old name gives this log back, as if it had not been logged. A saved food that
 * already has the new name keeps its own numbers and its pin: it only counts one more log. `moved`: the numbers are
 * new too, so the old food's pin stays with the old food.
 */
export function renameInBook(book = {}, m, body, day, { moved = false, now = Date.now() } = {}) {
  const from = bookKey(m?.name), to = bookKey(body?.name), pin = isStarred(book, m?.name);
  if (from === to) return starMeal(remember(book, body, { now, pin }), body.name, pin);
  const base = forgetMeal(book, m, day), there = base[to];
  if (there) return { ...base, [to]: { ...there, n: (there.n || 0) + 1, last: now } };
  const fav = pin && !moved;
  return starMeal(remember(base, body, { now, pin: fav }), body.name, fav);
}
// Foods one letter apart, or close to it, that are not each other. A typing slip is only a slip when at most one of
// the two words is a food by itself ("brocoli"), never when both are ("butter" to "batter").
const REAL_FOODS = new Set(("almond apple apricot bacon bagel banana barley basil batter beans beef beets berry biscuit bread broccoli broth brownie burger burrito butter cabbage candy carrot cashew celery cereal cheese cherry chicken chili chips chocolate clams cocoa coconut coffee cookie couscous crab cracker cream crepe cucumber curry custard dates donut dough dumpling eggplant falafel fennel fries fruit garlic ginger granola grape gravy guava halibut hazelnut honey hummus juice kefir lamb latte lemon lemonade lentil lettuce liver lobster macaroni mango maple melon milk mints mousse muffin mushroom mussel mustard noodle oatmeal olive omelet onion orange oyster pancake papaya pasta paste pastry peach peanut pecan pepper perch pickle pizza plantain popcorn pork porridge potato prawn pretzel prune pudding pumpkin quiche quinoa radish raisin ravioli relish ricotta salad salami salmon salsa sandwich sauce sausage scallop scone shake shrimp smoothie soda sorbet soup spinach squash steak stew sugar sushi syrup tacos tartar tempeh toast tofu tomato tortilla trout turkey turnip vanilla veal venison waffle walnut water whey white brown wheat yogurt").split(" "));
const SMALL_WORDS = new Set("a an the of and or with in on my some".split(" "));
const nameWords = (t) => String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]s\b/g, "").match(/[\p{L}\p{N}]+/gu) || [];
const singles = (w) => [w, ...(w.length > 3 ? [w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ies$/, "y")] : [])];
const sameWord = (a, b) => a === b || singles(a).some((x) => singles(b).includes(x));
/** One slip of the finger apart: a letter missing, extra, wrong, or two swapped. */
function oneSlip(a, b) {
  if (Math.min(a.length, b.length) < 5 || a[0] !== b[0] || /\d/.test(a + b)) return false;
  if ([a, b].every((w) => singles(w).some((x) => REAL_FOODS.has(x)))) return false;
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
/**
 * Row 33: is the new name still the same food, so Edit meal can save it without a question? Yes for capitals, spaces,
 * plurals, word order, a typing slip, or one more detail after "with" on a dish ("Turkey wrap" to "Turkey wrap with
 * cheese"). Anything else is a maybe, and a maybe is asked. Decided on the phone, never by the AI.
 */
export function sameDish(was, now) {
  if (bookKey(was) === bookKey(now)) return true;
  const words = (t) => nameWords(t).filter((w) => !SMALL_WORDS.has(w));
  const a = words(was), all = nameWords(now), b = words(now);
  if (!a.length || !b.length) return false;
  const matches = (list) => {
    const left = [...list];
    for (const w of a) { let i = left.findIndex((x) => sameWord(w, x)); if (i < 0) i = left.findIndex((x) => oneSlip(w, x)); if (i < 0) return false; left.splice(i, 1); }
    return !left.length;
  };
  if (a.length === b.length) return matches(b);
  const at = all.lastIndexOf("with"), extra = at > 0 ? words(all.slice(at + 1).join(" ")) : [];
  return a.length > 1 && extra.length === 1 && matches(words(all.slice(0, at).join(" ")));
}
/** Changes to a saved meal still waiting on the phone are shown on the day, over what the server last said. */
export function withEdits(meals, outbox, day) {
  const mine = (outbox || []).filter((i) => i.method === "PUT" && i.day === day);
  return mine.length ? meals.map((m) => { const e = mine.find((i) => i.path === `/meals/${m.id}`); if (!e) return m; const { at, ...b } = e.body; return { ...m, ...b, ...(at ? { created_at: at } : {}) }; }) : meals;
}
/** "1 cup", "2 servings", "240 g". */
export function amountText(unit, amount) {
  const u = AMOUNT_UNITS[unit], n = Math.round(+amount * 100) / 100;
  if (!u || !(n > 0)) return "";
  return `${n} ${unit === "serving" || unit === "cup" ? (n > 1 ? `${unit}s` : unit) : u.label}`;
}
export const isStarred = (book = {}, name) => !!book[bookKey(name)]?.fav;

// Open Food Facts names arrive raw: ALL-CAPS brands, the brand repeated inside the product name, odd spacing.
// "FAIRLIFE" + "fairlife Core Power" → "Fairlife Core Power". Short all-caps words (BBQ, XL) stay as they are.
const tidyCase = (t) => t.replace(/\b([A-Z][A-Z'’&]{3,})\b/g, (w) => w[0] + w.slice(1).toLowerCase());
export function offName(p) {
  // USDA writes "Ultra- Filtered", "Lactose- Free": a hyphen stuck to the word before it loses the space after it ("Milk - 52 Ounce" stays).
  const clean = (t) => tidyCase(String(t || "").replace(/[_]+/g, " ").replace(/\s+/g, " ").replace(/(\w)- (?=\w)/g, "$1-").trim());
  const brand = clean(String(p.brands || "").split(",")[0]);
  let prod = clean(p.product_name || p.generic_name);
  if (brand && prod.toLowerCase().startsWith(brand.toLowerCase())) prod = prod.slice(brand.length).trim();
  const b2 = brand && prod && prod.toLowerCase().includes(brand.toLowerCase()) ? "" : brand;
  const out = [b2, prod].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return (out ? out[0].toUpperCase() + out.slice(1) : "").slice(0, 80) || "Scanned food";
}
/** A label's serving size without brackets inside brackets (QA + Design, Dec 17): "1 bottle (414 ml)" reads
 *  "1 bottle, 414 ml" and "1 envelope (20g)" reads "1 envelope, 20 g". */
export function servingText(t) {
  return String(t || "").replace(/\s*\(([^()]*)\)/g, ", $1").replace(/(\d)\s*(g|mg|ml|oz|kg|l)\b/gi, "$1 $2").replace(/\s+/g, " ").replace(/^,\s*|,\s*$/g, "").trim();
}
// Open Food Facts product → numbers for one serving (or 100 g when the label has no serving size).
export function offFood(p, servings = 1) {
  if (!p) return null;
  const n = p.nutriments || {};
  const num = (v) => (v === undefined || v === null || v === "" || isNaN(+v) ? null : +v);
  const name = offName(p);
  const sq = num(p.serving_quantity);
  const keys = { protein_g: "proteins", fiber_g: "fiber", calories: "energy-kcal" };
  const hasServing = Object.values(keys).some((k) => num(n[`${k}_serving`]) !== null);
  const has100 = Object.values(keys).some((k) => num(n[`${k}_100g`]) !== null);
  if (!hasServing && !has100) return { name, per: null };
  // Per serving when the label gives one, else per 100 g. Each nutrient picks its own source.
  const bySrv = hasServing || (sq && has100);
  // A package whose own serving text is "1 serving, 240 g" must not read "1 serving · 1 serving, 240 g".
  const own = p.serving_size ? servingText(p.serving_size).replace(/^(1|one)\s+serving\b[\s,·:(]*/i, "").replace(/\)$/, "") : "";
  const per = bySrv ? (own ? `1 serving · ${own}` : sq && !p.serving_size ? `1 serving · ${sq} g` : "1 serving") : "100 g";
  const s = Math.max(0.01, Math.min(50, +servings || 1));
  const out = { name, per, missing: [] };
  for (const [field, k] of Object.entries(keys)) {
    const srv = num(n[`${k}_serving`]), h = num(n[`${k}_100g`]);
    let v = null;
    if (bySrv) v = srv !== null ? srv : h !== null && sq ? (h * sq) / 100 : null;
    else v = h;
    if (v === null) { out.missing.push(field); v = 0; }
    out[field] = field === "calories" ? Math.round(v * s) : Math.round(v * s * 10) / 10;
  }
  return out;
}

// Next update item 27 (his note: "it just lets me put servings", like MyFitnessPal): weigh it or measure it.
// Grams and ounces for foods, millilitres, fluid ounces and cups for drinks (Open Food Facts gives drinks per 100 ml).
export const AMOUNT_UNITS = { serving: { label: "Servings", short: "serving" }, g: { label: "g", to: 1 }, oz: { label: "oz", to: 28.3495 },
  ml: { label: "ml", to: 1 }, floz: { label: "fl oz", to: 29.5735 }, cup: { label: "cup", to: 240 } };
/** Which units a product can be logged in, and how much one serving is in grams or millilitres (null if unknown). */
// Real-iPhone pass Dec 17: USDA lists Fairlife milk as "1 serving, 240 g", so a drink was offered g and oz only.
// A product named as a drink, and not as something made with one (milk chocolate, cocoa mix, tea bags), is measured by volume.
const DRINK = /\b(milk|shake|juice|water|drink|beverage|smoothie|soda|cola|tea|coffee|latte|lemonade|kombucha|broth|kefir|creamer)\b/i;
const NOT_DRINK = /\b(milk chocolate|powder(ed)?|mix|bars?|chips?|cookies?|candy|cereal|granola|yogurt|cheese|butter|ice cream|bags?|ground|beans?|pods?|k-?cups?|concentrate|bread|cakes?|pudding|crackers?|biscuits?|wafers?|caramels?|truffles?|dried|evaporated|condensed)\b/i;
export const isDrinkName = (name) => DRINK.test(String(name || "")) && !NOT_DRINK.test(String(name || ""));
export function offUnits(p) {
  if (!p) return { units: ["serving"], unitSize: null, liquid: false };
  const f = offFood(p);
  if (!f?.per) return { units: ["serving"], unitSize: null, liquid: false };
  const txt = `${p.serving_size || ""} ${p.quantity || ""}`;
  const byVolume = /\d\s*(ml|cl|l|fl\.?\s*oz)\b/i.test(txt);
  // approx: the label gives grams, so 1 ml counts as 1 g (milk is about 1.03 g per ml).
  const approx = !byVolume && isDrinkName(`${p.product_name || ""} ${p.generic_name || ""}`);
  const liquid = byVolume || approx;
  const sq = +p.serving_quantity > 0 ? +p.serving_quantity : null;
  const per100 = f.per === "100 g";
  if (!per100 && !sq) return { units: ["serving"], unitSize: null, liquid, approx: false };
  return { units: liquid ? ["serving", "ml", "floz", "cup"] : ["serving", "g", "oz"], unitSize: per100 ? null : sq, liquid, approx };
}
/** Servings on offFood's basis for an amount in a unit; null when it can't be worked out. */
export function offServings(p, amount, unit = "serving") {
  const a = +amount;
  if (!(a > 0)) return null;
  if (unit === "serving") return a;
  const u = AMOUNT_UNITS[unit], f = offFood(p), info = offUnits(p);
  if (!u?.to || !f?.per || !info.units.includes(unit)) return null;
  const qty = a * u.to; // grams or millilitres
  return f.per === "100 g" ? qty / 100 : qty / info.unitSize;
}

// A nutrition label read from a photo (server kind "label", numbers copied as printed, null when unreadable),
// shaped like an Open Food Facts product so the same amount sheet logs it by servings, grams or ml.
export function labelProduct(r) {
  const nut = {};
  const map = { protein_g: "proteins", fiber_g: "fiber", calories: "energy-kcal", fat_g: "fat", carbs_g: "carbohydrates", sugars_g: "sugars" };
  for (const [k, o] of Object.entries(map)) if (r?.[k] != null && Number.isFinite(+r[k])) nut[`${o}_serving`] = +r[k];
  if (r?.sodium_mg != null && Number.isFinite(+r.sodium_mg)) nut.sodium_serving = +r.sodium_mg / 1000;
  const sq = +r?.serving_grams > 0 ? +r.serving_grams : undefined;
  return { product_name: String(r?.name || "").slice(0, 80), serving_size: String(r?.serving_size || "").slice(0, 60), serving_quantity: sq, nutriments: nut, source: "label" };
}

// The rest of the label (fat, carbs, sugar, sodium), on the same serving basis offFood picked.
export function offLabel(p, servings = 1) {
  if (!p) return null;
  const n = p.nutriments || {};
  const num = (v) => (v === undefined || v === null || v === "" || isNaN(+v) ? null : +v);
  const sq = num(p.serving_quantity);
  const main = ["proteins", "fiber", "energy-kcal"];
  const hasServing = main.some((k) => num(n[`${k}_serving`]) !== null);
  const bySrv = hasServing || (sq && main.some((k) => num(n[`${k}_100g`]) !== null));
  const s = Math.max(0.01, Math.min(50, +servings || 1));
  const keys = { fat_g: "fat", carbs_g: "carbohydrates", sugars_g: "sugars", sodium_mg: "sodium" };
  const out = { missing: [] };
  for (const [field, k] of Object.entries(keys)) {
    const srv = num(n[`${k}_serving`]), h = num(n[`${k}_100g`]);
    let v = bySrv ? (srv !== null ? srv : h !== null && sq ? (h * sq) / 100 : null) : h;
    if (v === null) { out.missing.push(field); out[field] = null; continue; }
    if (field === "sodium_mg") v *= 1000; // Open Food Facts stores sodium in grams
    out[field] = field === "sodium_mg" ? Math.round(v * s) : Math.round(v * s * 10) / 10;
  }
  return out;
}

// What the label alone can honestly say for a GLP-1 stomach: no AI, rules only.
// Rich (15 g fat or 25 g sugar a portion) gets the "may sit heavy" note; protein per 100 calories gets one tip.
export function labelNotes(food, label) {
  const out = { heavy: null, tip: null };
  if (!food) return out;
  const fat = label?.fat_g, sugar = label?.sugars_g;
  if (fat != null && fat >= 15) out.heavy = `Rich: ${Math.round(fat)} g fat in this portion. Smaller portions usually sit better on a GLP-1.`;
  else if (sugar != null && sugar >= 25) out.heavy = `Sweet: ${Math.round(sugar)} g sugar in this portion. Smaller portions usually sit better on a GLP-1.`;
  const miss = food.missing || [];
  if (!miss.includes("protein_g") && !miss.includes("calories") && food.calories >= 50) {
    const d = Math.round((food.protein_g / food.calories) * 1000) / 10;
    if (d >= 10) out.tip = `Protein-dense: ${d} g protein per 100 calories.`;
    else if (d < 5) out.tip = `Light on protein for its calories (${d} g per 100). Pair it with a protein, like Greek yogurt or eggs.`;
  }
  return out;
}

// Progress photos: a small index kept on the phone (the pictures never leave it).
export function addPhoto(list, p) {
  const out = (list || []).filter((x) => x.id !== p.id).concat([{ id: p.id, day: p.day, lb: p.lb ?? null }]);
  return out.sort((a, b) => (a.day === b.day ? (a.id < b.id ? -1 : 1) : a.day < b.day ? -1 : 1)).slice(-200);
}
export function dropPhoto(list, id) { return (list || []).filter((x) => x.id !== id); }
// First and latest photo, and what changed between them.
export function photoPair(list) {
  if (!list || list.length < 2) return null;
  const a = list[0], b = list[list.length - 1];
  const days = Math.round((new Date(b.day) - new Date(a.day)) / 864e5);
  const lost = a.lb != null && b.lb != null ? Math.round((a.lb - b.lb) * 10) / 10 : null;
  return { a, b, days, lost };
}

// Whole-percent saving of a yearly price against twelve monthly payments (0 when it isn't cheaper).
export function yearlySaving(monthly, yearly) {
  const m = Number(monthly), y = Number(yearly);
  if (!(m > 0) || !(y > 0)) return 0;
  const pct = Math.floor((1 - y / (m * 12)) * 100);
  return pct > 0 ? pct : 0;
}

// A small text-only PDF (US Letter, Helvetica) so the doctor summary can be saved or printed
// without a PDF library. Lines wrap at the page width and run onto more pages as needed.
const PDF_MAP = { "–": "-", "—": "-", "‘": "'", "’": "'", "“": '"', "”": '"', "•": "-", "…": "...", "→": "->", "≈": "~", "°": " deg", "·": "-", "\u2713": "v" };
export function pdfText(s) {
  return String(s).replace(/[^\x20-\x7e\n]/g, (c) => PDF_MAP[c] ?? (/[ -ÿ]/.test(c) ? c : ""));
}
export function textPdf(title, body, opts = {}) {
  const W = 612, H = 792, M = 56, size = 11, lead = 15, maxChars = opts.width || 92;
  const wrap = (line) => {
    const out = []; let cur = "";
    for (const w of line.split(/ +/)) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= maxChars) cur += " " + w;
      else { out.push(cur); cur = w; }
      while (cur.length > maxChars) { out.push(cur.slice(0, maxChars)); cur = cur.slice(maxChars); }
    }
    out.push(cur); return out;
  };
  const lines = pdfText(body).split("\n").flatMap(wrap);
  const perPage = Math.floor((H - 2 * M - 34) / lead);
  const pages = []; for (let i = 0; i < Math.max(lines.length, 1); i += perPage) pages.push(lines.slice(i, i + perPage));
  const esc = (t) => t.replace(/[\\()]/g, (c) => "\\" + c);
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", null, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
  const kids = [];
  pages.forEach((pl, i) => {
    let s = `BT /F2 16 Tf ${M} ${H - M} Td (${esc(pdfText(title))}) Tj ET\n`;
    s += `BT /F1 ${size} Tf ${lead} TL ${M} ${H - M - 34} Td\n` + pl.map((l) => `(${esc(l)}) Tj T*`).join("\n") + "\nET\n";
    s += `BT /F1 9 Tf ${M} ${M - 20} Td (${esc(pdfText(opts.footer || ""))}${opts.footer ? " - " : ""}Page ${i + 1} of ${pages.length}) Tj ET\n`;
    objs.push(`<< /Length ${s.length} >>\nstream\n${s}endstream`);
    const content = objs.length;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`);
    kids.push(`${objs.length} 0 R`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;
  let out = "%PDF-1.4\n"; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

// ---------- Goodserving 5: the one focus on Today, the shot-week check-in, gentle mode ----------
/** Easy protein, gentle picks first (cool, soft, small) for queasy or rough days. */
const GENTLE = ["Protein shake", "Greek yogurt cup", "Cottage cheese, ½ cup", "Bone broth, 1 cup", "2 boiled eggs"];
export const gentleFirst = (list) => [...list].sort((a, b) => (GENTLE.includes(b.name) ? 1 : 0) - (GENTLE.includes(a.name) ? 1 : 0) || GENTLE.indexOf(a.name) - GENTLE.indexOf(b.name));

/** Days without a logged weekly shot after which the words change (Platform, from the US labels). */
export const LONG_GAP = 14;
/** The gap that counts for focusFor: weekly shots only, 0 for any other schedule. */
export const weeklyGap = (since, schedule) => { const s = normSchedule(schedule); return since > 0 && (s.every === 7 || s.weekdays?.length === 1) ? since : 0; };

/**
 * Today's one focus: the first rule that matches (spec 07, section C). Returns
 * `{ key, text, act }` where act is "shot" | "past" | "easy" | "meal" | "strength" | null.
 * `skip` lists focus keys the setup checklist already covers.
 */
export function focusFor({ isToday = true, shotDue = false, shotLogged = false, gapDays = 0, gentle = false, pillWaitMin = 0, roughDay = false, roughDays = [], dayOfWeek = 0,
  protein = 0, goal = 0, perMeal = 30, mealsCount = 0, strengthWeek = 0, weekday = 1, hour = 12, skip = [] } = {}) {
  if (!isToday) return null;
  const list = [
    // Row 16: a long gap is a question for the prescriber, so it is never called shot day. Nothing here says to take, skip or restart a dose.
    [!shotLogged && gapDays >= LONG_GAP, "gap", `No shot logged for ${gapDays} days. If you've missed any, ask your prescriber or pharmacist before the next one.`, "past"],
    [shotDue && !shotLogged, "shot", "It's shot day. Log it when it's done.", "shot"],
    // An active pill wait beats any food prompt, so the two cards never disagree (Codex #1).
    [pillWaitMin > 0, "pill", `${pillWaitMin} min until you can eat. Start with protein after.`, null],
    [gentle, "gentle", "Go gentle: small, cool, high-protein bites and steady sips. Can't keep fluids down? Call your doctor.", "easy"],
    [roughDay, "rough", (() => { const l = roughDays.length ? roughDays : [dayOfWeek].filter(Boolean);
      return `${l.length > 1 ? `Days ${l.slice(0, -1).join(", ")} and ${l[l.length - 1]} after your shot tend` : `Day ${l[0]} after your shot tends`} to be harder. Keep easy protein close.`; })(), null],
    [goal > 0 && protein < goal * 0.25 && hour >= 14 && mealsCount > 0, "low", `You're at ${Math.round(protein)} of ${goal} g. A shake or yogurt gets you 20 to 30 g fast.`, "meal"],
    [!mealsCount, "first", `Start with protein at your first meal, about ${perMeal} g.`, "meal"],
    [strengthWeek === 0 && (weekday >= 4 || weekday === 0), "strength", "One short strength session this week protects muscle.", "strength"],
    [goal > 0 && protein < goal, "left", `${Math.ceil(goal - protein)} g to go. Aim for about ${perMeal} g at your next meal.`, null],
    [true, "done", "Protein goal reached. Water and an early night are your focus now.", null],
  ];
  const hit = list.find(([on, key]) => on && !skip.includes(key));
  return { key: hit[1], text: hit[2], act: hit[3] };
}

/** When the shot-week check-in asks: injectables on days 2 to 4 of the shot week (shot day +1 to +3). */
export const checkinDue = ({ pill = false, dayOfWeek = 0, pillDays = 0, gentleBefore = false }) =>
  pill ? pillDays <= 14 || gentleBefore : dayOfWeek >= 2 && dayOfWeek <= 4;

/**
 * What the Home Screen widget shows (spec 08), written by the app each time Today changes.
 * The widget reads it from the shared keychain and works the day labels out itself, so it
 * stays right after midnight without the app. No medicine name, ever: the widget is on view.
 */
export function widgetSnapshot({ day, protein = 0, goal = 0, pill = false, stopped = false, lastDoseDay = null, nextDoseDay = null, doseLoggedToday = false, gentle = false, now = Date.now() }) {
  // The app only says a shot is due on the day it is known to be due: no shot logged yet, or a due day that has
  // passed, means no dose line. nextDueDay() answers "today" with no shot, and the widget said "Shot today" every day.
  const shot = !stopped && !pill && !!lastDoseDay && !(nextDoseDay && nextDoseDay < day);
  return {
    v: 1,
    day,
    proteinG: Math.max(0, Math.round(protein)),
    proteinGoalG: Math.max(0, Math.round(goal)),
    doseKind: stopped ? "none" : pill ? "pill" : shot ? "shot" : "none",
    lastDoseDay: stopped ? null : lastDoseDay || null,
    nextDoseDay: shot ? nextDoseDay || null : null,
    doseLoggedToday: !stopped && !!doseLoggedToday,
    gentle: !!gentle,
    updatedAt: now,
  };
}

/** Sunrise and sunset for a day, in minutes after local midnight, from the phone's time zone only (no location).
 *  The zone's main city stands in for the user (TZ_COORDS); an unknown zone uses its UTC offset for longitude.
 *  NOAA's simplified solar equations: within a few minutes of the real times for the city.
 *  Returns { rise, set } or { rise: null, set: null } on a day with no sunrise or no sunset (polar). */
export function sunTimes(date = new Date(), tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ""; } })()) {
  const offMin = -date.getTimezoneOffset();
  const [lat, lon] = TZ_COORDS[tz] || [35, offMin / 4];
  const rad = Math.PI / 180;
  const start = new Date(date.getFullYear(), 0, 1);
  const doy = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 864e5) + 1;
  const g = (2 * Math.PI / 365) * (doy - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = (Math.cos(90.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
  if (cosH > 1 || cosH < -1) return { rise: null, set: null, lat, lon };
  const ha = Math.acos(cosH) / rad;
  const noon = 720 - 4 * lon - eqt + offMin;
  const wrap = (m) => Math.round(((m % 1440) + 1440) % 1440);
  return { rise: wrap(noon - 4 * ha), set: wrap(noon + 4 * ha), lat, lon };
}
/** The sky's phase from the real sun: dawn from 45 min before sunrise to 3 h after, evening from 2 h before sunset to
 *  45 min after, night outside, day between. Without times (polar) it falls back to the clock (5, 11, 17, 21). */
export function skyPhase(min, { rise, set } = {}) {
  if (rise == null || set == null || set <= rise) {
    const hr = min / 60;
    return hr >= 5 && hr < 11 ? "dawn" : hr >= 11 && hr < 17 ? "day" : hr >= 17 && hr < 21 ? "evening" : "night";
  }
  if (min < rise - 45 || min >= set + 45) return "night";
  if (min < Math.min(rise + 180, (rise + set) / 2)) return "dawn";
  if (min >= Math.max(set - 120, (rise + set) / 2)) return "evening";
  return "day";
}

/** The Today welcome band (spec 12, line per spec 14): time of day, sun spot, greeting and one line. Pure, so it can be tested.
 *  Never shows weight. `lastOpen` is ms since epoch of the previous open (0 = never). */
export function skyBand({ now = new Date(), isToday = true, name = "", lastOpen = 0, gentle = false, pill = false, medication = "", weekDay = 0, pillDay = 0, protein = 0, goal = 0, anyLogged = false, sun = null } = {}) {
  const hr = now.getHours(), min = hr * 60 + now.getMinutes();
  // The greeting follows the clock; the sky follows the real sun when `sun` ({ rise, set } from sunTimes) is given.
  const clockTod = hr >= 5 && hr < 11 ? "dawn" : hr >= 11 && hr < 17 ? "day" : hr >= 17 && hr < 21 ? "evening" : "night";
  const real = sun && sun.rise != null && sun.set != null && sun.set > sun.rise;
  const tod = sun ? skyPhase(min, sun) : clockTod;
  let sunX = 80, sunY = 28;
  if (tod !== "night") {
    // Across the sky from 45 min before sunrise to 45 min after sunset (5 AM to 9 PM by the clock without times).
    const from = real ? sun.rise - 45 : 300, to = real ? sun.set + 45 : 1260;
    const t = Math.min(1, Math.max(0, (min - from) / (to - from)));
    sunX = Math.round(12 + 76 * t);
    sunY = Math.round(64 - 58 * Math.sin(Math.PI * t));
  }
  // Spec 17 §5: once the goal is met the line is a small drawn check and "Protein goal reached." (nothing after it).
  const GOAL = `<span class="goal-line"><svg class="goal-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>Protein goal reached.</span>`;
  // A past day keeps the sky and sea of right now (Dec 24), with that day's result and no greeting.
  if (!isToday) return { tod, sunX, sunY, greet: "", line: goal > 0 && protein >= goal ? GOAL : !pill && weekDay > 0 ? `Day ${weekDay} of your shot week` : "" };
  const first = String(name || "").trim().split(/\s+/)[0].slice(0, 40); // the sky wraps a long name; it is never cut mid-word
  const back = lastOpen > 0 && now.getTime() - lastOpen >= 20 * 3600e3;
  const hello = back ? "Welcome back" : clockTod === "dawn" ? "Good morning" : clockTod === "day" ? "Good afternoon" : "Good evening";
  const greet = first ? `${hello}, ${first}` : hello;
  // Spec 14: the line always leads with protein left (the reason people open the app), then one bit of context.
  const left = Math.max(0, Math.ceil((goal || 0) - (protein || 0)));
  if (goal > 0 && left <= 0) return { tod, sunX, sunY, greet, line: GOAL };
  const head = goal > 0 ? `<b>${left} g</b> protein to go` : "";
  const ctx = !pill && weekDay > 0 ? `Day ${weekDay} of your shot week` : pill && pillDay > 0 ? `Day ${pillDay} on ${esc(medication)}` : !anyLogged ? "Your first week" : "";
  // Gentle day is already the pill above, so the line doesn't repeat it (spec 16 §1).
  const line = gentle ? head : head && ctx ? `${head}<span class="ctx">${ctx}</span>` : head || ctx; // context on its own line (Design daec8fe)
  return { tod, sunX, sunY, greet, line };
}

// ---- Goodserving 6.6: honest logging (spec 16 §4) ----
export const PORTIONS = [[0.5, "½"], [1, "1"], [1.5, "1½"], [2, "2"]];
/** One food at a portion multiple: numbers scaled and rounded, name prefixed when it isn't one portion. */
export function portionOf(f, mult = 1) {
  const m = PORTIONS.some(([v]) => v === mult) ? mult : 1;
  const label = PORTIONS.find(([v]) => v === m)[1];
  const r = (x) => Math.round((Number(x) || 0) * m);
  return { name: m === 1 ? f.name : `${label} × ${f.name}`.slice(0, 80), protein_g: Math.min(300, r(f.protein_g)), fiber_g: Math.min(100, r(f.fiber_g)), calories: Math.min(5000, r(f.calories)) };
}
/** A photo meal resized by its protein: fiber and calories move by the same ratio from the first estimate. */
export function rescaleMeal(base, protein) {
  const p0 = Number(base?.protein_g) || 0, k = p0 > 0 ? protein / p0 : 1;
  return { protein_g: Math.min(300, Math.round(protein)), fiber_g: Math.min(100, Math.round((Number(base?.fiber_g) || 0) * k)), calories: Math.min(5000, Math.round((Number(base?.calories) || 0) * k)) };
}
/** Days that still need a daily-pill reminder: the next `n` days from today, minus today if it's logged or already past the hour. */
export function pillReminderDays(today, loggedToday, hourNow, at = 8, n = 7) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i === 0 && (loggedToday || hourNow >= at)) continue;
    const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i); out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
/** One meal above this much protein asks once before saving (no blocking, no lecture). */
export const BIG_MEAL_PROTEIN = 80;
export const bigMeal = (protein) => Number(protein) > BIG_MEAL_PROTEIN;
/** Where a meal came from, shown in small grey under it. AI sources say so. */
export function sourceLabel(src) {
  return ({ photo: "Photo · AI", library: "Library · AI", text: "Described · AI", coach: "Coach · AI", barcode: "Barcode", search: "Food search", label: "Label", entered: "Entered", quick: "Quick add", usual: "Usual" })[src] || "";
}
/** First open of the Coach tab vs a conversation: what the header shows. Pure for tests. */
export const chatCompact = (msgs) => Array.isArray(msgs) && msgs.some((m) => m.kind !== "off"); // the "AI is off" note alone keeps the start screen
/** The last turns the server gets as context: user and coach text only, newest last, no notes or states. */
export function chatHistory(msgs, n = 12) {
  // A coach answer that logged a meal carries it so the AI sees its own logs as logs. After Undo it
  // goes along marked undone, so the coach says it was removed, not that it was never saved (iPhone pass, Dec 22).
  // "local": a safety message answered on the phone while AI was off. It stays on the phone, also after a later yes.
  return (msgs || []).filter((m) => (m.role === "user" || m.role === "coach") && m.text && !m.local).slice(-n).map((m) => ({ role: m.role, text: String(m.text).slice(0, 1200),
    ...(m.role === "coach" && m.meal ? { meal: { name: String(m.meal.name || "Meal").slice(0, 120), protein_g: Math.max(0, Number(m.meal.protein_g) || 0), fiber_g: Math.max(0, Number(m.meal.fiber_g) || 0), calories: Math.max(0, Number(m.meal.calories) || 0), ...(m.meal.undone ? { undone: true } : {}) } } : {}) }));
}

/** A food name as it reads after "Likes" or "Skips" on the You tags: "Salmon" -> "salmon", "Spicy food" ->
 * "spicy food", but a first word in all capitals ("BBQ ribs") or a capitalised proper word ("Greek yogurt") stays as written. Only the first letter changes. */
const PROPER_FOOD = /^(greek|thai|italian|mexican|indian|chinese|japanese|korean|french|cajun|caesar|swiss|parmesan|cuban|turkish|lebanese|vietnamese|spanish|irish|english|dijon|buffalo|cobb|waldorf|reuben|philly|tex-mex|nashville|hawaiian|moroccan|persian|polish|german|brazilian|peruvian|caribbean|jamaican|mediterranean|asian|bolognese|alfredo|marsala|florentine|romano|gouda|brie|cheddar|monterey|colby|havarti|feta)$/i;
export function tagFood(x) {
  const s = String(x ?? "").trim();
  const first = s.split(/\s+/)[0] || "";
  if (first.length > 1 && first === first.toUpperCase()) return s;
  // A word typed with a capital that names a place, a person or a cheese keeps it: "Greek yogurt", "Caesar salad".
  if (/^[A-Z]/.test(first) && PROPER_FOOD.test(first)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// ---- Goodserving 6.7: motion craft (spec 17) ----
/** The confirmation toast after a quick log: food name, middle dot, amount. No portion prefix, no full stop. */
export function loggedLine(name, protein) {
  const n = String(name || "").replace(/^[½¼¾\d.]+\s*×\s*/, "").trim() || "Meal";
  return `${n} · +${Math.round(Number(protein) || 0)} g`;
}
/** True when this log takes protein from below the goal to the goal or past it (success haptic, no log haptic). */
export const reachesGoal = (before, add, goal) => Number(goal) > 0 && Number(before) < Number(goal) && Number(before) + Number(add) >= Number(goal);
/** Where a count animation starts: the number on screen if one is running, else where it was. Never restarts at 0. */
export const countFrom = (shown, last, to) => (Number.isFinite(shown) ? shown : Number.isFinite(last) ? last : to);

/** Shot-week plan (Pro, 6.9): small, simple meal ideas for the 3 days after a logged shot (shot week days 2-4).
 * Food ideas only, never dose advice. Foods the person skips are left out, foods they like come first. */
// Portions and protein from USDA FoodData Central standard values, rounded down (spec 18: real portions, verified values).
export const SHOT_WEEK_FOODS = [
  { name: "Greek yogurt with honey, ¾ cup", protein_g: 16, tags: ["yogurt", "greek yogurt", "honey", "dairy"] },
  { name: "Scrambled eggs on toast, 2 eggs", protein_g: 15, tags: ["egg", "eggs", "toast", "bread"] },
  { name: "Cottage cheese and peaches, ½ cup", protein_g: 13, tags: ["cottage cheese", "dairy", "peach"] },
  { name: "Protein shake, 1 bottle", protein_g: 30, tags: ["shake", "protein shake"] },
  { name: "Chicken and rice soup, 1½ cups", protein_g: 18, tags: ["chicken", "rice", "soup"] },
  { name: "Baked salmon, 3 oz, with mashed potato", protein_g: 23, tags: ["salmon", "fish", "potato"] },
  { name: "Firm tofu and rice, 4 oz tofu", protein_g: 19, tags: ["tofu", "soy", "rice"] },
  { name: "Turkey and cheese roll-ups, 2 oz", protein_g: 17, tags: ["turkey", "cheese", "dairy"] },
  { name: "Yogurt and banana smoothie, ¾ cup yogurt", protein_g: 17, tags: ["yogurt", "banana", "smoothie", "dairy"] },
  { name: "Lentil soup, 1 cup", protein_g: 9, tags: ["lentil", "lentils", "soup"] },
];
export function shotWeekPlan({ dayOfWeek = 0, likes = [], avoid = [] } = {}) {
  if (dayOfWeek < 2 || dayOfWeek > 4) return null;
  const low = (xs) => (xs || []).map((x) => String(x).toLowerCase().trim()).filter(Boolean);
  const skip = low(avoid), like = low(likes);
  const hits = (f, list) => list.some((w) => f.name.toLowerCase().includes(w) || f.tags.some((t) => t.includes(w) || w.includes(t)));
  const ok = SHOT_WEEK_FOODS.filter((f) => !hits(f, skip));
  if (ok.length < 3) return null;
  const off = (dayOfWeek - 2) * 3; // a different set each day
  const rotated = ok.map((f, i) => ok[(i + off) % ok.length]);
  const ideas = [...rotated.filter((f) => hits(f, like)), ...rotated.filter((f) => !hits(f, like))].slice(0, 3);
  return { day: dayOfWeek, label: `Day ${dayOfWeek} of your shot week`, ideas, protein_g: ideas.reduce((s, f) => s + f.protein_g, 0) };
}

// Item 30 (kg and ml in Settings): the server keeps pounds and fluid ounces; the screens show the person's units.
export const KG_PER_LB = 0.45359237, ML_PER_OZ = 29.5735;
/** Default units from the phone's region: pounds and ounces in the US, Liberia and Myanmar, else kg and ml. */
export function measureFor(locale) {
  const r = (String(locale || "").split(/[-_]/)[1] || "").toUpperCase();
  const imperial = !r || ["US", "LR", "MM"].includes(r);
  return { w: imperial ? "lb" : "kg", v: imperial ? "oz" : "ml" };
}
/** Pounds -> the shown number (0.1). Differences convert the same way. */
export const toW = (lb, u) => (lb == null || lb === "" || !isFinite(Number(lb)) ? lb : Math.round(Number(lb) * (u === "kg" ? KG_PER_LB : 1) * 10) / 10);
/** A typed weight in the shown unit -> pounds (0.1). */
export const fromW = (v, u) => Math.round((Number(v) / (u === "kg" ? KG_PER_LB : 1)) * 10) / 10;
/** Fluid ounces -> the shown number (ml to the nearest 10). */
export const toV = (oz, u) => (u === "ml" ? Math.round((Number(oz) * ML_PER_OZ) / 10) * 10 : Math.round(Number(oz)));
/** A typed amount in the shown unit -> fluid ounces (whole). */
export const fromV = (v, u) => Math.round(u === "ml" ? Number(v) / ML_PER_OZ : Number(v));
/** Glass sizes for the water + button, in ounces (item 34). */
export const GLASSES = [8, 12, 16, 20];

// ---------- trial reminder (Codex review Dec 21) ----------
// When to remind about a free trial ending, from the store-confirmed expiry, never from the purchase day.
// Apple charges unless you cancel at least 24 hours before the end; Google charges at the end. The reminder goes
// TRIAL_REMIND_BEFORE_H (48 h) ahead of the expiry, then only ever moves EARLIER into waking hours (9 AM to 9 PM local),
// so it always lands before the store's cancel cutoff with a day to spare. Returns null when the expiry is unknown,
// already passed, or too close to remind in time (then nothing timed is promised).
export const TRIAL_REMIND_BEFORE_H = 48;
const H = 3600e3;
export function trialReminderPlan({ expiresAt, now = Date.now(), store = "ios" } = {}) {
  const end = typeof expiresAt === "number" ? expiresAt : Date.parse(expiresAt || "");
  if (!Number.isFinite(end) || end <= now) return null;
  const cutoff = store === "android" ? end : end - 24 * H; // last moment to cancel without being charged
  const at = new Date(end - TRIAL_REMIND_BEFORE_H * H);
  if (at.getHours() < 9) { at.setDate(at.getDate() - 1); at.setHours(20, 0, 0, 0); } // too early: the evening before
  else if (at.getHours() >= 21) at.setHours(20, 0, 0, 0); // too late: earlier the same evening
  // A short trial or a late purchase: remind soon instead, as long as it is still before the cutoff by an hour.
  if (at.getTime() < now + 5 * 60e3) {
    const soon = now + 5 * 60e3;
    if (soon > cutoff - H) return null;
    at.setTime(soon);
  }
  const when = (ms) => new Date(ms).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const path = store === "android" ? "Play Store → your profile → Payments & subscriptions → Subscriptions" : "Settings → your name → Subscriptions";
  return {
    at: at.getTime(), cutoff,
    title: "Your free trial ends soon",
    body: `${BRAND} Pro trial ends ${when(end)}. To keep it, do nothing. To avoid the charge, cancel ${store === "android" ? "before then" : `by ${when(cutoff)}`} in ${path}.`,
  };
}

// ---------- settings that follow the account to a new phone (row 8). The server keeps them whole (GET/PUT /settings);
// this side decides what changed on this phone and joins it with what another phone saved. No DOM, no network. ----------
export const SETTING_KEYS = ["schedule", "measure", "glass", "reminders", "reminderTimes", "keepRange", "book", "earned", "goalDays", "usageShare"];
const SETTING_START = { schedule: { every: 7 }, reminders: { dose: true, protein: true, weigh: true, eve: false, after: false, month: false } };
const sorted = (v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : v);
export const sameSetting = (a, b) => JSON.stringify(sorted(a) ?? null) === JSON.stringify(sorted(b) ?? null);
const whole = (v, max) => Math.min(max, Math.max(0, Math.round(+v || 0)));
const macros = (m) => ({ protein_g: whole(m?.protein_g, 1000), fiber_g: whole(m?.fiber_g, 1000), calories: whole(m?.calories, 20000) });
const onlyIf = (o) => (Object.keys(o).length ? o : undefined);
/** This phone's settings in the exact shape the server takes. Anything it would refuse is left out, so one odd value never blocks the rest. */
export function pickSettings(p = {}) {
  const out = {};
  if (p.schedule) out.schedule = normSchedule(p.schedule);
  const m = p.measure || {};
  out.measure = onlyIf({ ...(["lb", "kg"].includes(m.w) ? { w: m.w } : {}), ...(["oz", "ml"].includes(m.v) ? { v: m.v } : {}) });
  if ([8, 12, 16, 20].includes(p.glass)) out.glass = p.glass;
  out.reminders = onlyIf(Object.fromEntries(Object.keys(SETTING_START.reminders).filter((k) => typeof p.reminders?.[k] === "boolean").map((k) => [k, p.reminders[k]])));
  out.reminderTimes = onlyIf(Object.fromEntries(["dose", "protein", "weigh", "eve"].filter((k) => isTime(p.reminderTimes?.[k])).map((k) => [k, p.reminderTimes[k]])));
  const r = p.keepRange;
  if (r && r.low >= 70 && r.high <= 700 && r.low < r.high) out.keepRange = { low: +r.low, high: +r.high };
  const foods = Object.values(p.book || {}).flatMap((u) => {
    const name = String(u?.name || "").trim().slice(0, 80).trim();
    if (!name) return [];
    const e = { name, ...macros(u), n: whole(u.n, 1e5), last: whole(u.last, 1e14) };
    for (const k of ["first", "at"]) if (u[k] > 0) e[k] = whole(u[k], 1e14);
    e.fav = !!u.fav; if (u.off) e.off = true;
    if (u.was) e.was = macros(u.was);
    return [[bookKey(name), e]];
  });
  out.book = onlyIf(Object.fromEntries(foods));
  // Row 32: when each milestone was reached, and every day at the protein goal (the server keeps the newest 1,000).
  out.earned = onlyIf(Object.fromEntries(Object.entries(p.earned || {}).filter(([id, d]) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(id) && isDayText(d)).slice(0, 100)));
  const goal = [...new Set((Array.isArray(p.goalDays) ? p.goalDays : []).filter(isDayText))].sort().slice(-1000);
  if (goal.length) out.goalDays = goal;
  if (typeof p.usageShare === "boolean") out.usageShare = p.usageShare; // the answer to "Share how you use the app?"
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}
const isDayText = (d) => typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
/** A milestone keeps its earliest date, whichever phone saw it first. */
function joinEarned(mine = {}, theirs = {}) {
  const out = { ...theirs };
  for (const [id, d] of Object.entries(mine)) if (!out[id] || d < out[id]) out[id] = d;
  return onlyIf(out);
}
/** Goal days of both phones together. A day taken back on one side since they last agreed (a meal was removed) stays gone. */
function joinGoalDays(base = [], mine = [], theirs = []) {
  const was = new Set(base), a = new Set(mine), b = new Set(theirs);
  const out = [...new Set([...mine, ...theirs])].filter((d) => (a.has(d) && b.has(d)) || !was.has(d)).sort().slice(-1000);
  return out.length ? out : undefined;
}
const touchedAt = (u) => u?.at ?? u?.last ?? 0;
/** Marks the usual foods this edit touched, so the newest edit wins when two phones meet. */
export function stampBook(before = {}, after = {}, now = Date.now()) {
  let out = after;
  for (const k of Object.keys(after)) if (after[k] !== before[k] && !sameSetting(after[k], before[k])) out = { ...out, [k]: { ...after[k], at: now } };
  return out;
}
// Per food, never added up: the last touched one wins. Gone on one side stays gone, unless the other side used it since.
function joinBooks(base = {}, mine = {}, theirs = {}, max = 60) {
  const out = {};
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const a = mine[k], b = theirs[k], was = base[k];
    const keep = a && b ? (touchedAt(b) > touchedAt(a) ? b : a) : a ? (was && sameSetting(a, was) ? null : a) : was && sameSetting(b, was) ? null : b;
    if (keep) out[k] = keep;
  }
  const kept = Object.entries(out).sort(([, a], [, b]) => Number(!!b.fav) - Number(!!a.fav) || touchedAt(b) - touchedAt(a)).slice(0, max);
  return onlyIf(Object.fromEntries(kept));
}
/** One value: unchanged here -> theirs; unchanged there -> mine; both changed -> this phone, or the account on a phone that never synced. */
function joinValue(base, mine, theirs, start, first) {
  const was = base === undefined ? start : base;
  if (sameSetting(mine, was)) return theirs === undefined && base === undefined ? mine : theirs;
  return first && theirs !== undefined ? theirs : mine;
}
/**
 * base: what this phone and the server last agreed on (null: never). mine: pickSettings of now. theirs: the server's settings.
 * Returns the joined settings and `set`, what the server still needs (null clears a value there).
 */
export function joinSettings(base, mine = {}, theirs = {}) {
  const first = !base, b = base || {}, out = {}, set = {};
  for (const k of SETTING_KEYS) {
    if (k === "book") out[k] = joinBooks(b[k], mine[k], theirs[k]);
    else if (k === "earned") out[k] = joinEarned(mine[k], theirs[k]);
    else if (k === "goalDays") out[k] = joinGoalDays(b[k], mine[k], theirs[k]);
    else if (["measure", "reminders", "reminderTimes"].includes(k)) {
      const o = {};
      for (const f of new Set([mine[k], theirs[k], b[k]].flatMap((x) => Object.keys(x || {})))) {
        const v = joinValue(b[k]?.[f], mine[k]?.[f], theirs[k]?.[f], SETTING_START[k]?.[f], first);
        if (v !== undefined) o[f] = v;
      }
      out[k] = onlyIf(o);
    } else if (k === "usageShare" && first && mine[k] !== undefined && theirs[k] !== undefined) out[k] = mine[k] && theirs[k]; // two answers and no telling which is newer: the no counts
    else out[k] = joinValue(b[k], mine[k], theirs[k], SETTING_START[k], first);
    if (out[k] === undefined) delete out[k];
    // A value nobody touched yet stays off the server, so a later default still reaches the person.
    if (!sameSetting(out[k], theirs[k]) && !(theirs[k] === undefined && sameSetting(out[k], SETTING_START[k]))) set[k] = out[k] ?? null;
  }
  return { settings: out, set };
}
