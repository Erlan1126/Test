// What goes on a city lot, and what every building does for the town around it.
//
// An empty lot of the city grid ("g:x,z") can take one of three roles:
//   Homes   people move in: they are the customers of the businesses within ROLE_RANGE
//           blocks (those earn more), and they pay rent once the homes grow.
//   Park    a park, a plaza or a playground: the homes within range pay more rent, and the
//           happier town gets its visitors a little more often.
//   Shop    a shop, an office or a workshop: a small business of its own that adds to
//           earnings, at full strength only with enough homes (customers) within range.
// A lot built before roles existed has no role saved: it is Homes, so no save loses anything.
//
// The town's own buildings have a job too: its parks (the town's, the neighborhoods' and the
// city grid's) make the homes round them pay more rent, and each quarter's landmark helps its
// quarter (logic/purpose.ts says it in words, for the cards).
//
// Everything follows from where a block stands (render3d/townplan.ts, citydistricts.ts: plain
// numbers, no three.js), so it's pure, and the cards, the needs and the tests all share it.
import { HAS_CITY } from "../edition";
import { BUSINESSES } from "../data/tycoon";
import { LAND } from "../data/land";
import { CELLS, NEIGH, NEIGH_PARK, PARKS, cityLand } from "../render3d/townplan";
import { LANDMARK_HALL, artsCells, districtAt, districtOf, isGridPark, landmarkCells, type CityDistrict } from "../render3d/citydistricts";
import type { SaveData } from "./save";
import { cityGrow, hallLevel, levelOf, townHomes } from "./tycoon";
import { landOnSale } from "./land";
import { homeLevel } from "./neighbors";
import { projBoost } from "./dprojects";
import { identityHash, identityModelFx, identityVisitMult, idProjBoost } from "./identity";

export type LotRole = "home" | "park" | "shop";
export const LOT_ROLES: LotRole[] = ["home", "park", "shop"];
/** How far a building reaches (blocks of the street grid, diagonals counted as one). */
export const ROLE_RANGE = 2;
/** Customers: what each lot home in range adds to a business, and per level above Little homes. */
export const CUSTOMER_HOME = 0.03, CUSTOMER_LEVEL = 0.01, CUSTOMER_CAP = 0.12;
/** A park of the player's: how much more rent the homes in range pay, by its level. */
export const PARK_RENT = [0, 0.1, 0.15, 0.2, 0.25, 0.3];
/** The town's own parks: how much more rent the homes in range pay. */
export const CITY_PARK_RENT = 0.05;
/** The most a home's rent can grow from parks. */
export const PARK_CAP = 0.4;
/** A shop on a lot: what it adds to earnings for each level (in rent units: one is what a home
 *  level pays), and how many homes in range it needs to run at full strength. */
export const SHOP_UNITS = 0.7, SHOP_NEED = 3, SHOP_FLOOR = 0.25;
/** A quarter's landmark: what it adds to the homes and shops in its quarter (or, for the
 *  Seafront's and the Arts Quarter's, to the Harbor District's and the Arts Quarter's businesses). */
export const LANDMARK_BOOST = 0.05;
/** Decorations that are parks too (logic/placedecor.ts): the homes round them pay more rent. */
export const PARK_DECOS = ["pocketpark", "fountain", "garden"];
/** Parks make visitors come a little more often: this much shorter a wait for each, at most PARK_VISIT_CAP. */
export const PARK_VISIT = 0.05, PARK_VISIT_CAP = 0.2;

