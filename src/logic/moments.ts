// Town moments (from City Hall level 3, logic/gates.ts GATE_HALL.moments): something small
// happening in the town now and then that the player can sort out with a few taps or one
// choice, each over in under a minute, never more than one at a time, and at most one every
// 10-20 minutes of calm play. All optional: one left alone just passes.
//   traffic    a jam on a street: tap the 3 cars to wave them on (a tip from the drivers)
//   outage     a power cut in a quarter: tap the 3 flickering buildings (a tip; residents smile)
//   festival   a street festival: food fair or concert? (2× at a food business for 10 minutes,
//              or every resident a little happier and a few crystals)
//   dog        a resident's dog is lost somewhere in town: find it (crystals; the owner is thrilled)
//   complaint  a resident has a complaint: sort it out (a little cash) or have a chat
// Left alone, most just pass; three leave a small mark if they run out while the player is
// playing (missMoment): the lights stay off and those homes' residents get a little grumpy,
// a lost dog's owner is sad, a complaint nobody answered stays sore. Moods drift back on
// their own (logic/residents.ts tickPeople), and through the town's Happiness a grumpy town
// earns a touch less for a while. Never for a moment that ran out while the game was away.
// What comes, and where, is drawn from a seed (the count of moments so far), so a test can
// replay it. Rewards are modest: a few minutes' earnings or a few crystals.
import { HAS_CITY } from "../edition";
import { seeded, type Rng } from "../core/rng";
import { BUSINESSES } from "../data/tycoon";
import type { SaveData } from "./save";
import { gateOpen } from "./gates";
import { earn, levelOf, perSecond } from "./tycoon";
import { propsOpen } from "./props";
import { cellOf, dist, quarterAt, townModel, type Cell } from "./lotroles";
import { moodBy, remember, seedOf } from "./residents";
import { newMoments } from "./peoplestate";

export type MomentKind = "traffic" | "outage" | "festival" | "dog" | "complaint";
export const MOMENT_KINDS: MomentKind[] = ["traffic", "outage", "festival", "dog", "complaint"];

export interface Moment {
  kind: MomentKind;
  /** Its seed (the count of moments before it). */
  n: number;
  start: number;
  until: number;
  /** Where to tap: traffic, a car between two buildings ("a|b"); outage, the buildings;
   *  dog, where it hides; complaint, the resident's home; festival, the business it's at. */
  spots: string[];
  /** The spots tapped so far. */
  hit: number[];
  /** dog, complaint: the resident. */
  who?: number;
  /** dog: its name; complaint: what about. */
  what?: number;
}

/** Minutes of calm play before the first, and between two (drawn between MIN and MAX). */
export const MOMENT_FIRST_MS = 4 * 60e3, MOMENT_GAP_MIN_MS = 10 * 60e3, MOMENT_GAP_MAX_MS = 20 * 60e3;
/** How long each one lasts before it passes by itself. */
export const MOMENT_MS: Record<MomentKind, number> = { traffic: 40e3, outage: 35e3, festival: 45e3, dog: 60e3, complaint: 60e3 };
/** A tick counts at most this much play (a phone asleep in a pocket isn't playing). */
export const PLAY_STEP_MAX_MS = 5000;
export const DOG_NAMES = ["Biscuit", "Pepper", "Noodle", "Mochi", "Ziggy", "Luna"];
export const COMPLAINTS = 4;
/** The festival's food fair: the business that sells twice as much, and for how long. */
export const FAIR_MS = 10 * 60e3;
export const FOOD_BIZ = ["bakery", "pizza", "coffee"];

export const momentsOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "moments") && propsOpen(s);

/** Counts calm play (`dt` ms since the last tick). */
export function playTick(s: SaveData, dt: number): void {
  if (!momentsOpen(s)) return;
  const m = (s.moments ??= newMoments());
  if (!m.next) m.next = m.play + MOMENT_FIRST_MS;
  m.play += Math.max(0, Math.min(PLAY_STEP_MAX_MS, dt));
}
export const momentDue = (s: SaveData): boolean => momentsOpen(s) && !!s.moments && s.moments.next > 0 && s.moments.play >= s.moments.next;

