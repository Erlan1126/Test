// Pure helpers shared by the screens. No DOM or plugins here, so node can test them.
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
export const MEDICATIONS = ["Ozempic", "Wegovy", "Mounjaro", "Zepbound", "Compounded semaglutide", "Compounded tirzepatide", "Other"];

/** Next rating when a symptom chip is tapped: 0 → 1 → 2 → 3 → 0. */
export const nextLevel = (n) => (n >= 3 ? 0 : n + 1);

/** Plain-text summary a user can paste into a message to their doctor. */
export function doctorSummary(days, goals, medication) {
  const logged = days.filter((d) => d.protein_g || d.water_oz || d.shot || Object.keys(d.symptoms).length);
  if (!logged.length) return "No days logged in this period yet.";
  const avg = (k) => Math.round(logged.reduce((s, d) => s + d[k], 0) / logged.length);
  const sym = {};
  for (const d of logged) for (const [k, v] of Object.entries(d.symptoms)) { sym[k] = sym[k] || [0, 0]; sym[k][0]++; sym[k][1] = Math.max(sym[k][1], v); }
  const words = ["", "mild", "moderate", "bad"];
  const lines = [
    `Food and symptom log, ${days[0].day} to ${days[days.length - 1].day} (${logged.length} day${logged.length === 1 ? "" : "s"} logged)${medication ? `. Medicine: ${medication}` : ""}.`,
    `Average protein ${avg("protein_g")} g/day (goal ${goals.protein}), fiber ${avg("fiber_g")} g/day (goal ${goals.fiber}), water ${avg("water_oz")} oz/day (goal ${goals.water}).`,
    `Shots logged: ${days.filter((d) => d.shot).map((d) => `${d.day}${d.shots?.[0] ? ` (${d.shots[0]})` : ""}`).join(", ") || "none"}.`,
    `Side effects: ${Object.entries(sym).map(([k, [n, w]]) => `${k} on ${n} day${n > 1 ? "s" : ""} (worst: ${words[w]})`).join("; ") || "none logged"}.`,
    "Nutrition numbers are AI estimates from meal photos.",
  ];
  return lines.join("\n");
}

// ---------- Sprout and the shot week ----------

/** Injection sites in the order Sately suggests rotating them. */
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
 * The 7 days of the current shot week. With a shot in the last 7 days the week starts on
 * that shot day; otherwise it starts today and `due` is true (no shot logged this week).
 */
export function shotWeek(lastShotDay, today = localDay()) {
  const since = lastShotDay ? daysBetween(lastShotDay, today) : Infinity;
  const inWeek = since >= 0 && since < 7;
  const start = inWeek ? lastShotDay : today;
  const letters = ["S", "M", "T", "W", "T", "F", "S"];
  const days = [...Array(7)].map((_, i) => {
    const day = addDays(start, i);
    const [y, m, d] = day.split("-").map(Number);
    return { day, letter: letters[new Date(y, m - 1, d).getDay()], n: i + 1, shot: inWeek && i === 0, today: day === today };
  });
  return { days, dayOfWeek: inWeek ? since + 1 : 0, due: !inWeek, since: lastShotDay ? since : null };
}

/** Sprout's mood from how the day is going. */
export function sproutMood({ proteinPct = 0, queasy = false, lowAppetite = false } = {}) {
  if (proteinPct >= 1) return "proud";
  if (queasy || lowAppetite) return "care";
  return "happy";
}