export type Cell = [number, number];
export interface Spot { key: string; cell: Cell; lv: number }
/** `city`: one the town built itself (the player's are a park on a lot, or a park decoration). */
export interface ParkSpot extends Spot { city: boolean; rent: number; deco?: string }
export interface BizSpot { id: string; cell: Cell; arts: boolean }
/** The town as the lots see it. */
export interface TownModel {
  grid: Cell[];
  hall: number;
  /** Lived-in homes: the neighborhoods' ("t:") and the lots' ("g:", role Homes). */
  homes: Spot[];
  parks: ParkSpot[];
  /** The player's shops on lots. */
  shops: Spot[];
  /** Open businesses that stand on a block: the town's and the Arts Quarter's. */
  biz: BizSpot[];
  /** Quarters whose landmark is up. */
  landmarks: Set<CityDistrict>;
  /** Grid blocks that are the Arts Quarter's own (never a lot). */
  arts: Set<string>;
  /** What each quarter's district projects add to its lot homes' rent and its shops (logic/dprojects.ts). */
  proj?: Partial<Record<CityDistrict, { home: number; shop: number }>>;
  /** What the town's identity adds (logic/identity.ts): homes' rent, parks, shops, landmarks. */
  idfx?: { home: number; park: number; shop: number; landmark: number; proj: Record<string, number> };
}

const ck = (c: readonly [number, number]) => `${c[0]},${c[1]}`;
export const cellOf = (key: string): Cell | null => {
  const m = /^[a-z]:(-?\d+),(-?\d+)$/.exec(key);
  return m ? [Number(m[1]), Number(m[2])] : null;
};
export const dist = (a: readonly [number, number], b: readonly [number, number]): number => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const near = (a: Cell, b: Cell, r = ROLE_RANGE) => dist(a, b) <= r && (a[0] !== b[0] || a[1] !== b[1]);

/** A lot's role ("home" when none was chosen: every lot built before roles). */
export const roleOf = (s: Pick<SaveData, "lotRoles">, key: string): LotRole => (key.startsWith("g:") ? s.lotRoles?.[key] ?? "home" : "home");

/** The city grid's blocks for this save, as the town draws them. */
export function gridOf(s: SaveData): Cell[] {
  if (!HAS_CITY) return [];
  const bought = s.land.map(id => LAND.findIndex(l => l.id === id)).filter(k => k >= 0);
  const sale = landOnSale(s), si = sale ? LAND.findIndex(l => l.id === sale.id) : -1;
  return cityLand(bought, cityGrow(s), si >= 0 && !s.land.includes(sale!.id) ? [si] : []).grid;
}

const ARTS_BIZ = BUSINESSES.map((b, i) => (b.quarter === "arts" ? i : -1)).filter(i => i >= 0);

// (A cheap fingerprint of everything the model depends on, so it's worked out again only
// when something changed: the multiplier asks for it many times a second.)
const keyHash = new Map<string, number>();
const hk = (k: string) => { let h = keyHash.get(k); if (h === undefined) { h = 0; for (let i = 0; i < k.length; i++) h = (Math.imul(h, 31) + k.charCodeAt(i)) | 0; keyHash.set(k, h); } return h; };
const ROLE_N: Record<string, number> = { home: 1, park: 2, shop: 3 };
/** (Numbers only, no strings: it's asked for many times a second.) */
function fingerprint(s: SaveData): number {
  let h = (s.chapters?.done ?? 0) * 7919 + (s.tycoon.tips >= 3 ? 1 : 0), floors = 0, open = 0;
  const lv = s.tycoon.levels;
  for (const k in lv) { const v = lv[k]; floors += v; if (v > 0) open = (open + hk(k)) | 0; }
  h = (Math.imul(h, 31) + floors) | 0;
  h = (Math.imul(h, 31) + open) | 0;
  for (const id of s.land) h = (Math.imul(h, 31) + hk(id)) | 0;
  for (const k in s.props) h = (h + Math.imul(hk(k), s.props[k] + 7)) | 0;
  if (s.lotRoles) for (const k in s.lotRoles) h = (h + Math.imul(hk(k), (ROLE_N[s.lotRoles[k]] ?? 0) + 101)) | 0;
  if (s.dproj) for (const k in s.dproj) h = (h + Math.imul(hk(k), s.dproj[k] + 13)) | 0;
  h = (Math.imul(h, 31) + identityHash(s)) | 0;
  const pl = s.placed as Record<string, string> | undefined;
  if (pl) for (const k in pl) h = (h + Math.imul(hk(k), pl[k] ? hk(pl[k]) | 1 : 3)) | 0;
  return h;
}
const cache = new WeakMap<SaveData, { fp: number; m: TownModel; units?: number; biz?: Map<string, number> }>();

