// The city game's shop pictures and panels: a little illustrated scene for each decoration, the
// "next for your town" pick at the top of the Island page, and the list of the real ways to
// earn crystals (shown on the Crystals page, and alone while crystal packs can't be bought).
// The tower game's shop (skins, shapes, islands) doesn't use any of this.
import { DECOR, DECOR_BONUS, type Decor } from "../data/decor";
import { CHAPTERS } from "../data/chapters";
import { ALBUM_CRYSTALS } from "../data/sights";
import { RARE_CRYSTALS } from "../logic/bigevents";
import { EVENT_STEPS } from "../logic/cityevent";
import { CONTEST_TIERS } from "../logic/contest";
import { GATE_HALL, type Gate } from "../logic/gates";
import { PEOPLE_MILESTONES } from "../logic/milestones";
import { SP_FREE } from "../logic/seasonpass";
import { TOWER_DONE_CRYSTALS } from "../logic/skytower";
import { SPIN_SLICES } from "../logic/spin";
import { hallLevel } from "../logic/tycoon";
import { VIP_DAILY_CRYSTALS } from "../logic/vip";
import type { SaveData } from "../logic/save";
import { fmt } from "../core/util";
import { t } from "../i18n";
import { esc } from "./dom";
import { iconSvg } from "./icons";

