// Mayor Pip's "pick one" moments: at each City Hall level from 2 on, Pip offers two good
// options with different styles (cozy shops or busy ones, cash now or more later...), and the
// player keeps the one they pick for good. Never more than one offer every CHOICE_GAP
// minutes: an old save at a high City Hall level gets its offers one after another.
import { HAS_CITY } from "../edition";
import type { SaveData } from "./save";
import { earn, hallLevel, LEVELUP_FLOOR, rateView } from "./tycoon";

export type ChoiceEffect =
  /** These businesses earn more. */
  | { kind: "biz"; ids: string[]; mult: number }
  /** Every business earns more. */
  | { kind: "all"; mult: number }
  /** Cash now: this many minutes of the company's base earnings (never under LEVELUP_FLOOR). */
  | { kind: "cash"; minutes: number }
  /** Tips (VIPs, golden customers, happy customers) are bigger. */
  | { kind: "tips"; mult: number }
  /** Managers keep earning this many more hours while the game is closed. */
  | { kind: "away"; hours: number }
  /** Quiet streets: homes next door never bother a noisy business, and cozy ones gain twice as much. */
  | { kind: "quiet" };

export interface ChoiceOption { id: string; icon: string; name: string; text: string; effect: ChoiceEffect }
export interface ChoicePair { id: string; title: string; text: string; options: [ChoiceOption, ChoiceOption] }

export const COZY = ["coffee", "flowers", "bakery"], SHOPS = ["pizza", "hotel", "mall"], NOISY = ["cinema", "airport", "casino", "spaceport"];

/** The offers, in order: City Hall level 2 gets the first, level 3 the next, and so on round again. */
export const CHOICE_PAIRS: ChoicePair[] = [
  { id: "street", title: "What should the town build?", text: "We can afford one thing for the high street. Which do you like?", options: [
    { id: "park", icon: "🌳", name: "Green park", text: "Coffee Cart, Flower Kiosk and Cloud Bakery earn +15%", effect: { kind: "biz", ids: COZY, mult: 1.15 } },
    { id: "market", icon: "🍎", name: "Busy market", text: "Pizza Place, Cloud Hotel and Sky Mall earn +15%", effect: { kind: "biz", ids: SHOPS, mult: 1.15 } },
  ] },
  { id: "budget", title: "The town has a surplus!", text: "Shall we spend it now, or put it to work?", options: [
    { id: "cash", icon: "💰", name: "Cash now", text: "15 minutes of earnings, right away", effect: { kind: "cash", minutes: 15 } },
    { id: "invest", icon: "📈", name: "Invest it", text: "Every business earns +5%, for good", effect: { kind: "all", mult: 1.05 } },
  ] },
  { id: "visitors", title: "Who should we welcome?", text: "A town can't be everything at once. Pick our style!", options: [
    { id: "tourists", icon: "🎒", name: "Tourist office", text: "Tips from VIPs and customers are 50% bigger", effect: { kind: "tips", mult: 1.5 } },
    { id: "night", icon: "🌙", name: "Night shift", text: "Managers earn 2 more hours while you're away", effect: { kind: "away", hours: 2 } },
  ] },
  { id: "nights", title: "Quiet nights or bright lights?", text: "The neighbors have opinions about the noise. What do we do?", options: [
    { id: "quiet", icon: "🤫", name: "Quiet streets", text: "No noise next to homes, and cozy places gain twice as much from them", effect: { kind: "quiet" } },
    { id: "nightlife", icon: "🎉", name: "Night life", text: "Sky Cinema, Airship Port, Starlight Stage and Space Port earn +15%", effect: { kind: "biz", ids: NOISY, mult: 1.15 } },
  ] },
  { id: "grant", title: "A grant from the sky council!", text: "They let us choose how to take it.", options: [
    { id: "grantnow", icon: "🎁", name: "Take it now", text: "25 minutes of earnings, right away", effect: { kind: "cash", minutes: 25 } },
    { id: "grantlater", icon: "🏦", name: "Town fund", text: "Every business earns +6%, for good", effect: { kind: "all", mult: 1.06 } },
  ] },
];

/** The least time between two offers. */
export const CHOICE_GAP_MIN = 20;
/** The first City Hall level that brings an offer. */
export const CHOICE_FROM = 2;

export interface ChoiceState {
  /** City Hall level → the option picked then. */
  picked: Record<string, string>;
  /** When an offer was last shown (ms; 0: never). */
  last: number;
}
export const newChoices = (): ChoiceState => ({ picked: {}, last: 0 });