/** Sprout as an SVG string. leaves: 0-5 small leaves that grow in with protein. */
export function sprout(mood = "happy", leaves = 0, size = 120) {
  const L = Math.max(0, Math.min(5, Math.round(leaves)));
  const spots = [[24, 58, -40], [96, 58, 40], [18, 80, -60], [102, 80, 60], [60, 22, 0]];
  const small = spots.slice(0, L).map(([x, y, r], i) =>
    `<ellipse class="leaf" style="animation-delay:${i * 80}ms" cx="${x}" cy="${y}" rx="7" ry="12" fill="${i % 2 ? "#5cc98a" : "#7ad9a2"}" transform="rotate(${r} ${x} ${y})"/>`).join("");
  const eyes = mood === "proud"
    ? `<path d="M41 64 Q47 57 53 64 M67 64 Q73 57 79 64" stroke="#231942" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<circle cx="47" cy="63" r="5.5" fill="#231942"/><circle cx="73" cy="63" r="5.5" fill="#231942"/><circle cx="49" cy="61" r="1.8" fill="#fff"/><circle cx="75" cy="61" r="1.8" fill="#fff"/>`;
  const mouth = mood === "care"
    ? `<path d="M54 77 Q60 73 66 77" stroke="#231942" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === "proud"
      ? `<path d="M50 73 Q60 85 70 73 Z" fill="#231942"/><path d="M55 78 Q60 82 65 78" fill="#ff8fab"/>`
      : `<path d="M52 74 Q60 81 68 74" stroke="#231942" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  return `<svg class="sprout ${mood}" width="${size}" height="${Math.round(size * 0.9)}" viewBox="0 0 120 108" role="img" aria-label="Sprout looks ${mood === "care" ? "caring" : mood}">
    <ellipse cx="60" cy="101" rx="34" ry="5" fill="#231942" opacity=".1"/>
    <g class="body">
      <path d="M60 32 C40 6 24 16 29 27 C35 39 52 35 60 32 Z" fill="#5cc98a"/><path d="M60 32 C80 6 97 15 91 27 C85 39 68 35 60 32 Z" fill="#7ad9a2"/>
      ${small}
      <path d="M60 32 Q19 32 21 66 Q23 99 60 99 Q97 99 99 66 Q101 32 60 32 Z" fill="#8be0ae"/>
      <path d="M33 52 Q39 40 51 38" stroke="#c6f2d8" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${eyes}${mouth}
      <ellipse cx="38" cy="74" rx="6.5" ry="3.8" fill="#ff9fb8" opacity=".75"/><ellipse cx="82" cy="74" rx="6.5" ry="3.8" fill="#ff9fb8" opacity=".75"/>
    </g></svg>`;
}

/** What Sprout says at the top of Today. Plain, kind, never judging. */
export function sproutSays({ name = "", hour = 12, proteinLeft = 0, queasy = false, lowAppetite = false, week = null, shotLogged = false, mealsCount = 0 }) {
  const hi = hour < 12 ? "Good morning" : hour < 18 ? "Hi" : "Evening";
  const who = name ? `, ${name}` : "";
  if (week?.due && !shotLogged) return `${hi}${who}! Is today shot day? Log it below and I'll keep track of your week.`;
  if (proteinLeft <= 0) return `You hit your protein today${who}! Look, a new leaf.`;
  if (queasy) return `Sorry your tummy's off${who}. Small, cool bites today, like yogurt or a protein shake.`;
  if (lowAppetite) return `Not hungry? That's normal on a GLP-1. Even a few bites of protein count. Want an idea?`;
  if (week && week.dayOfWeek >= 2 && week.dayOfWeek <= 3 && !mealsCount) return `Day ${week.dayOfWeek} after your shot. Appetite is often low now, so start with protein.`;
  if (!mealsCount) return `${hi}${who}! How's your tummy today?`;
  return `${Math.ceil(proteinLeft)} g of protein to go. You've got this${who}.`;
}

/** Sprout's weekly letter, from the last 7 days of the summary. Only says what the data shows. */
export function weeklyLetter(days, goals, name = "") {
  const week = days.slice(-7);
  const logged = week.filter((d) => d.protein_g || d.water_oz || d.shot || Object.keys(d.symptoms || {}).length);
  if (logged.length < 2) return null;
  const hit = week.filter((d) => d.protein_g >= goals.protein).length;
  const water = week.filter((d) => d.water_oz >= goals.water).length;
  const fiberAvg = Math.round(logged.reduce((s, d) => s + d.fiber_g, 0) / logged.length);
  const sick = week.filter((d) => Object.keys(d.symptoms || {}).length).length;
  const lines = [];
  lines.push(hit ? `You hit your protein goal on ${hit} of 7 days.${hit >= 5 ? " That's a great week!" : ""}` : "Protein was hard this week. Let's aim for one more good day.");
  lines.push(water >= 4 ? `Water goal on ${water} days. Nice sipping.` : `Water goal on ${water} of 7 days. Small sips all day add up.`);
  lines.push(fiberAvg >= goals.fiber ? `Fiber averaged ${fiberAvg} g a day, right on goal.` : `Fiber averaged ${fiberAvg} g a day (goal ${goals.fiber} g). Beans, berries and chia help.`);
  if (sick) lines.push(`You felt off on ${sick} day${sick > 1 ? "s" : ""}. If it gets worse or won't stop, tell your doctor.`);
  return { greeting: `Dear ${name || "friend"},`, lines, leaves: hit };
}
