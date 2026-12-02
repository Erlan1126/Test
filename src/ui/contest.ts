// Buildaroo's weekly contest on screen (rules: logic/contest.ts): the "This week" tab of the
// Leaders sheet (prizes, time left, your rank, the top 50) and, after a week ends, Mayor
// Pip handing over its prize. Offline it still shows the prizes and the time left, with the
// last board it saw. ?debug&contest=mock fills it with a pretend board and a prize to collect.
import { fmt } from "../core/util";
import { avatarBadgeFor } from "../data/avatars";
import { t } from "../i18n";
import { CONTEST_TIERS, contestTier, contestWeek, mockContest, payContest, type ContestBoard, type ContestReward } from "../logic/contest";
import { gateOpen } from "../logic/gates";
import { duration } from "../logic/rules";
import type { SaveData } from "../logic/save";
import { hallLevel } from "../logic/tycoon";
import type { FriendCity, Online } from "../online";
import type { Sound } from "../sound";
import { track } from "../stats";
import { confetti, fireworks } from "./fx";
import { mayorNote } from "./mayor";
import { $, displayName, esc, toast } from "./dom";

export interface ContestHost {
  readonly save: SaveData;
  readonly online: Online;
  readonly sound: Sound;
  persist(): void;
  refresh(): void;
  visit(city: FriendCity, code: string): void;
}

/** ?debug&contest=mock: a pretend board and prize (for testing without the server). */
export function contestMocked(): boolean {
  try { const q = new URLSearchParams(location.search); return q.has("debug") && q.get("contest") === "mock"; } catch { return false; }
}

const CACHE_KEY = "buildaroo.contestBoard";
function cached(week: number): { at: number; board: ContestBoard } | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { at: number; board: ContestBoard } | null;
    return c && c.board?.week === week && Array.isArray(c.board.rows) ? c : null;
  } catch { return null; }
}
/** This week's rank, from the last board seen (for the share postcard); null if none. */
export function contestStanding(): { rank: number; total: number } | null {
  const me = (contestMocked() ? mockContest(Date.now(), { name: "", city: "", hall: 1, code: "" }) : cached(contestWeek().week)?.board)?.me;
  return me ? { rank: me.rank, total: 0 } : null;
}
function remember(board: ContestBoard): void {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), board })); } catch { /* storage off */ }
}

/** The board: from the server, or the pretend one, or (offline) the last one seen. */
export async function loadContest(h: ContestHost): Promise<{ board: ContestBoard | null; offline: boolean; at: number }> {
  const s = h.save;
  if (contestMocked()) return { board: mockContest(Date.now(), { name: s.nickname || t("You"), city: s.cityName || t("My city"), hall: hallLevel(s), code: s.friendCode }), offline: false, at: Date.now() };
  const live = await h.online.cityWeek(s.playerId);
  if (live) { remember(live); return { board: live, offline: false, at: Date.now() }; }
  const old = cached(contestWeek().week);
  return { board: old?.board ?? null, offline: true, at: old?.at ?? 0 };
}

/** The prize card at the top: what's won, time left, and where you stand. */
function headHtml(board: ContestBoard | null): string {
  const me = board?.me ?? null, tier = me && board ? contestTier(me.rank, Math.max(board.total, me.rank)) : undefined;
  const ends = board?.endsIn || contestWeek().endsIn;
  const where = me && board
    ? (tier ? t("You're #{rank} of {total}: {tier} so far!", { rank: fmt(me.rank), total: fmt(Math.max(board.total, me.rank)), tier: t(tier.label) })
      : t("You're #{rank} of {total}. Grow into the top half to win crystals!", { rank: fmt(me.rank), total: fmt(Math.max(board.total, me.rank)) }))
    : t("Grow your city this week to enter: every new resident counts.");
  return `<div class="tourney-top"><b>${esc(t("🏆 Most grown this week"))}</b><span>${esc(t("Ends in {time}", { time: duration(ends) }))}</span></div>
    <div class="tourney-prizes">${CONTEST_TIERS.map(x => `<span class="${tier === x ? "on" : ""}"><i>${esc(t(x.label))}</i>${x.crystals} 💎</span>`).join("")}<span><i>${esc(t("Resets"))}</i>${esc(t("Mondays"))}</span></div>
    <small>${esc(where)}</small>`;
}

