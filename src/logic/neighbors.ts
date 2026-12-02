// Neighbor bonuses: where a town business stands next to homes, parks and other shops
// changes what it earns a little. Cozy places (the Coffee Cart, the Flower Kiosk, the Cloud
// Bakery) earn more with homes next door, and more again the bigger those homes grow; busy
// shops (the Pizza Place, the Cloud Hotel, the Sky Mall) like other open businesses round
// them; noisy places (the Sky Cinema, the Airship Port, the Starlight Stage, the Space Port)
// earn a little less with homes next door; and every business likes a park beside it.
// Which homes the player grows is their choice: a bigger home beside the café helps it, a
// bigger one beside the cinema doesn't. Pure, so the cards and the tests can both use it.
import { HAS_CITY } from "../edition";
import { BUSINESSES } from "../data/tycoon";
import { CELLS, NEIGH, NEIGH_PARK, PARKS, PLAZA, cellXZ } from "../render3d/townplan";
import type { SaveData } from "./save";
import { levelOf, townHomes } from "./tycoon";
import { quietStreets } from "./choices";
import { bizCustomers } from "./lotroles";

export type NeighborStyle = "cozy" | "shop" | "noisy";
/** Each town business's style (the others have no neighbor rules). */
export const NEIGHBOR_STYLE: Record<string, NeighborStyle> = {
  coffee: "cozy", flowers: "cozy", bakery: "cozy",
  pizza: "shop", hotel: "shop", mall: "shop",
  cinema: "noisy", airport: "noisy", casino: "noisy", spaceport: "noisy",
};
/** A cozy business: this much for each home next door, and this much more for each level the
 *  home has grown past Little homes; at most COZY_CAP in all. */
export const COZY_HOME = 0.03, COZY_LEVEL = 0.01, COZY_CAP = 0.15;
/** A busy shop: this much for each open business next door, at most SHOP_CAP. */
export const SHOP_NEXT = 0.02, SHOP_CAP = 0.08;
/** A noisy business: this much less for each home next door, at most NOISE_CAP less. */
export const NOISE_HOME = 0.03, NOISE_CAP = 0.06;
/** Any business with a park next door. */
export const PARK_NEXT = 0.04;

const key = (c: readonly [number, number]) => `${c[0]},${c[1]}`;
const parks = new Set([...PARKS.map(key), ...NEIGH_PARK]);
/** The order the neighborhood's homes are built in: nearest the plaza first (as the town draws them). */
const homeOrder = new Map<string, number>();
{
  const mid = cellXZ(PLAZA);
  NEIGH.filter(c => !NEIGH_PARK.has(key(c)))
    .map(c => ({ c, d: Math.hypot(cellXZ(c).x - mid.x, cellXZ(c).z - mid.z) }))
    .sort((a, b) => a.d - b.d)
    .forEach((o, i) => homeOrder.set(key(o.c), i));
}
const nextTo = (a: readonly [number, number], b: readonly [number, number]) =>
  (a[0] !== b[0] || a[1] !== b[1]) && Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;

/** The town block a business stands on (the first businesses stand in the town, in order). */
export const bizCell = (id: string): [number, number] | undefined => {
  const i = BUSINESSES.findIndex(b => b.id === id);
  return i >= 0 && i < CELLS.length && !BUSINESSES[i].land ? CELLS[i] : undefined;
};
/** The home's key in the save's properties ("t:x,z"). */
export const homeKey = (c: readonly [number, number]) => `t:${c[0]},${c[1]}`;
/** Whether the home on this neighborhood block stands yet, and its level (0: not built). */
export function homeLevel(s: SaveData, c: readonly [number, number], bump = "", homes = townHomes(s)): number {
  const k = key(c), at = homeOrder.get(k);
  if (at === undefined) return 0;
  const lv = s.props[homeKey(c)], up = bump === homeKey(c) ? 1 : 0;
  if (lv !== undefined) return Math.max(1, Math.min(5, lv + up));
  return at < homes ? 1 + up : 0;
}

export interface NeighborPart {
  /** What it is: homes next door (cozy or noise), a park, busy shops, or the customers from
   *  the homes built on lots within reach (logic/lotroles.ts). */
  kind: "homes" | "noise" | "park" | "shops" | "customers";
  /** How many of them. */
  n: number;
  /** What it adds (negative: takes off). */
  pct: number;
}
export interface NeighborView { total: number; parts: NeighborPart[] }

/** What a business's neighbors add to its earnings (0.06 = +6%), and why. (`bump`: a home's
 *  key, counted one level bigger: what growing it would do.) */
export function neighborView(s: SaveData, id: string, bump = ""): NeighborView {
  const cell = bizCell(id), style = NEIGHBOR_STYLE[id];
  const out: NeighborView = { total: 0, parts: [] };
  if (!HAS_CITY) return out;
  // (Homes built on lots within reach are customers of any business standing on a block.)
  const cu = bizCustomers(s, id);
  if (cu.pct > 0) out.parts.push({ kind: "customers", n: cu.homes.length, pct: cu.pct });
  if (!cell || !style) { out.total = out.parts.reduce((a, p) => a + p.pct, 0); return out; }
  const around: [number, number][] = [];
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) around.push([cell[0] + dx, cell[1] + dz]);
  const built = townHomes(s), homes = around.map(c => homeLevel(s, c, bump, built)).filter(l => l > 0);
  const quiet = quietStreets(s);
  if (style === "cozy" && homes.length) {
    const pct = Math.min(COZY_CAP * (quiet ? 2 : 1), homes.reduce((a, l) => a + COZY_HOME + COZY_LEVEL * (l - 1), 0) * (quiet ? 2 : 1));
    out.parts.push({ kind: "homes", n: homes.length, pct });
  }
  if (style === "noisy" && homes.length && !quiet) out.parts.push({ kind: "noise", n: homes.length, pct: -Math.min(NOISE_CAP, homes.length * NOISE_HOME) });
  if (style === "shop") {
    const open = around.filter(c => CELLS.some((x, i) => x[0] === c[0] && x[1] === c[1] && levelOf(s, BUSINESSES[i].id) > 0)).length;
    if (open) out.parts.push({ kind: "shops", n: open, pct: Math.min(SHOP_CAP, open * SHOP_NEXT) });
  }
  const park = around.filter(c => parks.has(key(c))).length;
  if (park) out.parts.push({ kind: "park", n: park, pct: PARK_NEXT });
  out.total = out.parts.reduce((a, p) => a + p.pct, 0);
  return out;
}

/** What a business's neighbors multiply its earnings by. */
export const neighborMult = (s: SaveData, id: string): number => 1 + neighborView(s, id).total;

/** The town businesses next door to a home (by its "t:x,z" key), with what growing the home
 *  one level would make it (a cozy one gains; a noisy one already counts the home). */
export function homeNeighbors(s: SaveData, propKey: string): { id: string; style: NeighborStyle; now: number; next: number }[] {
  const m = /^t:(-?\d+),(-?\d+)$/.exec(propKey);
  if (!HAS_CITY || !m) return [];
  const c: [number, number] = [Number(m[1]), Number(m[2])];
  const out: { id: string; style: NeighborStyle; now: number; next: number }[] = [];
  CELLS.forEach((bc, i) => {
    const b = BUSINESSES[i];
    if (!b || b.land || !nextTo(bc, c) || !NEIGHBOR_STYLE[b.id]) return;
    const now = neighborView(s, b.id).total, next = homeLevel(s, c) >= 5 ? now : neighborView(s, b.id, propKey).total;
    out.push({ id: b.id, style: NEIGHBOR_STYLE[b.id], now, next });
  });
  return out;
}