/** The town as the lots see it (worked out again only when something changed). */
export function townModel(s: SaveData): TownModel { return entry(s).m; }
function entry(s: SaveData): { fp: number; m: TownModel; units?: number; biz?: Map<string, number> } {
  const fp = fingerprint(s), hit = cache.get(s);
  if (hit && hit.fp === fp) return hit;
  const e = { fp, m: buildModel(s) };
  cache.set(s, e);
  return e;
}

function buildModel(s: SaveData): TownModel {
  const grid = gridOf(s), hall = hallLevel(s);
  const m: TownModel = { grid, hall, homes: [], parks: [], shops: [], biz: [], landmarks: new Set(), arts: new Set() };
  if (!HAS_CITY) return m;
  m.idfx = identityModelFx(s);
  if (s.dproj) { m.proj = {}; for (const q of ["grove", "seafront", "midtown", "arts"] as CityDistrict[]) { const b = m.idfx ? idProjBoost(s.dproj, q, m.idfx.proj) : projBoost(s.dproj, q); if (b.home || b.shop) m.proj[q] = b; } }
  const placedAt = new Set(Object.values(s.placed ?? {}).filter(Boolean));
  const decoAt = new Map(Object.entries(s.placed ?? {}).filter(([, at]) => at).map(([id, at]) => [at, id]));
  // The neighborhoods' homes.
  const built = townHomes(s);
  for (const c of NEIGH) {
    if (NEIGH_PARK.has(ck(c))) continue;
    const lv = homeLevel(s, c, "", built);
    if (lv > 0) m.homes.push({ key: `t:${ck(c)}`, cell: [c[0], c[1]], lv });
  }
  // The town's parks.
  for (const c of PARKS) m.parks.push({ key: `p:${ck(c)}`, cell: [c[0], c[1]], lv: 1, city: true, rent: CITY_PARK_RENT });
  for (const k of NEIGH_PARK) { const [x, z] = k.split(",").map(Number); m.parks.push({ key: `t:${k}`, cell: [x, z], lv: 1, city: true, rent: CITY_PARK_RENT }); }
  // The grid: its parks, its landmarks, the Arts Quarter's blocks and the player's lots.
  const lms = landmarkCells(grid, hall);
  for (const d of lms.values()) m.landmarks.add(d);
  if (hall >= LANDMARK_HALL.seafront && grid.some(c => districtOf(c[0], c[1]) === "seafront")) m.landmarks.add("seafront");
  const ac = artsCells(grid, hall, (gx, gz) => (s.props[`g:${gx},${gz}`] ?? 0) < 1 && !placedAt.has(`g:${gx},${gz}`), ARTS_BIZ.length);
  if (ac.tower) m.arts.add(ck(ac.tower));
  ac.biz.forEach((c, q) => { m.arts.add(ck(c)); const id = BUSINESSES[ARTS_BIZ[q]].id; if (levelOf(s, id) > 0) m.biz.push({ id, cell: c, arts: true }); });
  if (ac.opera) { m.arts.add(ck(ac.opera)); if (hall >= LANDMARK_HALL.arts) m.landmarks.add("arts"); }
  for (const c of grid) {
    const key = `g:${ck(c)}`;
    if (isGridPark(c[0], c[1])) { if (!lms.has(ck(c))) m.parks.push({ key, cell: c, lv: 1, city: true, rent: CITY_PARK_RENT }); continue; }
    if (m.arts.has(ck(c))) continue;
    const lv = Math.max(0, Math.min(5, s.props[key] ?? 0));
    if (placedAt.has(key)) { const id = decoAt.get(key); if (id && PARK_DECOS.includes(id)) m.parks.push({ key, cell: c, lv: 1, city: false, rent: CITY_PARK_RENT, deco: id }); continue; }
    if (lv < 1) continue;
    const role = roleOf(s, key);
    if (role === "park") m.parks.push({ key, cell: c, lv, city: false, rent: PARK_RENT[lv] * (1 + (m.idfx?.park ?? 0)) });
    else if (role === "shop") m.shops.push({ key, cell: c, lv });
    else m.homes.push({ key, cell: c, lv });
  }
  // The town's businesses on their blocks.
  CELLS.forEach((c, i) => { const b = BUSINESSES[i]; if (b && !b.land && !b.quarter && levelOf(s, b.id) > 0) m.biz.push({ id: b.id, cell: [c[0], c[1]], arts: false }); });
  return m;
}