/** The offer that comes with a City Hall level. */
export const pairFor = (level: number): ChoicePair => CHOICE_PAIRS[((level - CHOICE_FROM) % CHOICE_PAIRS.length + CHOICE_PAIRS.length) % CHOICE_PAIRS.length];

const state = (s: SaveData): ChoiceState => (s.choices ??= newChoices());

/** Every option picked so far. */
export function pickedOptions(s: SaveData): ChoiceOption[] {
  const out: ChoiceOption[] = [];
  for (const [lv, id] of Object.entries(s.choices?.picked ?? {})) {
    const o = pairFor(Number(lv)).options.find(x => x.id === id);
    if (o) out.push(o);
  }
  return out;
}

/** The offer waiting now (the lowest City Hall level not decided yet), if it's been long
 *  enough since the last one. `force` skips the wait. */
export function choiceDue(s: SaveData, now = Date.now(), force = false): { level: number; pair: ChoicePair } | null {
  if (!HAS_CITY) return null;
  const c = state(s);
  if (!force && c.last > 0 && now - c.last < CHOICE_GAP_MIN * 60e3 && now >= c.last) return null;
  for (let lv = CHOICE_FROM; lv <= hallLevel(s); lv++) if (!(String(lv) in c.picked)) return { level: lv, pair: pairFor(lv) };
  return null;
}

/** The offer was shown (whether or not the player picked yet). */
export function choiceShown(s: SaveData, now = Date.now()): void { state(s).last = now; }

/** What a "cash now" option pays right now. */
export function choiceCash(s: SaveData, minutes: number, now = Date.now()): number {
  return Math.round(Math.max(LEVELUP_FLOOR, rateView(s, now).base * 60 * minutes));
}

/** The player picks an option for a City Hall level's offer. Returns the cash it paid (0 for
 *  a lasting bonus), or -1 if it can't be picked (already decided, not reached, unknown). */
export function pickChoice(s: SaveData, level: number, optionId: string, now = Date.now()): number {
  const c = state(s);
  if (level < CHOICE_FROM || level > hallLevel(s) || String(level) in c.picked) return -1;
  const o = pairFor(level).options.find(x => x.id === optionId);
  if (!o) return -1;
  c.picked[String(level)] = o.id;
  c.last = now;
  if (o.effect.kind !== "cash") return 0;
  const n = choiceCash(s, o.effect.minutes, now);
  earn(s, n);
  return n;
}

/** What the picks multiply one business by. */
export const choiceBizMult = (s: SaveData, id: string): number =>
  pickedOptions(s).reduce((m, o) => (o.effect.kind === "biz" && o.effect.ids.includes(id) ? m * o.effect.mult : m), 1);
/** What the picks multiply every business by. */
export const choiceAllMult = (s: SaveData): number =>
  pickedOptions(s).reduce((m, o) => (o.effect.kind === "all" ? m * o.effect.mult : m), 1);
/** What the picks multiply tips by. */
export const choiceTipMult = (s: SaveData): number =>
  pickedOptions(s).reduce((m, o) => (o.effect.kind === "tips" ? m * o.effect.mult : m), 1);
/** Extra hours the managers earn while away. */
export const choiceAwayHours = (s: SaveData): number =>
  pickedOptions(s).reduce((h, o) => (o.effect.kind === "away" ? h + o.effect.hours : h), 0);
/** Quiet streets were picked. */
export const quietStreets = (s: SaveData): boolean => pickedOptions(s).some(o => o.effect.kind === "quiet");

/** The picks that make this business earn more (for its card). */
export const choicesFor = (s: SaveData, id: string): ChoiceOption[] =>
  pickedOptions(s).filter(o => (o.effect.kind === "biz" && o.effect.ids.includes(id)) || o.effect.kind === "all");

export function normalizeChoices(v: unknown): ChoiceState {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const picked: Record<string, string> = {};
  const p = (o.picked && typeof o.picked === "object" ? o.picked : {}) as Record<string, unknown>;
  for (const [k, id] of Object.entries(p)) {
    const lv = Number(k);
    if (!/^\d{1,2}$/.test(k) || lv < CHOICE_FROM || typeof id !== "string") continue;
    if (pairFor(lv).options.some(x => x.id === id)) picked[k] = id;
  }
  const last = typeof o.last === "number" && Number.isFinite(o.last) && o.last > 0 ? Math.min(o.last, 1e15) : 0;
  return { picked, last };
}
