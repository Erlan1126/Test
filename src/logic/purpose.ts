// What every building is for, in numbers: what each role would do on an empty lot (the lot
// chooser), what a building does now (its card), what it boosts (the lines drawn when it's
// placed) and what the town needs next (the Needs chip). Pure: the UI turns it into words.
import { HAS_CITY } from "../edition";
import { BUSINESSES } from "../data/tycoon";
import { PROP_BONUS, PROP_PEOPLE } from "../data/props";
import type { CityDistrict } from "../render3d/citydistricts";
import type { SaveData } from "./save";
import { hallLevel, perSecond } from "./tycoon";
import { isLot, lotsAllowed, lotsBuilt, lotsFor, propLevel, propsOpen } from "./props";
import { placedOn } from "./placedecor";
import { capHallNeed, capRoom } from "./caps";
import { gateOpen } from "./gates";
import {
  CUSTOMER_CAP, PARK_CAP, PARK_RENT, SHOP_NEED, cellOf, customerBoost, dist, homesNear, landmarkBoost, parkBoost, quarterAt, roleOf,
  rentUnits, shopStrength, shopUnits, townModel, ROLE_RANGE, type Cell, type LotRole, type Spot, type TownModel,
} from "./lotroles";

/** What a share of earnings ("units" of rent) is worth a second now. */
export function unitsCash(s: SaveData, units: number, now = Date.now()): number {
  return (perSecond(s, now, false) * PROP_BONUS * units) / (1 + PROP_BONUS * rentUnits(s));
}

/** Is the lot chooser open (City Hall level 2, and the first lot already built as homes)? */
export const rolesOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "roles") && Object.entries(s.props).some(([k, l]) => isLot(k) && l >= 1);

/** A business boosted, and by how much more. */
export interface BizGain { id: string; pct: number }
/** A home whose rent a park raises. */
export interface HomeGain { key: string; pct: number }
export interface RolePreview {
  role: LotRole;
  /** Homes: the businesses whose customers these would be. Park: none. */
  biz: BizGain[];
  /** Homes: the player's shops these would bring closer to full strength. */
  shops: { key: string; from: number; to: number }[];
  /** Park: the homes in range and how much more rent each would pay. */
  homes: HomeGain[];
  /** Park: the average rent boost on those homes. */
  rentPct: number;
  /** What it adds a second, about (shops; parks' extra rent; 0 for homes, which pay rent as they grow). */
  cash: number;
  /** Shop: the homes in range now, and how many more it needs. */
  have: number;
  need: number;
  /** Homes: people moving in. */
  people: number;
}

const spotAt = (key: string, lv = 1): Spot | null => { const c = cellOf(key); return c ? { key, cell: c, lv } : null; };

/** What each role would do on this empty lot. */
export function lotPreview(s: SaveData, key: string, now = Date.now()): Record<LotRole, RolePreview> {
  const m = townModel(s), me = spotAt(key)!, blank = (role: LotRole): RolePreview => ({ role, biz: [], shops: [], homes: [], rentPct: 0, cash: 0, have: 0, need: 0, people: 0 });
  const out = { home: blank("home"), park: blank("park"), shop: blank("shop") };
  if (!me) return out;
  // Homes: customers for the businesses in range, and for the player's shops.
  for (const b of m.biz) {
    if (dist(b.cell, me.cell) > ROLE_RANGE) continue;
    const now0 = customerBoost(m, b).pct, then = customerBoost(m, b, me).pct;
    if (then - now0 > 1e-4) out.home.biz.push({ id: b.id, pct: then - now0 });
  }
  for (const sh of m.shops) {
    if (dist(sh.cell, me.cell) > ROLE_RANGE || sh.key === key) continue;
    const n = homesNear(m, sh.cell).length;
    if (n < SHOP_NEED) out.home.shops.push({ key: sh.key, from: shopStrength(n), to: shopStrength(n + 1) });
  }
  out.home.people = PROP_PEOPLE[1];
  // Park: more rent from the homes in range.
  const park = { key, cell: me.cell, lv: 1, city: false, rent: PARK_RENT[1] * (1 + (m.idfx?.park ?? 0)) };
  let extra = 0;
  for (const h of m.homes) {
    if (dist(h.cell, me.cell) > ROLE_RANGE) continue;
    const a = parkBoost(m, h.cell).pct, b = parkBoost(m, h.cell, park).pct;
    out.park.homes.push({ key: h.key, pct: b - a });
    extra += Math.max(0, h.lv - 1) * (b - a) * (1 + landmarkBoost(m, h.cell));
  }
  out.park.rentPct = out.park.homes.length ? out.park.homes.reduce((a, h) => a + h.pct, 0) / out.park.homes.length : PARK_RENT[1];
  out.park.cash = unitsCash(s, extra, now);
  // Shop: what it would earn, and the customers it has.
  const have = homesNear(m, me.cell).length;
  out.shop.have = have;
  out.shop.need = Math.max(0, SHOP_NEED - have);
  out.shop.cash = unitsCash(s, shopUnits(m, me, 1), now);
  return out;
}