interface Spot { key: string; cell: Cell }
/** Every building the town draws, with where it stands. */
function buildings(s: SaveData): { homes: Spot[]; all: Spot[] } {
  const m = townModel(s);
  const homes = m.homes.map(h => ({ key: h.key, cell: h.cell }));
  const all = [...homes, ...m.shops.map(h => ({ key: h.key, cell: h.cell })), ...m.biz.map(b => ({ key: b.id, cell: b.cell }))];
  return { homes, all };
}
const near = (list: Spot[], c: Cell, r: number) => list.filter(x => dist(x.cell, c) <= r && (x.cell[0] !== c[0] || x.cell[1] !== c[1])).sort((a, b) => dist(a.cell, c) - dist(b.cell, c) || a.key.localeCompare(b.key));
const pick = <T,>(rnd: Rng, a: T[]): T => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];

/** What could happen now, each with its spots (pure: drawn from `rnd`). */
export function momentOptions(s: SaveData, rnd: Rng): Omit<Moment, "n" | "start" | "until" | "hit">[] {
  const { homes, all } = buildings(s), out: Omit<Moment, "n" | "start" | "until" | "hit">[] = [];
  const people = s.people?.list ?? [];
  // A traffic jam: three cars on the streets round one building.
  for (const c of [...all].sort(() => rnd() - 0.5)) {
    const ns = near(all, c.cell, 1);
    if (ns.length >= 3) { out.push({ kind: "traffic", spots: ns.slice(0, 3).map(x => `${c.key}|${x.key}`) }); break; }
  }
  // A power cut: three buildings in one quarter (or one corner of the old town).
  if (homes.length >= 3) {
    const m = townModel(s), c = pick(rnd, homes);
    const q = quarterAt(m, c.cell), same = homes.filter(h => h.key !== c.key && quarterAt(m, h.cell) === q);
    const ns = (same.length >= 2 ? near(same, c.cell, 4) : near(homes, c.cell, 4)).slice(0, 2);
    if (ns.length === 2) out.push({ kind: "outage", spots: [c.key, ...ns.map(x => x.key)] });
  }
  // A street festival, at the town's best food business (or its first business).
  const food = FOOD_BIZ.filter(id => levelOf(s, id) > 0 && all.some(x => x.key === id));
  const fest = food[0] ?? all.find(x => BUSINESSES.some(b => b.id === x.key))?.key;
  if (fest) out.push({ kind: "festival", spots: [fest] });
  // A lost dog, a few blocks from home.
  if (people.length && all.length >= 4) {
    const r = pick(rnd, people), hc = cellOf(r.home);
    const far = hc ? all.filter(x => x.key !== r.home && dist(x.cell, hc) >= 2) : [];
    if (far.length) out.push({ kind: "dog", spots: [pick(rnd, far).key], who: r.id, what: Math.floor(rnd() * DOG_NAMES.length) });
  }
  // A resident's complaint.
  if (people.length) { const r = pick(rnd, people); out.push({ kind: "complaint", spots: [r.home], who: r.id, what: Math.floor(rnd() * COMPLAINTS) }); }
  return out;
}

/** The moment that comes next (seeded by the count so far), or null when nothing fits. */
export function planMoment(s: SaveData, now = Date.now()): Moment | null {
  if (!momentsOpen(s)) return null;
  const st = s.moments ?? newMoments(), rnd = seeded(seedOf(`${st.n}|moment`));
  const opts = momentOptions(s, rnd);
  const fresh = opts.filter(o => o.kind !== st.last);
  const pool = fresh.length ? fresh : opts;
  if (!pool.length) return null;
  const o = pick(rnd, pool);
  return { ...o, n: st.n, start: now, until: now + MOMENT_MS[o.kind], hit: [] };
}

/** It starts: counted, and the next one's wait drawn. */
export function startMoment(s: SaveData, mo: Moment): void {
  const st = (s.moments ??= newMoments()), rnd = seeded(seedOf(`${mo.n}|gap`));
  st.n = mo.n + 1;
  st.last = mo.kind;
  st.next = st.play + MOMENT_GAP_MIN_MS + Math.round(rnd() * (MOMENT_GAP_MAX_MS - MOMENT_GAP_MIN_MS));
}

/** How many taps it takes (0 for the ones solved by a choice). */
export const momentTaps = (mo: Moment): number => (mo.kind === "traffic" || mo.kind === "outage" ? mo.spots.length : mo.kind === "dog" ? 1 : 0);

