// The City Album: one place for everything there is to collect in the city, page by page.
//   Buildings   every design of every building level (the collection book, logic/collection.ts)
//   Businesses  every kind of business ever opened (town and districts)
//   Landmarks   every kind of building and place found by tapping it (the old city album,
//               data/sights.ts)
//   Districts   every district ever bought (data/land.ts)
//   Postcards   a postcard of each district and each quarter's landmark, sent the moment it
//               opens, in the sky of that moment (a sunny day, rain, snow, sunset or night);
//               tapping a landmark later under another sky adds that view too
//   Rare finds  golden customers, the seasonal decorations and the rare skies on postcards
// Every page pays once when it's complete. What was collected stays through a New Era (the
// businesses and districts are "ever opened"), and older saves start the album from what they
// already have.
import type { SaveData } from "./save";
import { BUSINESSES } from "../data/tycoon";
import { LAND, type LandId } from "../data/land";
import { ALBUM_KINDS } from "../data/sights";
import { bookCount, bookReady, BOOK_CRYSTALS, BOOK_SIZE, claimBook } from "./collection";
import { LANDMARK_HALL, type CityDistrict } from "../render3d/citydistricts";

export type AlbumPageId = "buildings" | "biz" | "sights" | "dist" | "cards" | "rare";
export const PAGE_IDS: AlbumPageId[] = ["buildings", "biz", "sights", "dist", "cards", "rare"];

/** The sky a postcard was sent under (rarest last). */
export type CardSky = "day" | "rain" | "sunset" | "night" | "snow";
export const SKIES: CardSky[] = ["day", "rain", "sunset", "night", "snow"];
/** How rare each sky is: 1 common, 2 rare, 3 very rare. */
export const SKY_RARITY: Record<CardSky, number> = { day: 1, rain: 2, sunset: 2, night: 2, snow: 3 };

export interface CityAlbumState {
  /** Every business ever opened (ids). */
  biz: string[];
  /** Every district ever bought. */
  dist: LandId[];
  /** Postcards: subject → the skies collected for it (the first one is the one it came with). */
  cards: Record<string, CardSky[]>;
  /** Pages whose reward has been paid. */
  paid: AlbumPageId[];
  /** How much each page held when it was last looked at (anything past it is "New!"). */
  seen: Partial<Record<AlbumPageId, number>>;
}

/** What each page pays when it's complete (the Buildings book keeps its own: 60 💎, and 15 for each row). */
export const PAGE_CRYSTALS: Record<AlbumPageId, number> = { buildings: BOOK_CRYSTALS, biz: 150, sights: 50, dist: 100, cards: 80, rare: 120 };

// ---------- Postcards ----------
export interface CardSubject { id: string; icon: string; name: string; caption: string; unlocked: (s: SaveData) => boolean; sights: string[] }
const hall = (s: SaveData) => 1 + Math.max(0, s.chapters?.done ?? 0);
const DISTRICT_SIGHTS: Record<LandId, string[]> = {
  meadow: ["th-marina", "th-market", "th-lighthouse"], lakeside: ["th-lake", "th-wheel"], hills: ["th-fountain", "th-plaza"],
  resort: ["th-hotel", "th-pool", "th-cabanas", "th-palms", "th-lagoon", "th-beach"], canal: ["th-clocktower", "th-canal", "th-gate"],
  cloud: ["th-palace", "th-skygarden"], crystal: ["th-spire"], orbit: ["th-rocket", "th-dish"],
};
const CAPTIONS: Record<LandId, string> = {
  meadow: "Greetings from the Harbor! Boats bobbing, gulls calling, fish on ice.",
  lakeside: "Greetings from Garden Hills! Swans on the lake, the big wheel turning.",
  hills: "Greetings from Downtown! Towers all round the fountain square.",
  resort: "Greetings from the Beach Resort! Sun, sand and a pool with a slide.",
  canal: "Greetings from the Canal Quarter! Gondolas under the old bridges.",
  cloud: "Greetings from the Cloud Kingdom! A golden palace above the clouds.",
  crystal: "Greetings from Crystal Spire! The towers glow all night long.",
  orbit: "Greetings from Orbit Station! Next stop: the stars.",
};
const QUARTERS: { q: CityDistrict; icon: string; name: string; caption: string; sights: string[] }[] = [
  { q: "grove", icon: "🕰️", name: "Maple Grove clock tower", caption: "Greetings from Maple Grove! The clock tower chimes over the gardens.", sights: ["th-grove"] },
  { q: "seafront", icon: "🗼", name: "The Seafront", caption: "Greetings from the Seafront! Palms, awnings and the sea breeze.", sights: ["th-seafront", "th-seawheel"] },
  { q: "midtown", icon: "🏟️", name: "Midtown stadium", caption: "Greetings from Midtown! Floodlights on for the big match.", sights: ["th-midtown"] },
  { q: "arts", icon: "🎭", name: "Arts Quarter opera house", caption: "Greetings from the Arts Quarter! Murals, string lights and a night at the opera.", sights: ["th-arts"] },
];
export const CARD_SUBJECTS: CardSubject[] = [
  ...LAND.map(l => ({ id: `d:${l.id}`, icon: l.icon, name: l.name, caption: CAPTIONS[l.id], sights: DISTRICT_SIGHTS[l.id], unlocked: (s: SaveData) => s.land.includes(l.id) || !!s.calbum?.dist.includes(l.id) })),
  ...QUARTERS.map(x => ({ id: `q:${x.q}`, icon: x.icon, name: x.name, caption: x.caption, sights: x.sights, unlocked: (s: SaveData) => hall(s) >= LANDMARK_HALL[x.q] })),
];
const SUBJECT_IDS = CARD_SUBJECTS.map(c => c.id);

