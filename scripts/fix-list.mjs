#!/usr/bin/env node
// Daily fix list: turns tester bug reports and the games' own error reports into one ranked
// list of what to fix first, across Skyrise, Buildaroo and Lumen Rush.
//
// Sources (all optional except the bug log):
//   --log <csv>      the tester bug log (tester-kit/bug-log.csv)
//   --inbox <dir>    more CSVs: Google Form "Link to Sheets" exports (File > Download > CSV),
//                    TestFlight feedback copied into the bug-log columns, etc.
//   --diag <file|url> the error server's summary (GET /diag/report, see server/worker.js);
//                    a URL needs --key (the STATS_KEY secret). It also carries the notes
//                    testers send from the game (Settings > Send feedback, src/feedback.ts),
//                    which are ranked like bug-log rows, with the game's state attached.
// Output:
//   --out <dir>      writes fix-list-YYYY-MM-DD.md and LATEST.md there
//   --state <json>   remembers what was already reported, so "New since last run" is honest
//   --dry            don't update the state file
// Prints one JSON line on stdout: { new, open, p0, file } so a scheduled run can decide
// whether there's anything worth telling anyone.
//
//   node scripts/fix-list.mjs --log bug-log.csv --out fix-list --state fix-list/state.json

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------- CSV ----------

/** RFC 4180 CSV: quoted fields, doubled quotes, newlines inside quotes, CRLF. */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(f => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f.trim() !== "")) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

// ---------- Normalizing a report ----------

// Column names in the bug log and in the Google Form (tester-kit/6-BUG-REPORT-FORM.md).
const COLUMNS = {
  id: [/^id$/i],
  date: [/^date$/i, /^timestamp$/i],
  game: [/^game$/i, /which game/i],
  tester: [/^tester$/i, /your name/i],
  phone: [/^phone$/i, /your phone/i],
  ios: [/^ios/i],
  version: [/game version/i],
  kind: [/^kind$/i, /what kind/i],
  bad: [/how bad/i],
  often: [/how often/i],
  what: [/what happened/i],
  steps: [/^steps$/i, /make it happen/i],
  err: [/^error report$/i],
  hasErr: [/has error report/i],
  status: [/^status$/i],
  notes: [/^notes$/i],
  context: [/^context$/i],
};

function pick(row, key) {
  for (const re of COLUMNS[key]) for (const k of Object.keys(row)) if (re.test(k) && row[k]) return row[k];
  return "";
}

export function gameOf(s) {
  const t = String(s).toLowerCase();
  if (/sky ?rise/.test(t)) return "Skyrise";
  if (/build ?aroo|city/.test(t)) return "Buildaroo";
  if (/lumen|echo/.test(t)) return "Lumen Rush";
  return "Unknown game";
}

/** How bad, as a number. Words from the bug form, plus the bug log's own column values. */
export function severityOf(bad, kind = "") {
  // "How bad" decides; the kind of report ("Something broke or crashed") only fills in when
  // the tester skipped it, so it can't turn every broken thing into a crash.
  const t = String(bad || kind).toLowerCase();
  if (/crash|froze|freez/.test(t)) return { level: "Crash or freeze", weight: 100 };
  if (/couldn.?t continue|can.?t continue|stuck|blocker|lost (my )?(save|progress|purchase)/.test(t)) return { level: "Can't continue", weight: 85 };
  if (/annoying|slow|stutter|broke/.test(t)) return { level: "Annoying", weight: 45 };
  if (/small|looks wrong|typo|detail|cosmetic/.test(t)) return { level: "Small detail", weight: 18 };
  if (/idea|opinion|suggest/.test(t)) return { level: "Idea", weight: 6 };
  return { level: "Not rated", weight: 30 };
}

function oftenBonus(s) {
  const t = String(s).toLowerCase();
  if (/every/.test(t)) return 15;
  if (/some/.test(t)) return 8;
  return 0;
}

/** Errors pasted from Settings > Copy error report: "<iso time>  <message>  (<where>)". */
export function parseErrorReport(text) {
  const lines = String(text ?? "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  for (const l of lines) {
    const m = /^(\d{4}-\d\d-\d\dT[\d:.]+Z?)\s+(.+?)(?:\s+\(([^()]*)\))?$/.exec(l);
    if (m) out.push({ at: m[1], msg: m[2].trim(), where: m[3] ?? "" });
  }
  return out;
}

/** Errors count as part of an in-game note only when they came shortly before it: a note
 *  carries the phone's last errors whatever it's about, and older ones would join unrelated
 *  notes from the same phone into one bug. */
export const NOTE_ERROR_WINDOW_MS = 15 * 60e3;