/** The Build tab's icon in the city game: a crane (Skyrise keeps its tower). */
export const CITY_BUILD_ICON = `<svg viewBox="0 0 24 24"><path d="M4 21h9.5M7 21V5M10 21V5M7 8.5l3 3-3 3 3 3-3 3M3.5 5h17M8.5 5V2.5M3.5 5l5-2.5 12 2.5M3.5 5v2.8h3M18 5v6.5M18 11.5a1.9 1.9 0 1 1-1.9 1.9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

/** Each decoration's picture: its emoji (the same look as the Build shop's), over a little scene in its own two colors. */
const ART: Record<string, { emoji?: string; icon: string; a: string; b: string; night?: boolean }> = {
  yacht: { emoji: "🛥️", icon: "boat", a: "#d8f1ff", b: "#86cdf5" },
  balloon: { emoji: "🎈", icon: "balloon", a: "#ffe6f1", b: "#ffb8d4" },
  seaplane: { emoji: "🛩️", icon: "plane", a: "#e2f3ff", b: "#9fd6ff" },
  wheel: { emoji: "🎡", icon: "wheel", a: "#f3e8ff", b: "#cfb0ff" },
  fireworks: { emoji: "🎆", icon: "fireworks", a: "#4a3a9e", b: "#1f1858", night: true },
  statue: { emoji: "🏆", icon: "statue", a: "#fff6d6", b: "#ffd666" },
  beachclub: { emoji: "🏖️", icon: "parasol", a: "#fff1dc", b: "#ffcf91" },
  marina: { emoji: "⛵", icon: "sailboat", a: "#dcfbf5", b: "#86e3d2" },
  garden: { emoji: "🪴", icon: "dome", a: "#e4fae6", b: "#9fe3a9" },
  skytram: { emoji: "🚡", icon: "cablecar", a: "#e8ebff", b: "#b3bcff" },
  bigtree: { emoji: "🎄", icon: "tree", a: "#e3f4ff", b: "#acd9f5" },
  blossomarch: { emoji: "🌸", icon: "flower", a: "#ffe9f3", b: "#ffbcd8" },
  bandstand: { emoji: "🎺", icon: "music", a: "#fff7d6", b: "#ffdf75" },
  giantpumpkin: { emoji: "🎃", icon: "pumpkin", a: "#5a3a8e", b: "#2a1858", night: true },
  foodtrucks: { emoji: "🚚", icon: "foodtruck", a: "#fff0d6", b: "#ffc98a" },
};

export const decorArt = (d: Decor): { emoji?: string; icon: string; a: string; b: string; night?: boolean } => ART[d.id] ?? { icon: d.icon, a: "#e9e4ff", b: "#c7b8ff" };

/** The picture tile for a decoration (`big` for the featured card). */
export function decorPicture(d: Decor, big = false): string {
  const a = decorArt(d);
  return `<span class="dp${big ? " dp-big" : ""}${a.night ? " dp-night" : ""}" style="--a:${a.a};--b:${a.b}" aria-hidden="true"><i class="dp-sun"></i><i class="dp-ground"></i>${a.emoji ? `<i class="dp-emo">${a.emoji}</i>` : iconSvg(a.icon, "dp-ico")}</span>`;
}

/** The decoration to show first: the cheapest one the town doesn't have yet (none when it has
 *  them all). Seasonal prizes are never sold, so they're never picked. */
export function featuredDecor(s: SaveData): Decor | undefined {
  return DECOR.filter(d => !d.seasonal && d.crystals !== undefined && !s.decor.includes(d.id))
    .sort((x, y) => (x.crystals ?? 0) - (y.crystals ?? 0))[0];
}

/** The featured card's markup: the decoration big, what it does, and its price, or how many
 *  crystals are still missing. (The buy button is `.buy`, the "how to earn" one `.sf-earn`.) */
export function featureHtml(s: SaveData, d: Decor | undefined, owned: number, total: number): string {
  const pct = Math.round(DECOR_BONUS * 100);
  if (!d) {
    return `<div class="sf-card sf-done"><span class="sf-tag">${esc(t("Every decoration is in your town!"))}</span>
      <b>${esc(t("{n} of {total} decorations", { n: owned, total }))}</b><small>${esc(t("Together they add +{pct}% to every business.", { pct: owned * pct }))}</small></div>`;
  }
  const price = d.crystals ?? 0, short = Math.max(0, price - s.crystals);
  return `<div class="sf-card">${decorPicture(d, true)}
    <div class="sf-body">
      <span class="sf-tag">${esc(t("Next for your town"))}</span>
      <b>${esc(t(d.name))}</b><small>${esc(t(d.text))}</small>
      ${short ? `<span class="sf-bonus">${esc(t("+{pct}% to every business", { pct }))}</span><span class="sf-bar" aria-hidden="true"><i style="width:${Math.round((s.crystals / price) * 100)}%"></i></span><em class="sf-need">${esc(t("{n} more 💎 to go", { n: fmt(short) }))}</em>` : ""}
      <span class="sf-row">${short ? `<button type="button" class="sf-earn">${esc(t("How to earn crystals"))}</button>` : `<span class="sf-bonus">${esc(t("+{pct}% to every business", { pct }))}</span>`}<button type="button" class="buy p-gem">💎 ${fmt(price)}</button></span>
    </div></div>`;
}

/** (icon: an emoji, drawn in a pastel tile like the Build shop's.) */
export interface EarnSource { icon: string; title: string; text: string; amount: string; gate?: Gate }

const range = (ns: number[]) => { const v = ns.filter(n => n > 0); const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? `+${fmt(lo)}` : `+${fmt(lo)}–${fmt(hi)}`; };

/** Every way the city game gives crystals, with the real amounts (from the game's own numbers). */
export function earnSources(vip: boolean): EarnSource[] {
  const spinTop = Math.max(...SPIN_SLICES.map(x => x.crystals ?? 0));
  const passTotal = SP_FREE.reduce((a, r) => a + (r.crystals ?? 0), 0);
  const contestTop = Math.max(...CONTEST_TIERS.map(x => x.crystals));
  const list: EarnSource[] = [
    { icon: "🏛️", title: t("City Hall goals"), text: t("Finish a City Hall level's goals"), amount: range(CHAPTERS.map(c => c.reward.crystals ?? 0)) },
    { icon: "🏘️", title: t("Town milestones"), text: t("Each time your town reaches a new number of people"), amount: range(PEOPLE_MILESTONES.map(m => m.crystals)) },
    { icon: "💌", title: t("Neighbors' requests"), text: t("Do what the people in your homes ask for"), amount: t("A few each") },
    { icon: "🎁", title: t("Daily spin"), text: t("Spin the prize wheel once a day"), amount: t("Up to {n}", { n: spinTop }), gate: "daily" },
    { icon: "🎉", title: t("Weekly event"), text: t("Collect event points for prizes all week"), amount: range(EVENT_STEPS.map(x => x.crystals)), gate: "event" },
    { icon: "🎖️", title: t("Season Pass"), text: t("Free crystals on the pass's tiers each season"), amount: t("{n} a season", { n: passTotal }), gate: "season" },
    { icon: "🗺️", title: t("City album"), text: t("Each new landmark you find"), amount: `+${ALBUM_CRYSTALS}`, gate: "album" },
    { icon: "🏆", title: t("Weekly contest"), text: t("For the fastest-growing cities each week"), amount: t("Up to {n}", { n: contestTop }), gate: "contest" },
    { icon: "🎈", title: t("Rare visitors"), text: t("Tap the balloon, circus or UFO when one drops by"), amount: `+${RARE_CRYSTALS}`, gate: "rare" },
    { icon: "🌈", title: t("Rainbow Tower"), text: t("Each stage of the tower that tops out"), amount: `+${TOWER_DONE_CRYSTALS}`, gate: "tower" },
    // (ui/tycoon.ts collectBottle: one bottle in five holds 2 crystals.)
    { icon: "🍾", title: t("Message in a bottle"), text: t("Now and then, a bottle on the beach holds a gift"), amount: "+2" },
  ];
  if (vip) list.push({ icon: "👑", title: t("VIP"), text: t("Every day while you're a member"), amount: `+${VIP_DAILY_CRYSTALS}` });
  return list;
}

/** The "How to earn crystals" panel: what's open now first, then what City Hall opens later. */
export function earnHtml(s: SaveData, vip: boolean, title: string, note: string): string {
  const hall = hallLevel(s);
  const rows = earnSources(vip).map(e => ({ ...e, at: e.gate ? GATE_HALL[e.gate] : 0 }))
    .map(e => ({ ...e, open: e.at <= hall }))
    .sort((x, y) => Number(y.open) - Number(x.open) || x.at - y.at);
  return `<div class="earn-panel"><div class="ep-head"><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ""}</div>
    ${rows.map(e => `<div class="ep-row${e.open ? "" : " locked"}"><span class="ep-ico" aria-hidden="true">${esc(e.icon)}</span><span class="ep-txt"><b>${esc(e.title)}</b><small>${esc(e.open ? e.text : t("Opens at City Hall level {n}", { n: e.at }))}</small></span><span class="ep-amt">${esc(e.amount)} 💎</span></div>`).join("")}
  </div>`;
}