/** The sky right now, for a postcard: the weather first (snow and rain show on the card), then
 *  the hour (sunset from 17 to 19, night from 20 to 5). */
export function skyNow(weather: string, hour: number): CardSky {
  if (weather === "snow") return "snow";
  if (weather === "rain" || weather === "storm") return "rain";
  if (hour >= 17 && hour < 20) return "sunset";
  if (hour >= 20 || hour < 6) return "night";
  return "day";
}

// ---------- Rare finds ----------
export interface RareFind { id: string; icon: string; name: string; got: (s: SaveData) => boolean }
const golden = (n: number) => (s: SaveData) => (s.tycoon.goldenAll ?? 0) >= n;
const anySky = (k: CardSky) => (s: SaveData) => Object.values(s.calbum?.cards ?? {}).some(v => v.includes(k));
export const RARE_FINDS: RareFind[] = [
  { id: "gold1", icon: "🌟", name: "First golden customer", got: golden(1) },
  { id: "gold25", icon: "🌟", name: "25 golden customers", got: golden(25) },
  { id: "gold100", icon: "🌟", name: "100 golden customers", got: golden(100) },
  { id: "gold500", icon: "👑", name: "500 golden customers", got: golden(500) },
  { id: "bigtree", icon: "🎄", name: "Giant holiday tree", got: s => s.decor.includes("bigtree") },
  { id: "blossomarch", icon: "🌸", name: "Blossom arch", got: s => s.decor.includes("blossomarch") },
  { id: "bandstand", icon: "🎺", name: "Summer bandstand", got: s => s.decor.includes("bandstand") },
  { id: "giantpumpkin", icon: "🎃", name: "Giant pumpkin", got: s => s.decor.includes("giantpumpkin") },
  { id: "sky-rain", icon: "🌧️", name: "A rainy postcard", got: anySky("rain") },
  { id: "sky-sunset", icon: "🌇", name: "A sunset postcard", got: anySky("sunset") },
  { id: "sky-night", icon: "🌙", name: "A night postcard", got: anySky("night") },
  { id: "sky-snow", icon: "❄️", name: "A snowy postcard", got: anySky("snow") },
];

// ---------- Landmarks (the tapped sights) ----------
/** Sights that stand in for each other: the Seafront has either a lighthouse or, when its shore
 *  is taken, a big wheel. Either one fills its place in the album. */
const SIGHT_ALT: Record<string, string> = { "th-seawheel": "th-seafront" };
/** Landmarks added to the album after it first came out (an album finished before them had
 *  been paid in full: see the migration in albumState). */
export const SIGHTS_LATER = ["th-grove", "th-seafront", "th-midtown"];
export const SIGHT_SLOTS: string[] = [...ALBUM_KINDS, ...SIGHTS_LATER.filter(k => !ALBUM_KINDS.includes(k))];
/** The place in the album a tapped sight fills ("" for none). */
export const sightSlot = (kind: string): string => { const k = SIGHT_ALT[kind] ?? kind; return SIGHT_SLOTS.includes(k) ? k : ""; };
/** The sight found for a place in the album (its stand-in, if that's the one found), or "". */
export const sightFound = (s: SaveData, slot: string): string => (s.album.includes(slot) ? slot : Object.entries(SIGHT_ALT).find(([a, b]) => b === slot && s.album.includes(a))?.[0] ?? "");
const sightsHave = (s: SaveData) => SIGHT_SLOTS.filter(k => sightFound(s, k)).length;

// ---------- The state ----------
export const newCityAlbum = (): CityAlbumState => ({ biz: [], dist: [], cards: {}, paid: [], seen: {} });

/** The album, made the first time it's needed: an older save starts with the businesses and
 *  districts it has now, and an old album finished in full counts as paid (it paid out then). */
export function albumState(s: SaveData): CityAlbumState {
  if (s.calbum) return s.calbum;
  const a = newCityAlbum();
  a.biz = BUSINESSES.filter(b => (s.tycoon.levels[b.id] ?? 0) > 0).map(b => b.id);
  a.dist = [...s.land];
  if (ALBUM_KINDS.length && ALBUM_KINDS.every(k => s.album.includes(k))) a.paid.push("sights");
  if (s.collection.paid.includes(0)) a.paid.push("buildings");
  s.calbum = a;
  return a;
}

/** Adds what's open now (businesses, districts) to the album. With `cards` (the album is
 *  open: City Hall level 3), returns the postcards due (subjects unlocked without one yet). */
