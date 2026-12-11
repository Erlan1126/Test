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
