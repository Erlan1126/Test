// The town's residents and its little moments, as they're saved (logic/residents.ts and
// logic/moments.ts do the rest). Kept apart, with no imports, so the save and the earnings
// can read them without the town's logic.
//
// Residents: one household per home on a lot, with a name, a face and a personality. Now and
// then one of them wishes for something (a park near them, a shop, their home grown). Their
// moods make the town's Happiness (0-100), which adds a little to earnings above 70 (a town cared for), and never
// takes anything away below it.

export type WishKind = "park" | "shop" | "grow" | "biz" | "neighbors";
export const WISH_KINDS: WishKind[] = ["park", "shop", "grow", "biz", "neighbors"];
/** What a resident remembers: a wish granted (by kind), moving in, a found dog, a festival… */
export type MemoryKind = WishKind | "move" | "dog" | "fest" | "fix" | "chat" | "gone";
const MEMORY_KINDS: MemoryKind[] = [...WISH_KINDS, "move", "dog", "fest", "fix", "chat", "gone"];

export interface Memory { k: MemoryKind; at: number; x?: string }
export interface Resident {
  id: number;
  /** Their home's lot key. */
  home: string;
  /** Index into the first names, the family names, the faces and the personalities. */
  first: number; last: number; face: number; trait: number;
  /** A grandparent ("Grandma Rosa"). */
  elder?: boolean;
  /** 0-100. */
  mood: number;
  since: number;
  hist: Memory[];
}
export interface Wish {
  /** The resident's id. */
  id: number;
  kind: WishKind;
  /** biz: the business; grow: the home. */
  x?: string;
  /** grow/biz: the level wished for; neighbors: homes nearby when wished. */
  n?: number;
  at: number;
  /** Granted, waiting for the thank-you tap. */
  done?: boolean;
}
export interface PeopleState {
  list: Resident[];
  wishes: Wish[];
  /** No new wish before this (ms). */
  next: number;
  /** Draws so far (the seed of the next name or wish). */
  seq: number;
  /** When moods were last brought up to date (ms). */
  tick: number;
  /** Wishes granted, ever. */
  granted: number;
}
export interface MomentSave {
  /** Minutes of calm play counted so far (ms), and the count the next moment waits for. */
  play: number;
  next: number;
  /** Moments started so far (each one's seed). */
  n: number;
  done: number;
  /** The last one's kind (the next is another). */
  last?: string;
}

export const newPeople = (now = 0): PeopleState => ({ list: [], wishes: [], next: now, seq: 0, tick: now, granted: 0 });
export const newMoments = (): MomentSave => ({ play: 0, next: 0, n: 0, done: 0 });

export const MOOD_MIN = 0, MOOD_MAX = 100;
/** A new resident's mood, and the town's typical Happiness. */
export const MOOD_START = 70;
/** The most Happiness adds to earnings (at 100); half of it at 85, nothing at 70 (a typical town) or below. */
export const HAPPY_MAX = 0.05;
export const HAPPY_FROM = 70;

/** The town's Happiness: the residents' moods on average (null with nobody living there yet). */
export function happiness(p: PeopleState | undefined): number | null {
  if (!p || !p.list.length) return null;
  return Math.round(p.list.reduce((a, r) => a + r.mood, 0) / p.list.length);
}
/** What Happiness adds to earnings (0.02 = +2%). */
export const happyBonus = (h: number | null): number => (h === null || h <= HAPPY_FROM ? 0 : (HAPPY_MAX * (Math.min(100, h) - HAPPY_FROM)) / (100 - HAPPY_FROM));
export const happyMult = (s: { people?: PeopleState }): number => 1 + happyBonus(happiness(s.people));
/** A happy town gets its visitors (VIPs, critics) a little more often: the wait between them
 *  this much shorter, up to HAPPY_VISIT at 100 (nothing at HAPPY_FROM or below). */
export const HAPPY_VISIT = 0.15;
export const happyVisitMult = (s: { people?: PeopleState }): number => 1 - (HAPPY_VISIT * happyBonus(happiness(s.people))) / HAPPY_MAX;

const num = (x: unknown, lo = 0, hi = Number.MAX_SAFE_INTEGER) => (typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : lo);
const int = (x: unknown, lo = 0, hi = 1e9) => Math.floor(num(x, lo, hi));
const obj = (x: unknown) => (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
const KEY = /^g:-?\d{1,2},-?\d{1,2}$/;

export function normalizePeople(v: unknown): PeopleState | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = obj(v), seen = new Set<string>(), ids = new Set<number>();
  const list = (Array.isArray(o.list) ? o.list : []).slice(0, 120).flatMap(x => {
    const r = obj(x);
    if (typeof r.home !== "string" || !KEY.test(r.home) || seen.has(r.home)) return [];
    const id = int(r.id);
    if (ids.has(id)) return [];
    seen.add(r.home); ids.add(id);
    const hist = (Array.isArray(r.hist) ? r.hist : []).slice(-6).flatMap(y => {
      const m = obj(y);
      if (!MEMORY_KINDS.includes(m.k as MemoryKind)) return [];
      return [{ k: m.k as MemoryKind, at: num(m.at), ...(typeof m.x === "string" && m.x.length <= 24 ? { x: m.x } : {}) }];
    });
    return [{ id, home: r.home, first: int(r.first, 0, 999), last: int(r.last, 0, 999), face: int(r.face, 0, 1e9), trait: int(r.trait, 0, 99), ...(r.elder === true ? { elder: true } : {}), mood: Math.round(num(r.mood ?? MOOD_START, MOOD_MIN, MOOD_MAX) * 1000) / 1000, since: num(r.since), hist }];
  });
  const wishes = (Array.isArray(o.wishes) ? o.wishes : []).slice(0, 3).flatMap(x => {
    const w = obj(x), id = int(w.id);
    if (!ids.has(id) || !WISH_KINDS.includes(w.kind as WishKind)) return [];
    return [{ id, kind: w.kind as WishKind, ...(typeof w.x === "string" && w.x.length <= 24 ? { x: w.x } : {}), ...(w.n !== undefined ? { n: int(w.n, 0, 999) } : {}), at: num(w.at), ...(w.done === true ? { done: true } : {}) }];
  }).filter((w, i, a) => a.findIndex(z => z.id === w.id) === i);
  return { list, wishes, next: num(o.next), seq: int(o.seq), tick: num(o.tick), granted: int(o.granted) };
}

export function normalizeMoments(v: unknown): MomentSave | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = obj(v);
  return { play: num(o.play), next: num(o.next), n: int(o.n), done: int(o.done), ...(typeof o.last === "string" && /^[a-z]{1,12}$/.test(o.last) ? { last: o.last } : {}) };
}