/** A note sent from the game (Settings > Send feedback), as a bug-log row. The tester is the
 *  name they typed, or the install's random id, so three notes from one phone count once. */
export function feedbackRow(f) {
  const sent = Date.parse(f.at ?? "");
  const errors = (Array.isArray(f.errors) ? f.errors : []).filter(l => {
    const t = Date.parse(String(l).split(/\s/)[0]);
    return Number.isFinite(sent) && Number.isFinite(t) && t <= sent + 60e3 && sent - t <= NOTE_ERROR_WINDOW_MS;
  });
  const where = [f.hall && `City Hall ${f.hall}`, f.island && `island ${f.island}`, f.graphics && `graphics ${f.graphics}`, f.screen && `screen: ${f.screen}`, f.lang && `language ${f.lang}`].filter(Boolean).join(" · ");
  return {
    Date: String(f.at ?? "").slice(0, 16).replace("T", " "), Game: f.game ?? f.v ?? "", Tester: f.name || (f.tester ? `in-game ${f.tester}` : "in-game"),
    Phone: [f.device || f.dev, f.os].filter(Boolean).join(" · "), "Game version": String(f.app || f.v || "").replace(/^\S+\s*/, ""),
    Kind: "In-game feedback", "How bad": f.bad ?? "", "What happened": f.text || f.msg || "",
    "Error report": errors.join("\n"), Context: where,
  };
}

const CLOSED = /^(fixed|done|closed|won.?t fix|wontfix|duplicate|dupe|not a bug|can.?t reproduce|ignored?)\b/i;

export function normalize(row, source) {
  const what = pick(row, "what");
  const tester = pick(row, "tester");
  const notes = pick(row, "notes");
  const status = pick(row, "status");
  const errText = pick(row, "err");
  const kind = pick(row, "kind");
  const sev = severityOf(pick(row, "bad"), kind);
  const r = {
    source, id: pick(row, "id"), date: pick(row, "date"), game: gameOf(pick(row, "game")),
    tester: tester || "anonymous", phone: pick(row, "phone"), ios: pick(row, "ios"), version: pick(row, "version"),
    kind, severity: sev.level, weight: sev.weight, often: pick(row, "often"), what, steps: pick(row, "steps"),
    errors: parseErrorReport(errText), status, notes, context: pick(row, "context"),
  };
  r.example = /example/i.test(tester) || /example row/i.test(notes) || /example row/i.test(status);
  r.closed = CLOSED.test(status);
  r.key = createHash("sha1").update([r.game, r.tester, r.date, r.what].join("|").toLowerCase()).digest("hex").slice(0, 12);
  return r;
}

// ---------- Grouping the same bug ----------

const STOP = new Set("a an the and or but i it its it's my me to of in on at for with is was were be been when then that this so just did does do not no yes after before while from into up out".split(" "));
export function words(s) {
  return new Set(String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, "")));
}
export function similar(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size) * (n >= 2 ? 1 : 0.5);
}
const normMsg = m => String(m).replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase();

/** One group per distinct bug: same game and the same error message or much the same words. */
export function group(reports, diag = []) {
  const groups = [];
  for (const r of reports) {
    const msgs = new Set(r.errors.map(e => normMsg(e.msg)));
    let g = groups.find(g => g.game === r.game && ([...msgs].some(m => g.msgs.has(m)) || g.reports.some(o => similar(o.what, r.what) >= 0.6)));
    if (!g) { g = { game: r.game, reports: [], msgs: new Set(), server: [] }; groups.push(g); }
    g.reports.push(r);
    for (const m of msgs) g.msgs.add(m);
  }
  for (const d of diag) {
    const game = gameOf(d.game || d.v);
    const m = normMsg(d.msg);
    let g = groups.find(g => g.game === game && g.msgs.has(m));
    if (!g) { g = { game, reports: [], msgs: new Set([m]), server: [] }; groups.push(g); }
    g.server.push(d);
  }
  return groups;
}

// ---------- Ranking ----------

// Skyrise launches first, so its bugs edge ahead when everything else is equal.
const GAME_BONUS = { Skyrise: 8, Buildaroo: 4, "Lumen Rush": 2 };

export function score(g) {
  const testers = new Set(g.reports.map(r => r.tester.toLowerCase())).size;
  const sev = Math.max(0, ...g.reports.map(r => r.weight));
  const often = Math.max(0, ...g.reports.map(r => oftenBonus(r.often)));
  const serverHits = g.server.reduce((n, d) => n + (Number(d.n) || 1), 0);
  const serverDevices = g.server.reduce((n, d) => n + (Number(d.devices) || 0), 0);
  // An error the server saw but nobody wrote about is still a crash-class signal.
  const serverSev = g.server.length ? (g.server.some(d => d.kind === "perf") ? 40 : 70) : 0;
  const pasted = g.reports.some(r => r.errors.length) ? 10 : 0;
  const s = Math.max(sev, serverSev) + 12 * Math.max(0, testers - 1) + often + pasted
    + (serverHits ? Math.min(35, Math.round(8 * Math.log2(1 + serverHits) + 4 * Math.log2(1 + serverDevices))) : 0)
    + (GAME_BONUS[g.game] ?? 0);
  return { score: s, testers, serverHits, serverDevices, sev };
}