/** What a built lot or a home does now (its card). */
export interface BuildingPurpose {
  role: LotRole;
  people: number;
  /** Homes: where its people shop (and what they add there). */
  biz: BizGain[];
  /** Homes: the parks that raise its rent, and by how much. */
  parkPct: number; parks: number;
  /** Park: the homes in range and how much more rent they pay. */
  homes: number; rentPct: number;
  /** What it pays or earns a second. */
  cash: number;
  /** Shop: homes in range, how many more it needs, how strong it runs (0-1). */
  have: number; need: number; strength: number;
  /** A quarter's landmark helping it (0: none). */
  landmark: number; quarter: CityDistrict | "";
}

export function buildingPurpose(s: SaveData, key: string, now = Date.now()): BuildingPurpose {
  const m = townModel(s), lv = propLevel(s, key), role = roleOf(s, key), c = cellOf(key);
  const out: BuildingPurpose = { role, people: role === "home" ? PROP_PEOPLE[Math.max(0, Math.min(5, lv))] : 0, biz: [], parkPct: 0, parks: 0, homes: 0, rentPct: 0, cash: 0, have: 0, need: 0, strength: 0, landmark: 0, quarter: "" };
  if (!HAS_CITY || !c || !/^[tg]:/.test(key)) return out;
  out.quarter = quarterAt(m, c);
  out.landmark = landmarkBoost(m, c);
  if (role === "park") {
    const me = m.parks.find(p => p.key === key);
    let units = 0;
    for (const h of m.homes) {
      if (!me || dist(h.cell, c) > ROLE_RANGE) continue;
      const others = parkBoost({ ...m, parks: m.parks.filter(p => p !== me) }, h.cell).pct, all = parkBoost(m, h.cell).pct;
      out.homes++;
      out.rentPct += all - others;
      units += Math.max(0, h.lv - 1) * (all - others) * (1 + landmarkBoost(m, h.cell));
    }
    out.rentPct = out.homes ? out.rentPct / out.homes : PARK_RENT[Math.max(1, lv)];
    out.cash = unitsCash(s, units, now);
    return out;
  }
  if (role === "shop") {
    const me = m.shops.find(x => x.key === key) ?? { key, cell: c, lv };
    out.have = homesNear(m, c).length;
    out.need = Math.max(0, SHOP_NEED - out.have);
    out.strength = shopStrength(out.have);
    out.cash = unitsCash(s, shopUnits(m, me), now);
    return out;
  }
  // Homes: the businesses within reach count them as customers (a lot home), and the parks.
  const me = m.homes.find(h => h.key === key);
  if (me) {
    for (const b of m.biz) {
      if (dist(b.cell, c) > ROLE_RANGE || (!b.arts && !key.startsWith("g:"))) continue;
      const all = customerBoost(m, b), without = Math.min(CUSTOMER_CAP, all.homes.filter(h => h.key !== key).reduce((a, h) => a + 0.03 + 0.01 * (h.lv - 1), 0));
      if (all.pct - without > 1e-4) out.biz.push({ id: b.id, pct: all.pct - without });
    }
    const pb = parkBoost(m, c);
    out.parkPct = pb.pct; out.parks = pb.parks.length;
  }
  return out;
}

/** The town's businesses and the player's shops close to a block (for the lines and the needs). */
export function bizNear(m: TownModel, c: Cell): string[] {
  return m.biz.filter(b => dist(b.cell, c) <= ROLE_RANGE).map(b => b.id);
}

/** What a new building boosts, for the lines drawn from it when it's placed: targets are a
 *  business id or a property key, with the "+X%" to show. */
export function placementLinks(s: SaveData, key: string): { target: string; pct: number; kind: "biz" | "home" | "shop" }[] {
  const m = townModel(s), c = cellOf(key), role = roleOf(s, key);
  if (!c) return [];
  if (role === "park") {
    const me = m.parks.find(p => p.key === key);
    return m.homes.filter(h => me && dist(h.cell, c) <= ROLE_RANGE && h.key !== key).map(h => ({ target: h.key, pct: Math.min(PARK_CAP, me!.rent), kind: "home" as const }));
  }
  if (role === "shop") return m.homes.filter(h => dist(h.cell, c) <= ROLE_RANGE).map(h => ({ target: h.key, pct: 0, kind: "home" as const }));
  const p = buildingPurpose(s, key);
  return [
    ...p.biz.map(b => ({ target: b.id, pct: b.pct, kind: "biz" as const })),
    ...m.shops.filter(sh => dist(sh.cell, c) <= ROLE_RANGE).map(sh => ({ target: sh.key, pct: 0, kind: "shop" as const })),
  ];
}

// ---- The town's needs ----