/** A spot tapped. Returns true when that finished the taps. */
export function tapSpot(mo: Moment, i: number, now = Date.now()): boolean {
  if (now > mo.until || i < 0 || i >= mo.spots.length || mo.hit.includes(i)) return false;
  mo.hit.push(i);
  return mo.hit.length >= momentTaps(mo);
}

export type MomentChoice = "food" | "concert" | "fix" | "chat";
export interface MomentPay { cash: number; crystals: number; boost?: string; mood?: number }
/** A few minutes' earnings (the tips). */
export const momentCash = (s: SaveData, minutes: number, now = Date.now()): number => Math.max(50, Math.round(perSecond(s, now, false) * 60 * minutes));
/** What sorting out the complaint costs: about a minute's earnings. */
export const fixCost = (s: SaveData, now = Date.now()): number => momentCash(s, 1, now);

/** What an ignored moment costs: this much mood for the residents it touched (the outage's
 *  homes, the dog's owner, the one who complained). Traffic and festivals just pass. Moods
 *  never dip below MOOD_FLOOR this way and drift back with time. */
export const MISS_MOOD: Partial<Record<MomentKind, number>> = { outage: -4, dog: -5, complaint: -6 };
/** A moment counts as ignored only if it's noticed this soon after it ran out: the game was
 *  open and playing. One that ran out while the phone was away costs nothing. */
export const MISS_GRACE_MS = 5000;
export interface MomentMiss { mood: number; people: number }
/** A moment ran out unsolved: the residents it touched lose a little mood (see MISS_MOOD).
 *  Null when it costs nothing (its kind, nobody touched, or it ran out while away). */
export function missMoment(s: SaveData, mo: Moment, now = Date.now()): MomentMiss | null {
  const d = MISS_MOOD[mo.kind];
  if (!d || now < mo.until || now > mo.until + MISS_GRACE_MS) return null;
  const people = s.people?.list ?? [];
  const hit = mo.kind === "outage" ? people.filter(r => mo.spots.includes(r.home)) : people.filter(r => r.id === mo.who);
  if (!hit.length) return null;
  for (const r of hit) moodBy(r, d);
  return { mood: d, people: hit.length };
}

/** It's done: pays, and the residents remember it. Null when it isn't done (or is too late). */
export function finishMoment(s: SaveData, mo: Moment, choice: MomentChoice | "" = "", now = Date.now()): MomentPay | null {
  if (now > mo.until + 2000) return null;
  const st = (s.moments ??= newMoments()), people = s.people?.list ?? [];
  const who = people.find(r => r.id === mo.who);
  let pay: MomentPay | null = null;
  if (mo.kind === "traffic" && mo.hit.length >= mo.spots.length) pay = { cash: momentCash(s, 4, now), crystals: 0 };
  else if (mo.kind === "outage" && mo.hit.length >= mo.spots.length) {
    pay = { cash: momentCash(s, 4, now), crystals: 0, mood: 3 };
    for (const r of people) if (mo.spots.includes(r.home)) moodBy(r, 3);
  } else if (mo.kind === "dog" && mo.hit.length >= 1) {
    pay = { cash: 0, crystals: 3, mood: 10 };
    if (who) { moodBy(who, 10); remember(who, { k: "dog", at: now, x: DOG_NAMES[(mo.what ?? 0) % DOG_NAMES.length] }); }
  } else if (mo.kind === "festival" && (choice === "food" || choice === "concert")) {
    if (choice === "food") {
      const id = mo.spots[0];
      if (levelOf(s, id) > 0) s.tycoon.reviews[id] = Math.max(s.tycoon.reviews[id] ?? 0, now) + FAIR_MS;
      pay = { cash: 0, crystals: 0, boost: id };
    } else {
      pay = { cash: 0, crystals: 2, mood: 5 };
      for (const r of people) { moodBy(r, 5); remember(r, { k: "fest", at: now }); }
    }
  } else if (mo.kind === "complaint" && (choice === "fix" || choice === "chat")) {
    if (choice === "fix") {
      const cost = Math.min(s.tycoon.coins, fixCost(s, now));
      s.tycoon.coins -= cost;
      pay = { cash: -cost, crystals: 0, mood: 12 };
    } else pay = { cash: 0, crystals: 0, mood: 5 };
    if (who) { moodBy(who, pay.mood!); remember(who, { k: choice, at: now }); }
  }
  if (!pay) return null;
  if (pay.cash > 0) earn(s, pay.cash);
  s.crystals += pay.crystals;
  st.done++;
  return pay;
}
