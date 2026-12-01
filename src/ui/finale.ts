// The end of the story (Buildaroo): the finale when the last chapter is done, the "your city
// is complete!" card it ends on, Mayor Pip's offer of a new island (the full move: Sky Gems
// for the earnings and a finishing bonus, logic/prestige.ts), and the badge the town wears
// once it has moved (logic/island.ts is the pure part). After the finale,
// tapping the City Hall (or Pip's strip) opens the complete card again.
//
// The finale: the buttons step aside, a big banner, fireworks over the island, then the
// parade (render3d/parade.ts) comes down the streets with the camera following it, more
// fireworks, and the card. About ten seconds. With reduced motion: the banner and the card.
import { t } from "../i18n";
import { coins } from "../data/tycoon";
import { fmt } from "../core/util";
import { HALL_TITLES, LAST_HALL } from "../data/story";
import { addPlay, cityComplete, cityStats, newIsland } from "../logic/island";
import { gemPct, movePlan, movesMade } from "../logic/prestige";
import { islandOpen } from "../logic/gates";
import { isleNext, isleNow } from "../logic/isles";
import type { SaveData } from "../logic/save";
import type { Sound } from "../sound";
import { track } from "../stats";
import { $, esc, stillMotion, vibrate } from "./dom";
import { confetti, fireworks } from "./fx";
import { cityBanner, hallBeat, mayorPanel } from "./mayor";
import { holdPopups } from "./popupqueue";

export interface FinaleHost {
  readonly save: SaveData;
  readonly sound: Sound;
  persist(): void;
  refresh(): void;
  /** Starts the parade down the town's streets and follows it with the camera for `ms`. */
  parade(watchMs: number): void;
  /** The town after a new island began (the tycoon screen redrawn from the new save). */
  afterIsland(): void;
}

/** How long the finale runs before its card (ms). */
export const FINALE_MS = 10500;

/** Time played, short: "3 h 20 min", "45 min". */
export function playText(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60e3)), h = Math.floor(min / 60), m = min % 60;
  // (Ten hours on, the minutes don't matter: and the number fits its tile.)
  return h >= 10 ? t("{h}h", { h: fmt(h) }) : h ? t("{h} h {m} min", { h: fmt(h), m }) : t("{m} min", { m });
}

let running = false;
/** The finale is on now (the City Hall waits). */
export const finaleRunning = (): boolean => running;

/** The finale, once the last chapter is done. Marks it seen first (closing the game half way
 *  doesn't replay it; the complete card is always there from the City Hall). */
export function runFinale(host: FinaleHost): void {
  const s = host.save;
  if (running || !cityComplete(s)) return;
  running = true;
  // (The finale has the screen to itself: Pip's picks, postcards and prizes wait for after.)
  holdPopups("finale", true);
  if (s.isle) s.isle.seen = true;
  host.persist();
  track("finale", { islands: s.islands ?? 0 }, false);
  const snd = host.sound, calm = stillMotion();
  const boom = (n: number) => { if (!calm) fireworks(n, () => snd.firework()); };
  const steps: [number, () => void][] = calm ? [
    [0, () => { cityBanner(s.cityName || t("Your city"), t(HALL_TITLES[LAST_HALL]), t("Your city is complete!"), 2400); snd.win(); }],
    [2600, () => { holdPopups("finale", false); openComplete(host, true); }],
  ] : [
    [0, () => { document.body.classList.add("hall-party"); snd.tada(); snd.cheer(); vibrate(s.settings.vibrate, [20, 40, 20, 40, 30]); confetti(); boom(6); }],
    [300, () => cityBanner(s.cityName || t("Your city"), t(HALL_TITLES[LAST_HALL]), t("Your city is complete!"), 3000)],
    [1400, () => { host.parade(8500); snd.whoosh(); }],
    [3200, () => boom(3)],
    [5200, () => { boom(4); snd.cheer(); }],
    [7400, () => { boom(3); confetti(); }],
    [9200, () => { boom(5); snd.win(); }],
    [FINALE_MS, () => { document.body.classList.remove("hall-party"); holdPopups("finale", false); openComplete(host, true); }],
  ];
  // (Off the clock, like the City Hall's level-up: a frozen clock freezes the whole moment.)
  const t0 = performance.now();
  let next = 0;
  const timer = window.setInterval(() => {
    const el = performance.now() - t0;
    while (next < steps.length && el >= steps[next][0]) steps[next++][1]();
    if (next >= steps.length) { window.clearInterval(timer); running = false; }
  }, 40);
}

/** One stat on the complete card. */
const stat = (ico: string, value: string, label: string) => `<div class="fin-stat"><i aria-hidden="true">${ico}</i><b>${esc(value)}</b><small>${esc(label)}</small></div>`;

/** "Your city is complete!": the island's numbers, and the way to a new island. `first`: right
 *  after the finale (Pip's proud line), else a visit from the City Hall. */