/** The quarter a block of the grid is in now ("" for the old town or a quarter not open yet). */
export const quarterAt = (m: TownModel, c: Cell): CityDistrict | "" => (m.grid.some(g => g[0] === c[0] && g[1] === c[1]) ? districtAt(c[0], c[1], m.hall) : "");
/** What a quarter's landmark adds to a home or shop on this block (0: none). */
export function landmarkBoost(m: TownModel, c: Cell): number {
  const q = quarterAt(m, c);
  return (q === "grove" || q === "midtown") && m.landmarks.has(q) ? LANDMARK_BOOST + (m.idfx?.landmark ?? 0) : 0;
}

/** What the district projects of the block's quarter add to a lot home's rent or a lot shop. */
export function projectBoost(m: TownModel, c: Cell, role: "home" | "shop"): number {
  if (!m.proj) return 0;
  const q = quarterAt(m, c);
  return q ? m.proj[q]?.[role] ?? 0 : 0;
}

/** How much more rent the parks in range make a home pay (0.15 = +15%), and which parks. */
export function parkBoost(m: TownModel, c: Cell, extra?: ParkSpot): { pct: number; parks: ParkSpot[] } {
  const parks = [...m.parks, ...(extra ? [extra] : [])].filter(p => near(p.cell, c));
  return { pct: Math.min(PARK_CAP * (1 + (m.idfx?.park ?? 0)), parks.reduce((a, p) => a + p.rent, 0)), parks };
}
/** Homes in range of a block (not counting one on it). */
export const homesNear = (m: TownModel, c: Cell, extra?: Spot): Spot[] => [...m.homes, ...(extra ? [extra] : [])].filter(h => near(h.cell, c));
/** How strong a shop on this block runs (SHOP_FLOOR with no homes in range, 1 with SHOP_NEED). */
export const shopStrength = (homes: number): number => SHOP_FLOOR + (1 - SHOP_FLOOR) * Math.min(1, homes / SHOP_NEED);

/** What the lot homes (and, for the Arts Quarter's, every home) in range add to a business. */
export function customerBoost(m: TownModel, b: BizSpot, extra?: Spot): { pct: number; homes: Spot[] } {
  const homes = homesNear(m, b.cell, extra).filter(h => b.arts || h.key.startsWith("g:"));
  return { pct: Math.min(CUSTOMER_CAP, homes.reduce((a, h) => a + CUSTOMER_HOME + CUSTOMER_LEVEL * (h.lv - 1), 0)), homes };
}

/** A home's rent, in units (one unit: one level above Little homes, PROP_BONUS of earnings). */
export function homeUnits(m: TownModel, h: Spot, lv = h.lv): number {
  return Math.max(0, lv - 1) * (1 + parkBoost(m, h.cell).pct) * (1 + landmarkBoost(m, h.cell)) * (1 + projectBoost(m, h.cell, "home")) * (h.key.startsWith("g:") ? 1 + (m.idfx?.home ?? 0) : 1);
}
/** A shop's earnings, in the same units. */
export function shopUnits(m: TownModel, sh: Spot, lv = sh.lv): number {
  return SHOP_UNITS * lv * shopStrength(homesNear(m, sh.cell).length) * (1 + landmarkBoost(m, sh.cell)) * (1 + projectBoost(m, sh.cell, "shop")) * (1 + (m.idfx?.shop ?? 0));
}

/** Every rent unit in the city: what the properties make every business earn (the multiplier
 *  is 1 + PROP_BONUS × this). Without lots, parks or shops it's the old sum: every level above 1. */
