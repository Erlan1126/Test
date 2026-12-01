// Every building has a job: what goes on a lot (homes, a park or a shop), what it does for
// the town round it, the town's needs, and old saves keeping everything they had.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { multiplier } from "../src/logic/tycoon";
import { PROP_BONUS } from "../src/data/props";
import { lotsFor } from "../src/logic/props";
import { CELLS } from "../src/render3d/townplan";
import { BUSINESSES } from "../src/data/tycoon";
import {
  CITY_PARK_RENT, PARK_RENT, SHOP_FLOOR, SHOP_NEED, cellOf, dist, gridOf, homesNear, normalizeLotRoles, parkBoost, rentUnits, roleOf,
  setRole, shopStrength, townModel, visitGapMult,
} from "../src/logic/lotroles";
import { buildingPurpose, cityNeeds, freeLots, lotPreview, rolesOpen } from "../src/logic/purpose";
import { neighborView } from "../src/logic/neighbors";
import { parkHomes } from "../src/data/chapters";
import { gateOpen } from "../src/logic/gates";

const T0 = 1_800_000_000_000;
/** A city at City Hall level `hall` with its grid grown out (every business open, managed). */
function city(hall = 3): SaveData {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 10;
  for (const b of BUSINESSES.slice(0, 6)) { s.tycoon.levels[b.id] = 80; s.tycoon.managers.push(b.id); }
  return s;
}
/** An empty grid lot with `n` other empty lots within reach (for homes round it). */
function lotWithRoom(s: SaveData, n = 3): { lot: string; round: string[] } {
  const free = freeLots(s);
  for (const k of free) {
    const c = cellOf(k)!, round = free.filter(o => o !== k && dist(cellOf(o)!, c) <= 1);
    if (round.length >= n) return { lot: k, round: round.slice(0, n) };
  }
  throw new Error("no room");
}

describe("lots built before roles", () => {
  it("are homes, keep their level, and earn at least what they did", () => {
    const s = city(4);
    const lots = freeLots(s).slice(0, 4);
    lots.forEach((k, i) => { s.props[k] = 2 + i; });
    s.props["t:2,0"] = 3;
    const plain = Object.values(s.props).reduce((a, l) => a + Math.max(0, l - 1), 0);
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.lotRoles).toBeUndefined();
    for (const k of lots) { expect(roleOf(back, k)).toBe("home"); expect(back.props[k]).toBe(s.props[k]); }
    // (Parks only ever add to a home's rent: nothing earns less than before.)
    expect(rentUnits(back)).toBeGreaterThanOrEqual(plain);
    const old = 1 + PROP_BONUS * plain, now = 1 + PROP_BONUS * rentUnits(back);
    expect(now).toBeGreaterThanOrEqual(old);
  });
  it("keep only valid roles in a save, homes never stored", () => {
    expect(normalizeLotRoles({ "g:1,2": "park", "g:3,4": "shop", "g:5,6": "home", "t:1,1": "park", "g:7,8": "castle", bad: "shop" })).toEqual({ "g:1,2": "park", "g:3,4": "shop" });
    const s = city();
    s.lotRoles = { "g:9,9": "park" };
    expect(normalize(JSON.parse(JSON.stringify(s))).lotRoles).toEqual({ "g:9,9": "park" });
    expect(normalize({}).lotRoles).toBeUndefined();
  });
});

describe("choosing what goes on a lot", () => {
  it("is set on an empty lot, and a built lot keeps its role", () => {
    const s = city();
    const k = freeLots(s)[0];
    expect(setRole(s, k, "park")).toBe(true);
    expect(roleOf(s, k)).toBe("park");
    s.props[k] = 1;
    expect(setRole(s, k, "shop")).toBe(false);
    expect(roleOf(s, k)).toBe("park");
    expect(setRole(s, "t:2,0", "shop")).toBe(false);
  });
  it("opens at City Hall level 2, after the first lot is built as homes (a calm start)", () => {
    const s = city(1);
    expect(gateOpen(s, "roles")).toBe(false);
    expect(rolesOpen(s)).toBe(false);
    const s2 = city(2);
    expect(rolesOpen(s2)).toBe(false);
    s2.props[freeLots(s2)[0]] = 1;
    expect(rolesOpen(s2)).toBe(true);
    expect(cityNeeds(city(1))).toEqual([]);
  });
  it("gives fewer lots each City Hall level than before", () => {
    for (const h of [1, 3, 7, 11]) expect(lotsFor(h)).toBeLessThanOrEqual(1 + 2 * h);
    expect(lotsFor(7)).toBeLessThan(1 + 2 * 7);
  });
});