/** Fills the Leaders sheet with this week's contest. `stillHere` says the tab is still open. */
export async function renderContest(h: ContestHost, stillHere: () => boolean): Promise<void> {
  const el = $("rank-list"), head = $("tourney"), chase = $("rank-chase");
  $("ranks-sub2").textContent = t("A new contest every Monday");
  $("rank-podium").hidden = true;
  head.hidden = false;
  head.innerHTML = headHtml(null);
  chase.hidden = true;
  // (Coming from another board: its rows go at once.)
  if (!el.children.length || el.dataset.board !== "contest") el.innerHTML = `<p class="history-empty">${esc(t("Loading…"))}</p>`;
  el.dataset.board = "contest";
  const { board, offline, at } = await loadContest(h);
  if (!stillHere()) return;
  head.innerHTML = headHtml(board);
  $("ranks-note").textContent = offline
    ? (board ? t("You're offline: this is the board from {time} ago.", { time: duration(Date.now() - at) }) : t("Your growth still counts while you're offline: it's added the next time you're online."))
    : t("Your score is the people your city gained this week. It updates every few minutes while you play.");
  if (!board) { el.innerHTML = `<p class="history-empty">${esc(t("Can't reach the server right now"))}</p>`; return; }
  if (!board.rows.length) { el.innerHTML = `<p class="history-empty">${esc(t("Nobody has grown yet this week. Be the first!"))}</p>`; return; }
  const mine = h.save.friendCode, me = board.me;
  // Who to pass next.
  const ahead = me && me.rank > 1 ? board.rows.find(r => r.rank === me.rank - 1) : undefined;
  if (me) {
    chase.hidden = false;
    chase.textContent = me.rank === 1 ? t("👑 Your city grew the most this week!")
      : ahead ? t("⚔️ {gap} more people to pass {city}!", { gap: fmt(Math.max(1, ahead.score - me.score + 1)), city: ahead.city || displayName(ahead.name) })
      : t("You're #{rank}. Keep growing!", { rank: fmt(me.rank) });
  }
  const line = (r: ContestBoard["rows"][number], isMe: boolean) => `<div class="rank-row city-row${isMe ? " me" : ""}">
      <b class="rank-n">${r.rank}</b>${avatarBadgeFor(r.avatar, r.avatarColor, r.frame, "mini")}
      <span class="rank-name"><b>${esc(r.city || t("{name}'s city", { name: displayName(r.name) }))}</b><small>${esc(displayName(r.name))} · ${esc(t("City Hall Lv {n}", { n: r.hall }))}</small></span>
      <span class="rank-score">+${esc(fmt(r.score))}<small>${esc(t("people"))}</small></span>
      ${isMe || !r.code || r.code.startsWith("MOCK") ? "<span></span>" : `<button type="button" class="buy" data-code="${esc(r.code)}">${esc(t("Visit"))}</button>`}
    </div>`;
  let html = board.rows.map(r => line(r, !!mine && r.code === mine)).join("");
  if (me && !board.rows.some(r => r.code === mine)) {
    html += `<p class="rank-gap">⋯</p>` + line({ rank: me.rank, code: mine, name: h.save.nickname || t("You"), city: h.save.cityName || t("My city"), hall: hallLevel(h.save), score: me.score, avatar: h.save.profile.avatar, avatarColor: h.save.profile.avatarColor, frame: h.save.profile.frame }, true);
  }
  el.innerHTML = html;
  el.querySelectorAll<HTMLButtonElement>("[data-code]").forEach(b => b.addEventListener("click", async () => {
    const c = await h.online.friendCity(b.dataset.code!);
    if (!c) { toast(t("Can't reach the server right now")); return; }
    $("ranks").querySelector<HTMLElement>(".close-btn")?.click();
    h.visit(c, b.dataset.code!);
  }));
}

