// The town's residents (from City Hall level 2, logic/gates.ts GATE_HALL.people).
//
// Every home on a lot gets a household: a name ("Maya Nguyen", "Grandma Rosa"), a face and a
// personality (a foodie, a green thumb, a homebody...). Now and then one of them wishes for
// something the player can really do in the town, from where it stands now:
//   park       a park within 2 blocks of their home
//   shop       a shop within 2 blocks
//   grow       their own home grown one level
//   biz        the business round the corner grown a few levels
//   neighbors  a new home next to theirs
// Granted, they thank the player (a tap on their bubble: a few crystals and a tip) and their
// mood goes up. A wish left waiting lowers their mood slowly, only while it can be done, and
// never below MOOD_FLOOR: caring helps, ignoring them never costs much. Their moods are the
// town's Happiness (logic/peoplestate.ts), a small earnings bonus above 70 and visitors a little more often.
//
// One wish at City Hall 2, two from 3, three from 6; a new one at most every WISH_GAP_MS.
// Everything is drawn from seeds (the save's draw count), so the same town gets the same people.
import { HAS_CITY } from "../edition";
import { seeded } from "../core/rng";
import { BUSINESSES } from "../data/tycoon";
import type { SaveData } from "./save";
import { gateOpen } from "./gates";
import { earn, hallLevel, levelOf, perSecond } from "./tycoon";
import { propBlock, propLevel, propsOpen } from "./props";
import { PARK_DECOS, ROLE_RANGE, cellOf, dist, homesNear, parkBoost, roleOf, townModel, type Cell, type TownModel } from "./lotroles";
import { freeLots, lotAddress } from "./purpose";
import { capRoom, lotRoom } from "./caps";
import { MOOD_START, newPeople, type Memory, type MemoryKind, type PeopleState, type Resident, type Wish, type WishKind } from "./peoplestate";

export { happiness, happyBonus, happyMult, MOOD_START } from "./peoplestate";

/** First names (with "f"/"m" for a grandparent's title) and family names: names, not words. */
export const FIRST: [string, "f" | "m"][] = [
  ["Maya", "f"], ["Leo", "m"], ["Rosa", "f"], ["Theo", "m"], ["Nora", "f"], ["Omar", "m"], ["Ivy", "f"], ["Sam", "m"],
  ["Lena", "f"], ["Kai", "m"], ["Zoe", "f"], ["Ben", "m"], ["Aiko", "f"], ["Luca", "m"], ["Priya", "f"], ["Mateo", "m"],
  ["Hana", "f"], ["Felix", "m"], ["Amara", "f"], ["Jonas", "m"], ["Sofia", "f"], ["Ravi", "m"], ["Elsa", "f"], ["Tomás", "m"],
];
export const LAST = ["Nguyen", "Okafor", "Rossi", "Kim", "Silva", "Novak", "Haddad", "Berg", "Tanaka", "Costa", "Murphy", "Patel", "Moreau", "Schmidt", "López", "Ali"];
/** The face in their bubble (by first name and age). */
export const FACES_F = ["👩", "👩🏽", "👩🏻", "👩🏿", "👩🏼", "👩🏾"], FACES_M = ["👨", "👨🏾", "👨🏼", "👨🏻", "👨🏽", "👨🏿"];
export const FACES_OLD_F = ["👵", "👵🏽", "👵🏻", "👵🏾"], FACES_OLD_M = ["👴", "👴🏾", "👴🏼", "👴🏽"];
/** Personalities: foodie, green thumb, homebody, social butterfly, sporty, night owl. */
export const TRAITS = 6;
const LIKES: Record<WishKind, number[]> = {
  //          foodie green home social sporty night
  park:      [1, 4, 1, 1, 3, 1],
  shop:      [3, 1, 1, 2, 1, 1],
  grow:      [1, 1, 4, 1, 1, 1],
  biz:       [3, 1, 1, 1, 1, 3],
  neighbors: [1, 1, 1, 3, 1, 1],
};

/** How many wishes can wait at once (1 at City Hall 2, 2 from 3, 3 from 6). */
export const maxWishes = (s: SaveData): number => (hallLevel(s) >= 6 ? 3 : hallLevel(s) >= 3 ? 2 : 1);
/** The least time between two new wishes, and before the first. */
export const WISH_GAP_MS = 7 * 60e3, FIRST_WISH_MS = 90e3;
/** A wish waits this long before the mood starts to dip, then dips a point every MOOD_DIP_MS. */
export const WISH_PATIENCE_MS = 20 * 60e3, MOOD_DIP_MS = 12 * 60e3;
/** Moods never dip below this (a gentle nudge, not a punishment). */
export const MOOD_FLOOR = 40;
/** A wish nobody granted for this long is let go (a small dip, a line in their card). */
export const WISH_LETGO_MS = 4 * 3600e3, LETGO_DIP = 3;
/** With no wish waiting, a mood drifts back to MOOD_START a point every MOOD_DRIFT_MS. */
export const MOOD_DRIFT_MS = 15 * 60e3;
/** Granted: mood up this much. */
export const THANK_MOOD = 15;
/** Moods count at most this much time away (offline) at once. */
export const AWAY_CAP_MS = 60 * 60e3;
/** At most this many households (the town's lots never reach it). */
export const PEOPLE_MAX = 120;