export function openComplete(host: FinaleHost, first = false): void {
  const s = host.save, st = cityStats(s);
  const moves = movesMade(s);
  const rows = `<li class="fin-hero"><small>${esc(s.cityName || t("Your city"))}</small><b>${esc(t(HALL_TITLES[LAST_HALL]))}</b>${moves ? `<em>${esc(t("Island {n}", { n: moves + 1 }))}</em>` : ""}</li>
    <li class="fin-stats">${[
      stat("⏱️", playText(st.playMs), t("Time played")),
      stat("🏪", fmt(st.businesses), t("Businesses")),
      stat("🏠", fmt(st.homes), t("Homes built")),
      stat("🗺️", fmt(st.districts), t("Districts")),
      stat("✨", fmt(st.golden), t("Golden customers")),
      stat("💰", coins(st.earned), t("Total earned")),
    ].join("")}</li>`
    + (s.tycoon.gems > 0 ? `<li class="fin-badge-row">${badgeHtml(s)}<span>${esc(t("Every business earns +{pct}% for good", { pct: gemPct(s.tycoon.gems) }))}</span></li>` : "");
  const text = first ? t("You built all of it: every street, every light. I'm so proud of you, builder!") : t("Look at it shine! Whenever you're ready, a new island is waiting.");
  const open = islandOpen(s);
  mayorPanel(t("Your city is complete!"), text, rows, open ? t("A new island…") : t("Keep building"), () => { if (open) offerIsland(host); }, open ? t("Keep building") : "", "fin-card");
  if (first && !stillMotion()) confetti($("mayor-face"));
}

/** Pip's offer of a new island: what starts over, what stays, and the Sky Gems it brings. */
export function offerIsland(host: FinaleHost): void {
  const s = host.save;
  if (!islandOpen(s)) return;
  host.sound.click();
  const p = movePlan(s, true), next = isleNext(s);
  // (Where the ship goes: the next island's name, look and what's special there.)
  const where = next ? `<li class="fin-next" data-isle="${next.id}"><i aria-hidden="true">${next.icon}</i><div><b>${esc(t("Next: {name}", { name: `${t(next.name)} ${next.icon}` }))}</b><small>${esc(t(next.tag))}</small></div></li>` : "";
  const rows = `${where}<li class="fin-bonus"><span>${badgeHtml(s, s.tycoon.gems + p.gems, 1)}</span><div><b>${esc(t("+{n} Sky Gems", { n: fmt(p.gems) }))}</b><small>${esc(t("{a} for your earnings, {b} for finishing the story", { a: fmt(p.earned), b: fmt(p.bonus) }))}</small><small>${esc(p.before ? t("Every business: +{pct}% for good (+{now}% now)", { pct: p.after, now: p.before }) : t("Every business: +{pct}% for good", { pct: p.after }))}</small></div></li>
    <li class="fin-keep"><b>${esc(t("You keep"))}</b><span>${esc(t("Sky Crystals and gems, decorations, trophies, the building book and album, advisors and settings"))}</span></li>
    <li class="fin-reset"><b>${esc(t("Starts over"))}</b><span>${esc(t("Cash, businesses, managers, homes, districts and the City Hall, from a little hamlet"))}</span></li>`;
  mayorPanel(t("Sail to a new island?"), t("A fresh town, a new name and my whole story again, only faster this time."), rows, t("Set sail!"), () => sail(host), t("Not yet"), "fin-card");
}

/** Starts the new island, and Pip says hello there. */
function sail(host: FinaleHost): void {
  const s = host.save;
  if (!newIsland(s)) return;
  const pct = gemPct(s.tycoon.gems);
  track("new_island", { islands: s.islands ?? 0 }, false);
  host.persist();
  host.afterIsland();
  host.sound.unlock();
  if (!stillMotion()) { confetti(); fireworks(2, () => host.sound.firework()); }
  window.setTimeout(() => {
    const isle = isleNow(s);
    mayorPanel(isle ? t("Welcome to {name}!", { name: t(isle.name) }) : t("Welcome to your new island!"), hallBeat(s, 1), `<li class="fin-badge-row">${badgeHtml(s)}<span>${esc(t("Every business earns +{pct}% for good", { pct }))}</span></li>`, t("Let's build!"), () => host.refresh(), "", "fin-card");
  }, 900);
}

/** The island badge: a little island with the moves made, and the Sky Gems' bonus (`gems`
 *  and `ahead`: the gems and moves to show for an offer, instead of now). */
export const badgeHtml = (s: SaveData, gems = s.tycoon.gems, ahead = 0): string => {
  const moves = movesMade(s) + ahead;
  return `<span class="isle-badge" title="${esc(t("{n} Sky Gems", { n: fmt(gems) }))}"><i aria-hidden="true">🏝️</i>${moves > 1 ? `<b>×${moves}</b>` : ""}<em>+${gemPct(gems)}%</em></span>`;
};

/** Counts time played on this island (the complete card's "Time played"): while the game is
 *  on screen, never while it's hidden or asleep. */
export function startPlayClock(save: () => SaveData): void {
  let last = performance.now();
  window.setInterval(() => {
    const now = performance.now(), ms = now - last;
    last = now;
    if (!document.hidden) addPlay(save(), ms);
  }, 15000);
}

/** The badge on the town's money pill (from the first move to a new island on). */
export function renderIsleBadge(s: SaveData): void {
  const wallet = document.querySelector("#tycity .tcy-wallet");
  if (!wallet) return;
  let el = wallet.querySelector<HTMLElement>(".tcy-isle");
  if (!movesMade(s) || s.tycoon.gems <= 0) { el?.remove(); return; }
  const key = `${movesMade(s)}:${s.tycoon.gems}`;
  if (!el) { el = document.createElement("span"); el.className = "tcy-isle"; wallet.appendChild(el); }
  if (el.dataset.n !== key) { el.dataset.n = key; el.innerHTML = badgeHtml(s); }
}