describe("what each role does", () => {
  it("a park makes the homes round it pay more rent", () => {
    const s = city(), { lot, round } = lotWithRoom(s);
    round.forEach(k => { s.props[k] = 3; });
    const before = rentUnits(s), m0 = multiplier(s, T0, false);
    const pv = lotPreview(s, lot);
    expect(pv.park.homes.length).toBeGreaterThanOrEqual(3);
    expect(pv.park.cash).toBeGreaterThan(0);
    setRole(s, lot, "park"); s.props[lot] = 1;
    expect(rentUnits(s)).toBeGreaterThan(before);
    expect(multiplier(s, T0, false)).toBeGreaterThan(m0);
    const m = townModel(s);
    for (const k of round) expect(parkBoost(m, cellOf(k)!).pct).toBeGreaterThanOrEqual(PARK_RENT[1]);
    const card = buildingPurpose(s, lot);
    expect(card.homes).toBeGreaterThanOrEqual(3);
    expect(card.rentPct).toBeCloseTo(PARK_RENT[1], 6);
    // (Parks make visitors come a little more often.)
    expect(visitGapMult(s)).toBeLessThan(1);
  });
  it("a shop earns on its own, at full strength only with homes in reach", () => {
    const s = city(), { lot, round } = lotWithRoom(s, SHOP_NEED);
    expect(shopStrength(0)).toBe(SHOP_FLOOR);
    expect(shopStrength(SHOP_NEED)).toBe(1);
    setRole(s, lot, "shop"); s.props[lot] = 1;
    const alone = buildingPurpose(s, lot);
    expect(alone.cash).toBeGreaterThan(0);
    const near = homesNear(townModel(s), cellOf(lot)!).length;
    expect(alone.need).toBe(Math.max(0, SHOP_NEED - near));
    round.forEach(k => { s.props[k] = 1; });
    const full = buildingPurpose(s, lot);
    expect(full.need).toBe(0);
    expect(full.strength).toBe(1);
    expect(full.cash).toBeGreaterThan(alone.cash);
  });
  it("homes on a lot are customers of the businesses within reach", () => {
    const s = city(3), grid = gridOf(s);
    // A free lot near one of the town's open businesses.
    const open = CELLS.slice(0, 6);
    const lot = freeLots(s).find(k => open.some(c => dist(c, cellOf(k)!) <= 2));
    expect(lot).toBeTruthy();
    const pv = lotPreview(s, lot!);
    expect(pv.home.biz.length).toBeGreaterThan(0);
    const id = pv.home.biz[0].id, before = neighborView(s, id).total;
    s.props[lot!] = 1;
    expect(neighborView(s, id).total).toBeGreaterThan(before);
    expect(neighborView(s, id).parts.some(p => p.kind === "customers")).toBe(true);
    expect(buildingPurpose(s, lot!).biz.map(b => b.id)).toContain(id);
    expect(grid.length).toBeGreaterThan(10);
  });
  it("the town's own parks and park decorations count as parks", () => {
    const s = city(3), m = townModel(s);
    expect(m.parks.some(p => p.city)).toBe(true);
    expect(m.parks.every(p => !p.city || p.rent === CITY_PARK_RENT)).toBe(true);
    const { lot, round } = lotWithRoom(s);
    round.forEach(k => { s.props[k] = 1; });
    s.placed = { pocketpark: lot };
    expect(parkHomes(s)).toBeGreaterThanOrEqual(3);
  });
});

describe("the town's needs", () => {
  it("ask for homes round a shop short of customers, at the best lot", () => {
    const s = city(3), m = townModel(s);
    // (A lot out of reach of the neighborhoods' homes, with room round it.)
    const lot = freeLots(s).find(k => homesNear(m, cellOf(k)!).length === 0 && freeLots(s).some(o => o !== k && dist(cellOf(o)!, cellOf(k)!) <= 1))!;
    expect(lot).toBeTruthy();
    s.props[freeLots(s).slice(-1)[0]] = 1;
    setRole(s, lot, "shop"); s.props[lot] = 1;
    const n = cityNeeds(s)[0];
    expect(n.kind).toBe("shop");
    expect(n.who).toBe(lot);
    expect(n.role).toBe("home");
    expect(dist(cellOf(n.lot)!, cellOf(lot)!)).toBeLessThanOrEqual(2);
    expect(freeLots(s)).toContain(n.lot);
  });
  it("ask for a park for homes with none", () => {
    const s = city(3);
    // (Homes far from any park: lots on the grid's edge, away from the town's parks.)
    const m = townModel(s);
    const lonely = freeLots(s).filter(k => parkBoost(m, cellOf(k)!).pct === 0).slice(0, 3);
    lonely.forEach(k => { s.props[k] = 2; });
    const needs = cityNeeds(s);
    if (lonely.length) expect(needs.some(n => n.kind === "park" && n.role === "park")).toBe(true);
  });
});