export function priority(g) {
  const sevTop = Math.max(0, ...g.reports.map(r => r.weight));
  if (sevTop >= 85 || g.score >= 100) return "P0";
  if (g.score >= 55) return "P1";
  return "P2";
}

export function rank(groups) {
  for (const g of groups) { Object.assign(g, score(g)); g.priority = priority(g); }
  return groups.sort((a, b) => b.score - a.score || latest(b).localeCompare(latest(a)));
}
const latest = g => [...g.reports.map(r => r.date), ...g.server.map(d => String(d.last ?? ""))].sort().pop() ?? "";

// ---------- Writing the list ----------

const esc = s => String(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
function title(g) {
  const r = [...g.reports].sort((a, b) => b.weight - a.weight)[0];
  if (r?.what) return r.what.length > 110 ? `${r.what.slice(0, 107)}...` : r.what;
  const d = g.server[0];
  return `Error: ${d.msg}${d.where ? ` (${d.where})` : ""}`;
}
function evidence(g) {
  const bits = [];
  if (g.reports.length) bits.push(`${g.reports.length} report${g.reports.length > 1 ? "s" : ""} from ${g.testers} tester${g.testers > 1 ? "s" : ""}`);
  if (g.serverHits) bits.push(`${g.serverHits} error report${g.serverHits > 1 ? "s" : ""} from players' phones${g.serverDevices ? ` (${g.serverDevices} device${g.serverDevices > 1 ? "s" : ""})` : ""}`);
  const phones = [...new Set(g.reports.map(r => [r.phone, r.ios && `iOS ${r.ios}`].filter(Boolean).join(" ")).filter(Boolean))];
  if (phones.length) bits.push(phones.slice(0, 3).join(", "));
  const versions = [...new Set([...g.reports.map(r => r.version), ...g.server.map(d => d.v)].filter(Boolean))];
  if (versions.length) bits.push(`version ${versions.slice(0, 3).join(", ")}`);
  return bits.join(" · ");
}

export function render(groups, { date, newKeys, sources }) {
  const open = groups;
  const by = p => open.filter(g => g.priority === p);
  const fresh = open.filter(g => g.isNew);
  const games = ["Skyrise", "Buildaroo", "Lumen Rush"];
  const L = [];
  L.push(`# Fix list, ${date}`, "");
  L.push(`${open.length} open bug${open.length === 1 ? "" : "s"}: **${by("P0").length} P0** (crash, freeze or can't continue), ${by("P1").length} P1, ${by("P2").length} P2. ${fresh.length} new since the last list.`, "");
  L.push(`| Game | P0 | P1 | P2 |`, `|---|---|---|---|`);
  for (const gm of games) L.push(`| ${gm} | ${open.filter(g => g.game === gm && g.priority === "P0").length} | ${open.filter(g => g.game === gm && g.priority === "P1").length} | ${open.filter(g => g.game === gm && g.priority === "P2").length} |`);
  L.push("");
  if (fresh.length) {
    L.push("## New since the last list", "");
    for (const g of fresh) L.push(`- **${g.priority} ${g.game}:** ${esc(title(g))} (${evidence(g)})`);
    L.push("");
  }
  for (const p of ["P0", "P1", "P2"]) {
    const list = by(p);
    if (!list.length) continue;
    L.push(`## ${p}${p === "P0" ? ": fix before anything else" : p === "P1" ? ": fix before launch" : ": polish when there's time"}`, "");
    list.forEach((g, i) => {
      L.push(`### ${i + 1}. ${g.game}: ${esc(title(g))}${g.isNew ? " (new)" : ""}`, "");
      L.push(`Score ${g.score} · ${evidence(g)}`, "");
      const steps = g.reports.map(r => r.steps).find(Boolean);
      if (steps) L.push(`Steps: ${esc(steps)}`, "");
      const ctx = [...new Set(g.reports.map(r => r.context).filter(Boolean))];
      if (ctx.length) L.push(`In the game: ${ctx.slice(0, 3).map(esc).join("; ")}`, "");
      const errs = [...new Set([...g.reports.flatMap(r => r.errors.map(e => `${e.msg}${e.where ? ` (${e.where})` : ""}`)), ...g.server.map(d => `${d.msg}${d.where ? ` (${d.where})` : ""}`)])];
      if (errs.length) L.push("Errors:", "", ...errs.slice(0, 4).map(e => `- \`${e.replace(/`/g, "'")}\``), "");
      const ids = g.reports.map(r => r.id ? `#${r.id}` : r.date).filter(Boolean);
      if (ids.length) L.push(`Reports: ${ids.join(", ")}`, "");
    });
  }
  if (!open.length) L.push("Nothing open. Every report is fixed or closed.", "");
  L.push("---", "", `Sources: ${sources.join("; ")}. Ranking: how bad (crash 100, can't continue 85, annoying 45, small 18, idea 6), +12 for each extra tester with the same bug, +8/+15 for "sometimes"/"every time", + up to 35 for error reports from phones, + a small Skyrise-first bonus. Rows with Status "Fixed", "Won't fix", "Duplicate" or "Can't reproduce" are left out.`);
  return L.join("\n") + "\n";
}

