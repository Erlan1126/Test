// District projects (the mid-game's money sink) and the daily town request: what they cost
// and do, where they stand, old saves without them, and a request a day that can always be done.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { BUSINESSES } from "../src/data/tycoon";
import { multiplier, newEra, perSecond } from "../src/logic/tycoon";
import { cellOf, quarterAt, rentUnits, setRole, townModel } from "../src/logic/lotroles";
import { freeLots } from "../src/logic/purpose";
import { districtAt, isGridPark } from "../src/render3d/citydistricts";
import { PROJ_LEVEL_MULT, PROJ_MAX, normalizeProj, projBoost, projPrice } from "../src/logic/dprojects";
import { buyProject, projectCells, projectOffers, projectParks, projectsOpen } from "../src/logic/dprojtown";
import { claimRequest, drawRequest, normalizeTownRequest, requestDone, requestHave, requestOptions, requestToday } from "../src/logic/townrequest";
import { dayKey } from "../src/logic/rules";

const T0 = 1_800_000_000_000, DAY = 864e5;
function city(hall = 5): SaveData {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 10;
  for (const b of BUSINESSES.slice(0, 6)) { s.tycoon.levels[b.id] = 80; s.tycoon.managers.push(b.id); }
  return s;
}
/** Builds `n` lots of a role in a quarter (grown to `lv`). */
function build(s: SaveData, q: string, role: "home" | "shop", n: number, lv = 3): string[] {
  const m = townModel(s), keys = freeLots(s).filter(k => quarterAt(m, cellOf(k)!) === q).slice(0, n);
  for (const k of keys) { setRole(s, k, role); s.props[k] = lv; }
  return keys;
}

describe("district projects", () => {
  it("open at City Hall level 4, in the quarters that have a park for them", () => {
    expect(projectsOpen(city(3))).toBe(false);
    expect(projectOffers(city(3))).toEqual([]);
    const s = city(5), offers = projectOffers(s);
    expect(projectsOpen(s)).toBe(true);
    expect(offers.length).toBeGreaterThan(0);
    const parks = projectParks(s);
    for (const o of offers) expect(parks.get(o.q)?.length).toBeGreaterThan(0);
    // (Cheapest first.)
    for (let i = 1; i < offers.length; i++) expect(offers[i].price).toBeGreaterThanOrEqual(offers[i - 1].price);
  });

  it("cost more at every level and in later quarters, and stop at level 3", () => {
    expect(projPrice({ "grove:tram": 1 }, "grove", "tram")).toBe(projPrice({}, "grove", "tram") * PROJ_LEVEL_MULT);
    expect(projPrice({}, "midtown", "tram")).toBeGreaterThan(projPrice({}, "grove", "tram"));
    expect(projPrice({}, "arts", "tram")).toBeGreaterThan(projPrice({}, "midtown", "school"));
    expect(projPrice({ "grove:tram": PROJ_MAX }, "grove", "tram")).toBe(Infinity);
  });

  it("are bought with cash, one level at a time", () => {
    const s = city(5), o = projectOffers(s)[0];
    s.tycoon.coins = o.price - 1;
    expect(buyProject(s, o.q, o.kind, T0)).toBe("short");
    s.tycoon.coins = o.price * 1000;
    const before = s.tycoon.coins;
    expect(buyProject(s, o.q, o.kind, T0)).toBe("ok");
    expect(s.tycoon.coins).toBe(before - o.price);
    expect(s.dproj?.[`${o.q}:${o.kind}`]).toBe(1);
    expect(buyProject(s, o.q, o.kind, T0)).toBe("ok");
    expect(buyProject(s, o.q, o.kind, T0)).toBe("ok");
    expect(buyProject(s, o.q, o.kind, T0)).toBe("max");
    expect(s.dproj?.[`${o.q}:${o.kind}`]).toBe(3);
  });

  it("do what they say: a tram stop raises the quarter's home rent, a market its shops", () => {
    const s = city(5);
    build(s, "grove", "home", 3);
    build(s, "grove", "shop", 1);
    const r0 = rentUnits(s), m0 = multiplier(s, T0, false);
    s.tycoon.coins = 1e15;
    expect(buyProject(s, "grove", "tram", T0)).toBe("ok");
    const r1 = rentUnits(s);
    expect(r1).toBeGreaterThan(r0);
    expect(multiplier(s, T0, false)).toBeGreaterThan(m0);
    expect(projBoost(s.dproj, "grove")).toEqual({ home: 0.1, shop: 0 });
    expect(buyProject(s, "grove", "market", T0)).toBe("ok");
    expect(rentUnits(s)).toBeGreaterThan(r1);
    // (Another quarter's projects leave Maple Grove's homes as they were.)
    expect(projBoost(s.dproj, "midtown")).toEqual({ home: 0, shop: 0 });
  });

  it("say what they'd add now: something once the quarter has homes or shops", () => {
    const s = city(5);
    expect(projectOffers(s).find(o => o.q === "grove" && o.kind === "tram")?.cash).toBe(0);
    build(s, "grove", "home", 3);
    expect(projectOffers(s, T0).find(o => o.q === "grove" && o.kind === "tram")!.cash).toBeGreaterThan(0);
  });

  it("stand in one of their quarter's parks in the town", () => {
    const s = city(5);
    s.tycoon.coins = 1e15;
    const o = projectOffers(s)[0];
    buyProject(s, o.q, o.kind, T0);
    const cells = projectCells(s), keys = Object.keys(cells);
    expect(keys.length).toBe(1);
    const [x, z] = keys[0].split(",").map(Number);
    expect(isGridPark(x, z)).toBe(true);
    expect(districtAt(x, z, 5)).toBe(o.q);
    expect(cells[keys[0]]).toEqual([`${o.kind}:1`]);
  });

  it("are kept in the save; older saves have none, and a New Era starts them over", () => {
    const old = normalize(JSON.parse(JSON.stringify(city(5))));
    expect(old.dproj).toBeUndefined();
    expect(normalize({}).dproj).toBeUndefined();
    expect(normalizeProj({ "grove:tram": 2, "grove:castle": 1, "moon:tram": 1, "seafront:school": 9, "midtown:market": 0, x: "y" })).toEqual({ "grove:tram": 2, "seafront:school": 3 });
    const s = city(5);
    s.dproj = { "grove:tram": 2 };
    expect(normalize(JSON.parse(JSON.stringify(s))).dproj).toEqual({ "grove:tram": 2 });
    s.tycoon.lifetime = 1e30;
    newEra(s, T0);
    expect(s.dproj).toBeUndefined();
  });
});