export function rentUnits(s: SaveData): number {
  if (!HAS_CITY) { let plain = 0; for (const k in s.props) plain += Math.max(0, Math.min(5, s.props[k]) - 1); return plain; }
  const e = entry(s);
  return (e.units ??= unitsNow(s, e.m));
}
function unitsNow(s: SaveData, m: TownModel): number {
  let n = 0;
  for (const k in s.props) if (!/^[tg]:/.test(k)) n += Math.max(0, Math.min(5, s.props[k]) - 1);
  for (const h of m.homes) n += homeUnits(m, h);
  for (const sh of m.shops) n += shopUnits(m, sh);
  // (A lot built where the grid no longer has a block, or under a decoration: its plain levels.)
  const seen = new Set([...m.homes, ...m.shops, ...m.parks].map(x => x.key));
  for (const k in s.props) if (/^[tg]:/.test(k) && !seen.has(k)) n += Math.max(0, Math.min(5, s.props[k]) - 1);
  return n;
}

/** The units this property pays now (or at level `lv`). */
export function unitsOf(s: SaveData, key: string, lv?: number): number {
  const l = lv ?? Math.max(0, Math.min(5, s.props[key] ?? (key.startsWith("g:") ? 0 : 1)));
  if (!HAS_CITY || !/^[tg]:/.test(key)) return Math.max(0, l - 1);
  const m = townModel(s), c = cellOf(key);
  if (!c) return Math.max(0, l - 1);
  const role = roleOf(s, key);
  if (role === "park") return 0;
  if (role === "shop") return l < 1 ? 0 : shopUnits(m, { key, cell: c, lv: l }, l);
  return homeUnits(m, { key, cell: c, lv: l }, l);
}

/** Lot keys of the player's parks standing now. */
export const parksBuilt = (s: SaveData): number => Object.entries(s.lotRoles ?? {}).filter(([k, r]) => r === "park" && (s.props[k] ?? 0) >= 1).length;
/** How much shorter the wait between visitors is (0.9: a tenth shorter), from the player's parks. */
export const visitGapMult = (s: SaveData): number => (1 - Math.min(PARK_VISIT_CAP, PARK_VISIT * parksBuilt(s))) * identityVisitMult(s);

/** The Harbor District's and the Arts Quarter's businesses with their landmark up: what it adds. */
export function landmarkBizMult(s: SaveData, id: string): number {
  if (!HAS_CITY) return 1;
  const b = BUSINESSES.find(x => x.id === id);
  if (!b || (b.land !== "meadow" && b.quarter !== "arts")) return 1;
  const m = townModel(s);
  return (b.land === "meadow" && m.landmarks.has("seafront")) || (b.quarter === "arts" && m.landmarks.has("arts")) ? 1 + LANDMARK_BOOST + (m.idfx?.landmark ?? 0) : 1;
}

/** What the homes in range add to a town or Arts Quarter business (for neighbors.ts). */
const NONE = { pct: 0, homes: [] as Spot[] };
export function bizCustomers(s: SaveData, id: string): { pct: number; homes: Spot[] } {
  if (!HAS_CITY) return NONE;
  const e = entry(s), m = e.m;
  const memo = ((e as { cu?: Map<string, { pct: number; homes: Spot[] }> }).cu ??= new Map());
  let v = memo.get(id);
  if (!v) { const b = m.biz.find(x => x.id === id); v = b ? customerBoost(m, b) : NONE; memo.set(id, v); }
  return v;
}

/** Chooses a lot's role (only for an empty lot, or a lot standing with no role yet). */
export function setRole(s: SaveData, key: string, role: LotRole): boolean {
  if (!key.startsWith("g:") || !LOT_ROLES.includes(role)) return false;
  if ((s.props[key] ?? 0) >= 1 && roleOf(s, key) !== role) return false;
  s.lotRoles ??= {};
  if (role === "home") delete s.lotRoles[key];
  else s.lotRoles[key] = role;
  return true;
}

export function normalizeLotRoles(v: unknown): Record<string, LotRole> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, out: Record<string, LotRole> = {};
  for (const [k, r] of Object.entries(o).slice(0, 400)) if (/^g:-?\d{1,2},-?\d{1,2}$/.test(k) && (r === "park" || r === "shop")) out[k] = r;
  return out;
}