// ---------- Running it ----------

function args(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) a[k.slice(2)] = true; else { a[k.slice(2)] = next; i++; }
  }
  return a;
}

async function loadDiag(src, key) {
  if (!src) return { errors: [], feedback: [] };
  let body;
  if (/^https?:/.test(src)) {
    const res = await fetch(src, { headers: key ? { "x-stats-key": key } : {} });
    if (!res.ok) throw new Error(`error server answered ${res.status}`);
    body = await res.json();
  } else body = JSON.parse(readFileSync(src, "utf8"));
  return { errors: Array.isArray(body?.errors) ? body.errors : [], feedback: Array.isArray(body?.feedback) ? body.feedback : [] };
}

export async function main(argv = process.argv.slice(2)) {
  const a = args(argv);
  const date = a.date || new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const sources = [];
  const reports = [];
  const files = [];
  if (a.log && existsSync(a.log)) files.push(a.log);
  if (a.inbox && existsSync(a.inbox)) for (const f of readdirSync(a.inbox).sort()) if (/\.csv$/i.test(f)) files.push(join(a.inbox, f));
  for (const f of files) {
    const rows = parseCsv(readFileSync(f, "utf8")).map(r => normalize(r, f));
    const real = rows.filter(r => !r.example && (r.what || r.errors.length));
    reports.push(...real.filter(r => !r.closed));
    sources.push(`${f.split("/").pop()} (${real.length} report${real.length === 1 ? "" : "s"}, ${real.filter(r => r.closed).length} closed)`);
  }
  let diag = [];
  try {
    const got = await loadDiag(a.diag, a.key || process.env.STATS_KEY);
    diag = got.errors;
    const notes = got.feedback.map(f => normalize(feedbackRow(f), "in-game feedback")).filter(r => r.what);
    reports.push(...notes);
    if (a.diag) sources.push(`error server (${diag.length} distinct error${diag.length === 1 ? "" : "s"}, ${notes.length} in-game feedback note${notes.length === 1 ? "" : "s"})`);
  } catch (e) { sources.push(`error server not reachable: ${e.message}`); }

  const state = a.state && existsSync(a.state) ? JSON.parse(readFileSync(a.state, "utf8")) : { seen: [], diag: {} };
  const seen = new Set(state.seen ?? []);
  const groups = rank(group(reports, diag));
  for (const g of groups) {
    const newReport = g.reports.some(r => !seen.has(r.key));
    const newServer = g.server.some(d => (Number(d.n) || 1) > (state.diag?.[`${gameOf(d.game || d.v)}|${normMsg(d.msg)}`] ?? 0));
    g.isNew = newReport || newServer;
  }
  const md = render(groups, { date, sources });
  let file = null;
  if (a.out) {
    mkdirSync(a.out, { recursive: true });
    file = join(a.out, `fix-list-${date}.md`);
    writeFileSync(file, md);
    writeFileSync(join(a.out, "LATEST.md"), md);
  } else process.stderr.write(md);
  if (a.state && !a.dry) {
    const next = { updated: new Date().toISOString(), seen: [...new Set([...seen, ...reports.map(r => r.key)])], diag: { ...(state.diag ?? {}) } };
    for (const d of diag) next.diag[`${gameOf(d.game || d.v)}|${normMsg(d.msg)}`] = Number(d.n) || 1;
    writeFileSync(a.state, JSON.stringify(next, null, 1));
  }
  const summary = {
    new: groups.filter(g => g.isNew).length, open: groups.length,
    p0: groups.filter(g => g.priority === "P0").length, p1: groups.filter(g => g.priority === "P1").length,
    top: groups.slice(0, 3).map(g => `${g.priority} ${g.game}: ${title(g)}`), file,
  };
  process.stdout.write(JSON.stringify(summary) + "\n");
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