/** Which Game Center board goes with the Leaders tab showing (gamecenter.ts GC_CITY_BOARDS). */
export function cityGcBoard(): "people" | "hall" | "weekly" {
  const tab = document.querySelector<HTMLElement>(`#ranks .tabs [aria-selected="true"]`)?.dataset.tab;
  return tab === "week" ? "hall" : tab === "best" ? "weekly" : "people";
}

// ---------- Last week's prize ----------

let asked = false;
// Prizes paid but not shown yet. (Kept on the device too, so a game closed before Pip's
// card still shows it next time.)
const SHOW_KEY = "buildaroo.contestShow";
let waiting: ContestReward[] = (() => { try { const v = JSON.parse(localStorage.getItem(SHOW_KEY) ?? "[]"); return Array.isArray(v) ? v.filter(r => Number.isInteger(r?.week)) : []; } catch { return []; } })();
const keepWaiting = () => { try { localStorage.setItem(SHOW_KEY, JSON.stringify(waiting.slice(-4))); } catch { /* storage off */ } };

/** Asks the server (once a session) for finished weeks' prizes, adds them to the save, and
 *  has Pip hand them over at a calm moment (`calm`: nothing else on screen). Offline it
 *  simply asks again next time. */
export async function checkContest(h: ContestHost, calm: () => boolean): Promise<void> {
  if (!gateOpen(h.save, "contest")) return;
  if (!asked) {
    asked = true;
    const got = contestMocked() ? [{ week: contestWeek().week - 1, rank: 7, total: 128, crystals: 10 }] : await h.online.claimCityWeek(h.save, () => h.persist());
    // Offline: ask again at the next check.
    if (!got) { asked = false; return; }
    // (Paid at once, so closing the game before the card can't lose them; the server has
    // already marked them collected.)
    for (const r of got) {
      if ((h.save.contestPaid ?? []).includes(r.week)) continue;
      waiting.push({ ...r, crystals: payContest(h.save, r) });
    }
    if (waiting.length) { h.persist(); h.refresh(); keepWaiting(); }
  }
  // (Calm now and still calm a moment later: never right as the player opens a menu.)
  if (waiting.length && calm()) window.setTimeout(() => { if (waiting.length && calm() && !document.body.classList.contains("tabs-open")) showPrize(h); }, 1500);
}

function showPrize(h: ContestHost): void {
  const best = waiting.sort((a, b) => b.crystals - a.crystals || a.rank - b.rank)[0];
  const gems = waiting.reduce((a, r) => a + r.crystals, 0);
  waiting = [];
  keepWaiting();
  track("contest_prize", { rank: best.rank, total: best.total, crystals: gems }, false);
  const tier = contestTier(best.rank, best.total);
  const city = h.save.cityName || t("Your city");
  if (!gems) {
    toast(t("🏆 Last week's contest: {city} finished #{rank} of {total}. Grow into the top half to win crystals!", { city, rank: fmt(best.rank), total: fmt(best.total) }));
    return;
  }
  h.sound.win();
  confetti();
  fireworks(2, () => h.sound.firework());
  mayorNote(t("🏆 Weekly contest results"),
    t("{city} finished #{rank} of {total} in last week's contest: {tier}! Here's your prize.", { city, rank: fmt(best.rank), total: fmt(best.total), tier: t(tier?.label ?? "Top 50%") }),
    t("Collect {n} 💎", { n: gems }), () => { h.sound.coins(); toast(t("+{n} 💎 from the weekly contest", { n: gems })); });
}