export const peopleOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "people") && propsOpen(s);

/** Lots standing as homes. */
export const homeLots = (s: SaveData): string[] => Object.keys(s.props).filter(k => k.startsWith("g:") && (s.props[k] ?? 0) >= 1 && roleOf(s, k) === "home").sort();

/** A household, drawn from a seed. */
export function newResident(id: number, home: string, seed: number, now: number): Resident {
  const r = seeded(seed);
  const first = Math.floor(r() * FIRST.length), last = Math.floor(r() * LAST.length), trait = Math.floor(r() * TRAITS);
  const elder = r() < 0.2, face = Math.floor(r() * 1e6);
  return { id, home, first, last, face, trait, ...(elder ? { elder: true } : {}), mood: MOOD_START, since: now, hist: [{ k: "move", at: now }] };
}

/** A whole-number hash of a string. */
export function seedOf(k: string): number {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const remember = (r: Resident, m: Memory): void => { r.hist.push(m); if (r.hist.length > 6) r.hist.splice(0, r.hist.length - 6); };

/** New households for new homes, and none left for homes that are gone. Returns the ones who
 *  moved in now, and `first` when the town got its residents all at once (an older town). */
export function syncResidents(s: SaveData, now = Date.now()): { moved: Resident[]; first: boolean } {
  if (!peopleOpen(s)) return { moved: [], first: false };
  const first = !s.people;
  const p = (s.people ??= newPeople(now));
  if (first) p.next = now + FIRST_WISH_MS;
  const homes = homeLots(s), at = new Set(homes);
  const gone = p.list.filter(r => !at.has(r.home)).map(r => r.id);
  if (gone.length) { p.list = p.list.filter(r => at.has(r.home)); p.wishes = p.wishes.filter(w => !gone.includes(w.id)); }
  const have = new Set(p.list.map(r => r.home)), moved: Resident[] = [];
  for (const k of homes) {
    if (have.has(k) || p.list.length >= PEOPLE_MAX) continue;
    const id = p.list.reduce((a, r) => Math.max(a, r.id), -1) + 1;
    const r = newResident(id, k, seedOf(`${k}|${p.seq++}`), now);
    p.list.push(r); moved.push(r);
  }
  return { moved, first };
}

const cell = (k: string): Cell | null => cellOf(k);
// (A wish for something new on a lot only while City Hall allows one more lot, and one more
// of that kind: logic/caps.ts lotRoom and capRoom, the same limits the Build shop keeps.)
const lotsLeft = (s: SaveData): boolean => lotRoom(s) > 0;
const freeNear = (s: SaveData, m: TownModel, c: Cell): string[] => freeLots(s, m).filter(k => { const f = cellOf(k); return !!f && dist(f, c) <= ROLE_RANGE; })
  .sort((a, b) => dist(cellOf(a)!, c) - dist(cellOf(b)!, c) || a.localeCompare(b));
const bizNear = (m: TownModel, c: Cell) => m.biz.filter(b => dist(b.cell, c) <= ROLE_RANGE).sort((a, b) => dist(a.cell, c) - dist(b.cell, c) || BUSINESSES.findIndex(x => x.id === a.id) - BUSINESSES.findIndex(x => x.id === b.id));
const shopNear = (m: TownModel, c: Cell, home: string) => m.shops.some(sh => sh.key !== home && dist(sh.cell, c) <= ROLE_RANGE);
const parkDecoOwned = (s: SaveData) => PARK_DECOS.some(id => id in (s.placed ?? {}));

/** Is the wish granted? */
export function wishDone(s: SaveData, w: Wish): boolean {
  const r = s.people?.list.find(x => x.id === w.id), c = r ? cell(r.home) : null;
  if (!r || !c) return false;
  const m = townModel(s);
  switch (w.kind) {
    case "park": return parkBoost(m, c).parks.length > 0;
    case "shop": return shopNear(m, c, r.home);
    case "grow": return propLevel(s, r.home) >= (w.n ?? 2);
    case "biz": return levelOf(s, w.x ?? "") >= (w.n ?? 1);
    case "neighbors": return homesNear(m, c).length > (w.n ?? 0);
  }
}

/** Can the player grant it right now (else waiting doesn't dip the mood)? */
export function wishDoable(s: SaveData, w: Wish): boolean {
  const r = s.people?.list.find(x => x.id === w.id), c = r ? cell(r.home) : null;
  if (!r || !c) return false;
  const m = townModel(s), room = lotsLeft(s) && freeNear(s, m, c).length > 0;
  switch (w.kind) {
    case "park": return (room && capRoom(s, "park")) || (parkDecoOwned(s) && freeNear(s, m, c).length > 0);
    case "shop": return room && capRoom(s, "shop");
    case "grow": return !propBlock(s, r.home);
    case "biz": return levelOf(s, w.x ?? "") > 0;
    case "neighbors": return room && capRoom(s, "home");
  }
}

/** The wishes this resident could make now, each with how much their personality likes it. */
export function wishOptions(s: SaveData, r: Resident): { w: Omit<Wish, "id" | "at">; like: number }[] {
  const c = cell(r.home);
  if (!c) return [];
  const m = townModel(s), out: { w: Omit<Wish, "id" | "at">; like: number }[] = [];
  const like = (k: WishKind) => LIKES[k][r.trait % TRAITS];
  const room = lotsLeft(s) && freeNear(s, m, c).length > 0;
  if (parkBoost(m, c).parks.length === 0 && ((room && capRoom(s, "park")) || (parkDecoOwned(s) && freeNear(s, m, c).length > 0))) out.push({ w: { kind: "park" }, like: like("park") });
  if (!shopNear(m, c, r.home) && room && capRoom(s, "shop")) out.push({ w: { kind: "shop" }, like: like("shop") });
  if (!propBlock(s, r.home)) out.push({ w: { kind: "grow", x: r.home, n: propLevel(s, r.home) + 1 }, like: like("grow") });
  const b = bizNear(m, c)[0];
  if (b && levelOf(s, b.id) > 0) out.push({ w: { kind: "biz", x: b.id, n: levelOf(s, b.id) + 5 }, like: like("biz") });
  if (room && capRoom(s, "home") && homesNear(m, c).length < 4) out.push({ w: { kind: "neighbors", n: homesNear(m, c).length }, like: like("neighbors") });
  return out;
}

/** A new wish, if one is due (or null). Seeded by the save's draw count. */
export function drawWish(s: SaveData, now = Date.now()): Wish | null {
  const p = s.people;
  if (!p || !peopleOpen(s) || now < p.next || p.wishes.length >= maxWishes(s) || !p.list.length) return null;
  const rnd = seeded(seedOf(`${p.seq}|wish`));
  const free = p.list.filter(r => !p.wishes.some(w => w.id === r.id));
  // (Someone who just had a wish granted rests a while: the next wish is someone else's.)
  const order = free.map(r => ({ r, k: rnd() + (r.hist.some(h => h.k !== "move" && h.k !== "gone" && now - h.at < 30 * 60e3) ? 1 : 0) })).sort((a, b) => a.k - b.k).map(x => x.r);
  for (const r of order) {
    const opts = wishOptions(s, r).filter(o => !p.wishes.some(w => w.kind === o.w.kind && w.x === o.w.x && o.w.kind !== "grow"));
    if (!opts.length) continue;
    const total = opts.reduce((a, o) => a + o.like, 0);
    let x = rnd() * total, pick = opts[opts.length - 1];
    for (const o of opts) { x -= o.like; if (x < 0) { pick = o; break; } }
    p.seq++;
    const w: Wish = { ...pick.w, id: r.id, at: now };
    p.wishes.push(w);
    p.next = now + WISH_GAP_MS;
    return w;
  }
  p.seq++;
  p.next = now + WISH_GAP_MS / 2;
  return null;
}

const clampMood = (n: number) => Math.max(0, Math.min(100, Math.round(n * 10) / 10));
/** Changes a mood (a dip never takes it below MOOD_FLOOR; a gift may take it up to 100). */
export function moodBy(r: Resident, d: number): void { r.mood = d < 0 ? Math.max(Math.min(r.mood, MOOD_FLOOR), clampMood(r.mood + d)) : clampMood(r.mood + d); }

/** Brings moods and wishes up to date: granted wishes turn into a thank-you, waiting ones dip
 *  the mood slowly, old ones are let go, and moods drift home. Returns the wishes granted now. */
export function tickPeople(s: SaveData, now = Date.now()): { granted: Wish[]; letGo: Wish[] } {
  const p = s.people;
  if (!p || !peopleOpen(s)) return { granted: [], letGo: [] };
  const dt = Math.max(0, Math.min(AWAY_CAP_MS, now - (p.tick || now)));
  p.tick = now;
  const granted: Wish[] = [], letGo: Wish[] = [];
  for (const w of p.wishes) if (!w.done && wishDone(s, w)) { w.done = true; granted.push(w); }
  // (Moods move in tenths of a point: a tick every second adds up the same as one an hour.)
  const drift = dt / MOOD_DRIFT_MS;
  for (const r of p.list) {
    const w = p.wishes.find(x => x.id === r.id);
    if (w && !w.done) {
      // (The patience runs out partway through this tick: only the time after it counts.)
      const late = Math.min(dt, now - w.at - WISH_PATIENCE_MS);
      if (late > 0 && wishDoable(s, w)) r.mood = r.mood <= MOOD_FLOOR ? r.mood : Math.max(MOOD_FLOOR, r.mood - late / MOOD_DIP_MS);
    } else if (!w && drift > 0 && r.mood !== MOOD_START) r.mood = r.mood > MOOD_START ? Math.max(MOOD_START, r.mood - drift) : Math.min(MOOD_START, r.mood + drift);
    r.mood = Math.round(r.mood * 1000) / 1000;
  }
  for (const w of [...p.wishes]) {
    if (w.done || now - w.at <= WISH_LETGO_MS) continue;
    const r = p.list.find(x => x.id === w.id);
    if (r) { moodBy(r, -LETGO_DIP); remember(r, { k: "gone", at: now, x: w.kind }); }
    p.wishes.splice(p.wishes.indexOf(w), 1);
    letGo.push(w);
  }
  return { granted, letGo };
}

/** What a thank-you pays: a few crystals and a tip of about three minutes' earnings. */
export const thankCrystals = (w: Pick<Wish, "kind">): number => (w.kind === "park" || w.kind === "shop" || w.kind === "neighbors" ? 4 : 3);
export const thankCash = (s: SaveData, now = Date.now()): number => Math.max(100, Math.round(perSecond(s, now, false) * 180));

/** The thank-you for a granted wish (a tap on their bubble). Returns what it paid, or null. */
export function thank(s: SaveData, id: number, now = Date.now()): { crystals: number; cash: number; mood: number; who: Resident } | null {
  const p = s.people, i = p ? p.wishes.findIndex(w => w.id === id) : -1;
  if (!p || i < 0) return null;
  const w = p.wishes[i];
  if (!w.done && !wishDone(s, w)) return null;
  const r = p.list.find(x => x.id === id);
  if (!r) return null;
  const crystals = thankCrystals(w), cash = thankCash(s, now);
  s.crystals += crystals;
  earn(s, cash);
  moodBy(r, THANK_MOOD);
  remember(r, { k: w.kind as MemoryKind, at: now, ...(w.x && w.kind === "biz" ? { x: w.x } : {}) });
  p.wishes.splice(i, 1);
  p.granted++;
  // (A short rest before the next wish: the thank-you is its own moment.)
  p.next = Math.max(p.next, now + WISH_GAP_MS / 2);
  return { crystals, cash, mood: r.mood, who: r };
}

/** Where to go to grant a wish: a lot (with the role to pick on it) or a business. */
export function wishTarget(s: SaveData, w: Wish): { lot?: string; role?: "home" | "park" | "shop"; biz?: string } {
  const r = s.people?.list.find(x => x.id === w.id), c = r ? cell(r.home) : null;
  if (!r || !c) return {};
  if (w.kind === "grow") return { lot: r.home };
  if (w.kind === "biz") return { biz: w.x };
  const lot = freeNear(s, townModel(s), c)[0];
  return lot ? { lot, role: w.kind === "park" ? "park" : w.kind === "shop" ? "shop" : "home" } : {};
}

/** A household's names and face. */
export function residentName(r: Resident): { first: string; last: string; female: boolean } {
  const [first, g] = FIRST[r.first % FIRST.length];
  return { first, last: LAST[r.last % LAST.length], female: g === "f" };
}
export function residentFace(r: Resident): string {
  const f = FIRST[r.first % FIRST.length][1] === "f";
  const list = r.elder ? (f ? FACES_OLD_F : FACES_OLD_M) : f ? FACES_F : FACES_M;
  return list[r.face % list.length];
}
/** Their street address: the street's index (logic/purpose.ts STREETS) and the number. */
export const residentAddress = (r: Resident): { street: number; n: number } => lotAddress(r.home);

/** The wish of this resident, if any. */
export const wishOf = (s: SaveData, id: number): Wish | undefined => s.people?.wishes.find(w => w.id === id);
/** Residents by id. */
export const residentById = (s: SaveData, id: number): Resident | undefined => s.people?.list.find(r => r.id === id);
/** The resident living on this lot. */
export const residentAt = (s: SaveData, home: string): Resident | undefined => s.people?.list.find(r => r.home === home);
/** Everyone, happiest first (the town card). */
export const residents = (s: SaveData): Resident[] => [...(s.people?.list ?? [])];
/** The town's people as `PeopleState` (a fresh one before the first). */
export const peopleOf = (s: SaveData): PeopleState => s.people ?? newPeople();
