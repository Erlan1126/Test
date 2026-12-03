// District projects in the town: which quarters can fund them now, where each one stands (one
// of its quarter's parks: the town draws it there, render3d/projmodels.ts), what the next level
// would add, and buying it. The numbers are logic/dprojects.ts's.
import { HAS_CITY } from "../edition";
import type { CityDistrict } from "../render3d/citydistricts";
import { districtAt, isGridPark, landmarkCells } from "../render3d/citydistricts";
import type { SaveData } from "./save";
import { gateOpen } from "./gates";
import { perSecond } from "./tycoon";
import { gridOf, quarterAt, townModel, homeUnits, shopUnits, type Cell } from "./lotroles";
import { unitsCash } from "./purpose";
import { PROJ_EFFECT, PROJ_KINDS, PROJ_MAX, PROJ_QUARTERS, projId, projLevel, projPrice, type ProjKind } from "./dprojects";

export const projectsOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "projects");

/** Each open quarter's parks a project can stand in (not a landmark's), in the order the city grew. */
export function projectParks(s: SaveData): Map<CityDistrict, Cell[]> {
  const out = new Map<CityDistrict, Cell[]>();
  if (!HAS_CITY) return out;
  const grid = gridOf(s), hall = townModel(s).hall;
  // (Both ways the town may place the Seafront's landmark: on its shore, or on one of its parks.)
  const lm = new Set([...landmarkCells(grid, hall).keys(), ...landmarkCells(grid, hall, true).keys()]);
  for (const c of grid) {
    if (!isGridPark(c[0], c[1]) || lm.has(`${c[0]},${c[1]}`)) continue;
    const q = districtAt(c[0], c[1], hall);
    if (!q) continue;
    if (!out.has(q)) out.set(q, []);
    out.get(q)!.push([c[0], c[1]]);
  }
  return out;
}

/** Where the town draws the projects funded so far: park block "x,z" → ["tram:2", ...]. A
 *  quarter's projects stand together round one square, on the first of its parks. */
export function projectCells(s: SaveData): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!s.dproj) return out;
  const parks = projectParks(s);
  for (const q of PROJ_QUARTERS) {
    const c = parks.get(q)?.[0];
    if (!c) continue;
    for (const k of PROJ_KINDS) {
      const lv = projLevel(s.dproj, q, k);
      if (lv) (out[`${c[0]},${c[1]}`] ??= []).push(`${k}:${lv}`);
    }
  }
  return out;
}

/** The quarter a park block's projects belong to ("" when none stand there). */
export function projectQuarterAt(s: SaveData, cell: Cell): CityDistrict | "" {
  const q = quarterAt(townModel(s), cell);
  return q && projectCells(s)[`${cell[0]},${cell[1]}`] ? q : "";
}

/** One project's next level, as the Build sheet and the cards show it. */
export interface ProjOffer {
  q: CityDistrict;
  kind: ProjKind;
  /** The level it is now (0: not funded yet). */
  lv: number;
  price: number;
  /** Lot homes and lot shops in the quarter now (what it boosts). */
  homes: number;
  shops: number;
  /** About what the next level adds a second, now. */
  cash: number;
}

/** What the lots of a quarter are: its homes and shops on the grid. */
function quarterLots(s: SaveData, q: CityDistrict) {
  const m = townModel(s);
  const inQ = (c: Cell) => quarterAt(m, c) === q;
  return { m, homes: m.homes.filter(h => h.key.startsWith("g:") && inQ(h.cell)), shops: m.shops.filter(x => inQ(x.cell)) };
}

/** Every project of every quarter that can be funded now (open quarters with a park for it), cheapest first. */
export function projectOffers(s: SaveData, now = Date.now()): ProjOffer[] {
  if (!projectsOpen(s)) return [];
  const parks = projectParks(s), out: ProjOffer[] = [];
  for (const q of PROJ_QUARTERS) {
    if (!parks.get(q)?.length) continue;
    const { m, homes, shops } = quarterLots(s, q);
    for (const kind of PROJ_KINDS) {
      const lv = projLevel(s.dproj, q, kind);
      if (lv >= PROJ_MAX) continue;
      const e = PROJ_EFFECT[kind];
      // (The next level's share: rent units × its step over what's there now.)
      const cur = { home: 0, shop: 0 };
      for (const k of PROJ_KINDS) { const l = projLevel(s.dproj, q, k); cur.home += PROJ_EFFECT[k].home * l; cur.shop += PROJ_EFFECT[k].shop * l; }
      let units = 0;
      for (const h of homes) units += (homeUnits(m, h) / (1 + cur.home)) * e.home;
      for (const x of shops) units += (shopUnits(m, x) / (1 + cur.shop)) * e.shop;
      out.push({ q, kind, lv, price: projPrice(s.dproj, q, kind), homes: homes.length, shops: shops.length, cash: unitsCash(s, units, now) });
    }
  }
  return out.sort((a, b) => a.price - b.price);
}

/** The cheapest few worth showing: ones with something in their quarter to boost first. */
export function projectPicks(s: SaveData, n = 3, now = Date.now()): ProjOffer[] {
  const all = projectOffers(s, now);
  const useful = all.filter(o => o.cash > 0);
  return [...useful, ...all.filter(o => o.cash <= 0)].slice(0, n);
}

/** Funds a project's next level. */
export function buyProject(s: SaveData, q: CityDistrict, kind: ProjKind, now = Date.now()): "ok" | "closed" | "max" | "short" {
  const o = projectOffers(s, now).find(x => x.q === q && x.kind === kind);
  if (!o) return projectsOpen(s) && projLevel(s.dproj, q, kind) >= PROJ_MAX ? "max" : "closed";
  if (s.tycoon.coins < o.price) return "short";
  s.tycoon.coins -= o.price;
  s.dproj ??= {};
  s.dproj[projId(q, kind)] = o.lv + 1;
  return "ok";
}

/** Minutes of earnings a project costs now (for "worth it" checks and the sheet). */
export const projectMinutes = (s: SaveData, o: ProjOffer, now = Date.now()): number => o.price / Math.max(1e-9, perSecond(s, now, false)) / 60;