export function syncAlbum(s: SaveData, cards: boolean): string[] {
  const a = albumState(s);
  for (const b of BUSINESSES) if ((s.tycoon.levels[b.id] ?? 0) > 0 && !a.biz.includes(b.id)) a.biz.push(b.id);
  for (const l of s.land) if (!a.dist.includes(l)) a.dist.push(l);
  return cards ? CARD_SUBJECTS.filter(c => !a.cards[c.id] && c.unlocked(s)).map(c => c.id) : [];
}

/** Adds a postcard (or another sky's view of one). Returns whether it's new. */
export function addCard(s: SaveData, subject: string, sky: CardSky): boolean {
  if (!SUBJECT_IDS.includes(subject) || !SKIES.includes(sky)) return false;
  const a = albumState(s), have = a.cards[subject] ?? [];
  if (have.includes(sky)) return false;
  a.cards[subject] = [...have, sky];
  return true;
}

/** The postcard subject a tapped sight belongs to (only once that subject's card is in). */
export function cardForSight(s: SaveData, kind: string): string {
  const c = CARD_SUBJECTS.find(x => x.sights.includes(kind));
  return c && albumState(s).cards[c.id] ? c.id : "";
}

export interface AlbumPage { id: AlbumPageId; have: number; total: number; ready: boolean; paid: boolean; crystals: number; isNew: boolean }

/** How much a page holds (what "New!" counts: for postcards, every view). */
function pageCount(s: SaveData, id: AlbumPageId): [have: number, total: number, count: number] {
  const a = albumState(s);
  switch (id) {
    case "buildings": return [bookCount(s), BOOK_SIZE, bookCount(s)];
    case "biz": { const n = BUSINESSES.filter(b => a.biz.includes(b.id)).length; return [n, BUSINESSES.length, n]; }
    case "sights": { const n = sightsHave(s); return [n, SIGHT_SLOTS.length, n]; }
    case "dist": { const n = LAND.filter(l => a.dist.includes(l.id)).length; return [n, LAND.length, n]; }
    case "cards": { const n = SUBJECT_IDS.filter(k => a.cards[k]?.length).length; return [n, SUBJECT_IDS.length, Object.values(a.cards).reduce((x, v) => x + v.length, 0)]; }
    case "rare": { const n = RARE_FINDS.filter(r => r.got(s)).length; return [n, RARE_FINDS.length, n]; }
  }
}

export function albumPage(s: SaveData, id: AlbumPageId): AlbumPage {
  const a = albumState(s), [have, total, count] = pageCount(s, id);
  // (The Buildings book pays for its rows too: those show on its own page.)
  const paid = id === "buildings" ? s.collection.paid.includes(0) : a.paid.includes(id);
  const ready = id === "buildings" ? bookReady(s).length > 0 : have >= total && !paid;
  return { id, have, total, ready, paid, crystals: PAGE_CRYSTALS[id], isNew: count > (a.seen[id] ?? 0) };
}
export const albumPages = (s: SaveData, open: boolean): AlbumPage[] => (open ? PAGE_IDS : (["buildings"] as AlbumPageId[])).map(id => albumPage(s, id));

/** Pays a finished page (once). Returns the crystals, or 0. */
export function claimPage(s: SaveData, id: AlbumPageId): number {
  if (id === "buildings") return claimBook(s, 0);
  const p = albumPage(s, id);
  if (!p.ready) return 0;
  albumState(s).paid.push(id);
  s.crystals += p.crystals;
  return p.crystals;
}

/** The page has been looked at: what's on it now is no longer new. */
export function markSeen(s: SaveData, id: AlbumPageId): void {
  albumState(s).seen[id] = pageCount(s, id)[2];
}

/** Something in the album to claim or to see (for the dots). */
export const albumNews = (s: SaveData, open: boolean): boolean => albumPages(s, open).some(p => p.ready || (p.isNew && p.id !== "buildings"));

export function normalizeCityAlbum(v: unknown): CityAlbumState | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const list = <T extends string>(x: unknown, ok: readonly string[]): T[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is T => typeof y === "string" && ok.includes(y)))] : []);
  const cards: Record<string, CardSky[]> = {};
  if (o.cards && typeof o.cards === "object") for (const [k, x] of Object.entries(o.cards as Record<string, unknown>)) {
    const skies = list<CardSky>(x, SKIES);
    if (SUBJECT_IDS.includes(k) && skies.length) cards[k] = skies;
  }
  const seen: Partial<Record<AlbumPageId, number>> = {};
  if (o.seen && typeof o.seen === "object") for (const [k, x] of Object.entries(o.seen as Record<string, unknown>)) {
    if ((PAGE_IDS as string[]).includes(k) && typeof x === "number" && Number.isFinite(x)) seen[k as AlbumPageId] = Math.max(0, Math.min(999, Math.floor(x)));
  }
  return { biz: list(o.biz, BUSINESSES.map(b => b.id)), dist: list(o.dist, LAND.map(l => l.id)), cards, paid: list(o.paid, PAGE_IDS), seen };
}