describe("the daily town request", () => {
  it("opens at City Hall level 3", () => {
    expect(requestToday(city(2), T0)).toBeNull();
    expect(requestToday(city(3), T0)).not.toBeNull();
  });

  it("is the same all day (drawn from the day), and changes from day to day", () => {
    const s = city(5);
    build(s, "grove", "home", 2, 2);
    build(s, "grove", "shop", 1, 2);
    const a = requestToday(s, T0)!;
    expect(a.day).toBe(dayKey(0, T0));
    expect(requestToday(s, T0 + 3600e3)).toBe(a);
    // (A copy of the town draws the same request for the same day.)
    expect(drawRequest(JSON.parse(JSON.stringify(s)), T0)).toEqual(drawRequest(s, T0));
    const kinds = new Set(Array.from({ length: 14 }, (_, d) => drawRequest(s, T0 + d * DAY).kind));
    expect(kinds.size).toBeGreaterThan(1);
  });

  it("only asks for what the town can do now, else something simple", () => {
    // (No homes to upgrade, no lots left under any kind's City Hall limit, no shop to grow: just earn some cash.)
    const s = city(3);
    freeLots(s).slice(0, 5).forEach((k, i) => { setRole(s, k, i === 3 ? "shop" : i === 4 ? "park" : "home"); s.props[k] = 4; });
    s.props = Object.fromEntries(Object.entries(s.props).map(([k]) => [k, 5]));
    const opts = requestOptions(s, T0);
    expect(opts.map(o => o.kind)).toEqual(["earn"]);
    const r = drawRequest(s, T0);
    expect(r.kind).toBe("earn");
    expect(r.need).toBeGreaterThanOrEqual(Math.round(perSecond(s, T0, false) * 60));
    s.tycoon.lifetime += r.need;
    s.townReq = r;
    expect(requestDone(s, r)).toBe(true);
    // Every option drawn over a month is one the town could do.
    const t = city(6);
    build(t, "grove", "home", 2, 2);
    for (let d = 0; d < 30; d++) {
      const day = drawRequest(t, T0 + d * DAY), kinds = requestOptions(t, T0 + d * DAY).map(o => o.kind);
      expect(kinds).toContain(day.kind);
    }
  });

  it("counts progress from when it was drawn, and pays once", () => {
    const s = city(4);
    const [home] = build(s, "grove", "home", 1, 2);
    const r = { day: dayKey(0, T0), kind: "home" as const, need: 1, base: 0, crystals: 6 };
    s.townReq = { ...r, base: Object.entries(s.props).reduce((a, [, l]) => a + l, 0) };
    expect(requestHave(s, s.townReq)).toBe(0);
    expect(claimRequest(s, T0)).toBeNull();
    s.props[home] = 3;
    expect(requestDone(s, s.townReq)).toBe(true);
    const gems = s.crystals;
    expect(claimRequest(s, T0)).toEqual({ crystals: 6, boost: "" });
    expect(s.crystals).toBe(gems + 6);
    expect(claimRequest(s, T0)).toBeNull();
  });

  it("pays a rush with twice the sales at that business for half an hour", () => {
    const s = city(5), id = BUSINESSES[1].id;
    s.townReq = { day: dayKey(0, T0), kind: "rush", who: id, need: 1, base: -1, crystals: 0 };
    expect(requestDone(s, s.townReq)).toBe(true);
    expect(claimRequest(s, T0)?.boost).toBe(id);
    expect(s.tycoon.reviews[id]).toBe(T0 + 30 * 60e3);
  });

  it("is kept in the save; older saves have none, and a broken one is dropped", () => {
    expect(normalize(JSON.parse(JSON.stringify(city(5)))).townReq).toBeUndefined();
    const s = city(5);
    const r = requestToday(s, T0)!;
    expect(normalize(JSON.parse(JSON.stringify(s))).townReq).toEqual(r);
    expect(normalizeTownRequest({ day: "x", kind: "earn", need: 5, base: 0, crystals: 4 })).toBeUndefined();
    expect(normalizeTownRequest({ day: "2026-12-3", kind: "rush", need: 2, base: 0, crystals: 0 })).toBeUndefined();
    expect(normalizeTownRequest({ day: "2026-12-3", kind: "home", need: 1, base: 3, crystals: 999, claimed: true })).toEqual({ day: "2026-12-3", kind: "home", need: 1, base: 3, crystals: 50, claimed: true });
  });
});