export interface CityNeed {
  kind: "customers" | "shop" | "park";
  /** customers: the business; shop: the shop's lot key; park: the quarter ("" for the edge of town). */
  who: string;
  quarter: CityDistrict | "";
  /** How many more homes it wants (customers, shop). */
  more: number;
  /** The best lot for it, and what to build there. */
  lot: string;
  role: LotRole;
  /** 0 when a lot can be built now, else the City Hall level that opens the next one. */
  hall: number;
}

/** Empty lots of the grid (no building, no decoration, nothing being built), in the order the
 *  city grew (the town shows the first ones for sale). */
export function freeLots(s: SaveData, m = townModel(s)): string[] {
  const building = new Set((s.tycoon.builds ?? []).filter(b => b.kind === "home").map(b => b.id));
  const out: string[] = [];
  for (const c of m.grid) {
    const key = `g:${c[0]},${c[1]}`;
    if (m.arts.has(`${c[0]},${c[1]}`) || (s.props[key] ?? 0) >= 1 || building.has(key) || placedOn(s, key)) continue;
    if (m.parks.some(p => p.key === key)) continue;
    out.push(key);
  }
  return out;
}

/** The City Hall level that lets one more lot be built (0: one can be built now). */
export function nextLotHall(s: SaveData): number {
  const jobs = (s.tycoon.builds ?? []).filter(b => b.kind === "home" && isLot(b.id) && propLevel(s, b.id) === 0).length;
  const used = lotsBuilt(s) + jobs;
  if (used < lotsAllowed(s)) return 0;
  let h = hallLevel(s) + 1;
  while (lotsFor(h) <= used && h < 40) h++;
  return h;
}

/** What the town needs most, best first (empty when nothing). From City Hall level 2. */
export function cityNeeds(s: SaveData): CityNeed[] {
  if (!rolesOpen(s) || !propsOpen(s)) return [];
  const m = townModel(s), free = freeLots(s, m).map(k => ({ k, c: cellOf(k)! })), lotHall = nextLotHall(s);
  if (!free.length) return [];
  // (When City Hall's limit for homes or parks is reached, the need says which level allows one more.)
  const hallFor = (role: "home" | "park") => capRoom(s, role) ? lotHall : Math.max(lotHall, capHallNeed(s, role));
  const hall = hallFor("home"), parkHall = hallFor("park");
  const out: (CityNeed & { score: number })[] = [];
  const closest = (c: Cell) => free.filter(f => dist(f.c, c) <= ROLE_RANGE).sort((a, b) => dist(a.c, c) - dist(b.c, c) || a.k.localeCompare(b.k))[0];
  // The player's shops short of customers.
  for (const sh of m.shops) {
    const n = homesNear(m, sh.cell).length;
    if (n >= SHOP_NEED) continue;
    const f = closest(sh.cell);
    if (f) out.push({ kind: "shop", who: sh.key, quarter: quarterAt(m, sh.cell), more: SHOP_NEED - n, lot: f.k, role: "home", hall, score: 3 + (SHOP_NEED - n) });
  }
  // Businesses that could have more customers: the richest first.
  const rank = (id: string) => BUSINESSES.findIndex(b => b.id === id);
  for (const b of m.biz) {
    const cu = customerBoost(m, b);
    if (cu.pct >= CUSTOMER_CAP - 1e-6 || cu.homes.length >= 2) continue;
    const f = closest(b.cell);
    if (f) out.push({ kind: "customers", who: b.id, quarter: quarterAt(m, b.cell), more: 2 - cu.homes.length, lot: f.k, role: "home", hall, score: 2 + rank(b.id) * 0.01 });
  }
  // Homes with no park: the lot with the most of them in range.
  const lonely = m.homes.filter(h => h.key.startsWith("g:") && parkBoost(m, h.cell).pct === 0);
  if (lonely.length) {
    let best: { k: string; c: Cell } | null = null, bn = 0;
    for (const f of free) { const n = lonely.filter(h => dist(h.cell, f.c) <= ROLE_RANGE).length; if (n > bn) { bn = n; best = f; } }
    if (best) out.push({ kind: "park", who: "", quarter: quarterAt(m, lonely[0].cell), more: bn, lot: best.k, role: "park", hall: parkHall, score: 1 + bn * 0.5 });
  }
  return out.sort((a, b) => b.score - a.score).map(({ score: _s, ...n }) => n);
}

/** A lot's street address, for its card ("Maple Street 12"): the street's index and the number. */
export function lotAddress(key: string): { street: number; n: number } {
  let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { street: h % 10, n: 1 + (h % 40) };
}
export const STREETS = ["Maple", "Oak", "Cedar", "Willow", "Harbor", "Sunset", "Cloud", "Rose", "Birch", "Lake"];

/** Whether a property key is the player's own lot standing as a park or a shop. */
export const roleBuilt = (s: SaveData, key: string): LotRole | "" => (isLot(key) && propLevel(s, key) >= 1 ? roleOf(s, key) : "");
