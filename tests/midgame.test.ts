// The mid-game's surprises (City Hall level 7 on): the Arts Quarter's businesses, the rare
// visitors and the Rainbow Tower.
import { describe, expect, it } from "vitest";
import { ARTS_BIZ, BUSINESSES } from "../src/data/tycoon";
import { defaultSave, normalize } from "../src/logic/save";
import { GATE_HALL, gatesAt } from "../src/logic/gates";
import { festivalBiz, hallLevel, hallOpens, prevBusiness, unlockedBusiness } from "../src/logic/tycoon";
import {
  BIG_KINDS, RARE_CRYSTALS, RARE_FIRST_MS, RARE_GAP_MAX_MS, RARE_GAP_MIN_MS, RARE_KINDS, RARE_MS, bigOver, bigReward, bigTap, endBig, isRare, newBig, normalizeBig, pickBig, pickRare, rareDue, rareTick, startBig,
} from "../src/logic/bigevents";
import {
  TOWER_DONE_CRYSTALS, TOWER_FLOORS, TOWER_STAGE_MS, TOWER_STAGES, TOWER_STEPS, normalizeTower, stageEnds, stageNow, towerFinished, towerFloors, towerLook, towerPay, towerTick,
} from "../src/logic/skytower";

const T0 = 1_800_000_000_000;
const at = (hall: number) => { const s = defaultSave(); s.chapters.done = hall - 1; s.tycoon.tips = 3; return s; };

describe("the Arts Quarter's businesses", () => {
  const arts = BUSINESSES.filter(b => b.quarter === "arts");

  it("are four, last in the list, priced like a district's off what the city earns at City Hall level 7", () => {
    expect(arts.map(b => b.id)).toEqual([...ARTS_BIZ]);
    // (Last: no business before them moved, so old saves and the weekly festival are the same.)
    expect(BUSINESSES.slice(-4).map(b => b.id)).toEqual([...ARTS_BIZ]);
    expect(arts.every(b => !b.land)).toBe(true);
    // The first about a minute of a Hall 7 city's earnings (~$160M/s), each 5 times the one before.
    expect(arts[0].cost).toBeGreaterThanOrEqual(60 * 1e8);
    expect(arts[0].cost).toBeLessThanOrEqual(60 * 3e8);
    for (let i = 1; i < arts.length; i++) expect(arts[i].cost / arts[i - 1].cost).toBeCloseTo(5, 5);
  });

  it("open one after another, one with each City Hall level from 7 to 10, each on its level-up card", () => {
    const i0 = BUSINESSES.findIndex(b => b.id === ARTS_BIZ[0]), i1 = i0 + 1;
    expect(prevBusiness(i0)).toBe(-1);
    expect(prevBusiness(i1)).toBe(i0);
    expect(unlockedBusiness(at(6), i0)).toBe(false);
    const s = at(7);
    expect(unlockedBusiness(s, i0)).toBe(true);
    expect(unlockedBusiness(s, i1)).toBe(false);
    s.tycoon.levels[ARTS_BIZ[0]] = 1;
    // (One more with each City Hall level from 7 to 10.)
    expect(unlockedBusiness(s, i1)).toBe(false);
    const s8 = at(8);
    s8.tycoon.levels[ARTS_BIZ[0]] = 1;
    expect(unlockedBusiness(s8, i1)).toBe(true);
    expect(unlockedBusiness(s8, i1 + 1)).toBe(false);
    for (let lv = 7; lv <= 10; lv++) expect(hallOpens(lv).filter(b => b.quarter).map(b => b.id)).toEqual([ARTS_BIZ[lv - 7]]);
    expect(gatesAt(7)).toEqual(expect.arrayContaining(["arts", "rare", "tower"]));
  });

  it("leave the weekly festival's rotation as it was", () => {
    // (Round the businesses before them: the festival on any week is the one it always was.)
    const before = BUSINESSES.filter(b => !b.quarter);
    for (let w = 0; w < 200; w++) {
      const now = T0 + w * 7 * 864e5, week = Math.floor((Math.floor(now / 864e5) + 3) / 7);
      expect(festivalBiz(now)).toBe(before[week % before.length].id);
    }
  });
});

describe("rare visitors", () => {
  it("come on their own clock, from City Hall level 7: the first after a short while, then every couple of hours of play", () => {
    expect(GATE_HALL.rare).toBe(7);
    const b = newBig(() => 0.5);
    rareTick(b, 5000, false);
    expect(b.rare).toBeUndefined();
    expect(rareDue(b, true)).toBe(false);
    for (let t = 0; t < RARE_FIRST_MS - 5000; t += 5000) rareTick(b, 5000, true);
    expect(rareDue(b, true)).toBe(false);
    rareTick(b, 5000, true);
    expect(rareDue(b, true)).toBe(true);
    expect(rareDue(b, false)).toBe(false);
    // (A phone waking from sleep doesn't jump the clock.)
    const c = newBig(); rareTick(c, 3600e3, true);
    expect(c.rare).toBe(RARE_FIRST_MS - 5000);
  });

  it("pick a different one each time, and the next is 90 to 150 minutes of play away", () => {
    const b = newBig(), town = { owned: ["coffee", "pizza"], homes: 4 };
    b.rare = 0;
    const seen = new Set<string>();
    for (let k = 0; k < 6; k++) {
      const kind = pickRare(b, town, () => (k * 0.37) % 1);
      expect(isRare(kind)).toBe(true);
      expect(kind).not.toBe(b.lastRare);
      seen.add(kind);
      const run = startBig(b, kind, town, T0);
      expect(run.until - T0).toBe(RARE_MS);
      expect(run.targets.length).toBe(1);
      endBig(b, run, () => 0.5);
      expect(b.lastRare).toBe(kind);
      expect(b.rare!).toBeGreaterThanOrEqual(RARE_GAP_MIN_MS);
      expect(b.rare!).toBeLessThanOrEqual(RARE_GAP_MAX_MS);
      b.rare = 0;
    }
    expect(seen.size).toBe(3);
    // The UFO needs a business to hover over; the everyday events never pick a rare one.
    expect(pickRare({ ...newBig(), lastRare: "balloon" }, { owned: [], homes: 0 }, () => 0.99)).toBe("circus");
    for (let k = 0; k < 20; k++) expect(isRare(pickBig(newBig(), town, () => k / 20))).toBe(false);
    expect(BIG_KINDS.some(isRare)).toBe(false);
    expect(RARE_KINDS.length).toBe(3);
  });

  it("pay a small gift once, a few minutes of earnings, and leave when it's taken", () => {
    const b = newBig(), run = startBig(b, "ufo", { owned: ["coffee"], homes: 0 }, T0);
    expect(run.targets).toEqual(["coffee"]);
    const n = bigTap(run, 0, 1e6, T0 + 1000);
    expect(n).toBe(bigReward("ufo", 1e6));
    expect(n).toBeGreaterThanOrEqual(1e6 * 120);
    expect(n).toBeLessThanOrEqual(1e6 * 600);
    expect(bigTap(run, 0, 1e6, T0 + 2000)).toBe(0);
    expect(bigOver(run, T0 + 2000)).toBe(true);
    expect(RARE_CRYSTALS).toBeGreaterThan(0);
    expect(RARE_CRYSTALS).toBeLessThanOrEqual(10);
  });

  it("keep their clock in the save; older saves have none and start it at City Hall level 7", () => {
    const b = { ...newBig(), rare: 1234, lastRare: "circus" as const, last: "ufo" as const };
    expect(normalizeBig(JSON.parse(JSON.stringify(b)))).toEqual(b);
    const old = normalizeBig({ wait: 5000, n: 3, last: "storm" })!;
    expect(old.rare).toBeUndefined();
    expect(old.lastRare).toBeUndefined();
    expect(normalizeBig({ wait: 5000, n: 3, last: "storm", rare: -5, lastRare: "dragon" })).toEqual({ wait: 5000, n: 3, last: "storm", rare: 0 });
  });
});

describe("the Rainbow Tower", () => {
  const rate = 1e8;
  /** Ticks the tower every 10 minutes from `from` to `to`, collecting its moments. */
  const run = (s: ReturnType<typeof at>, from: number, to: number) => {
    const out: { at: number; stage: number; step: number; cash: number; crystals: number }[] = [];
    for (let now = from; now <= to; now += 600e3) for (let m = towerTick(s, hallLevel(s), now, rate); m; m = towerTick(s, hallLevel(s), now, rate)) out.push({ at: now, ...m });
    return out;
  };

  it("starts at City Hall level 7 and grows a stage over about a day, with two moments on the way and one at the top", () => {
    const s6 = at(6);
    expect(towerTick(s6, 6, T0, rate)).toBeNull();
    expect(s6.skytower).toBeUndefined();
    const s = at(7);
    expect(towerTick(s, 7, T0, rate)).toBeNull();
    expect(s.skytower!.at).toEqual([T0]);
    expect(stageNow(s.skytower, T0)).toBe(0);
    expect(stageEnds(s.skytower, T0)).toBe(T0 + TOWER_STAGE_MS);
    expect(TOWER_STAGE_MS).toBeGreaterThanOrEqual(18 * 3600e3);
    expect(TOWER_STAGE_MS).toBeLessThanOrEqual(26 * 3600e3);
    expect(towerFloors(s.skytower, T0 + TOWER_STAGE_MS / 2)).toBe(TOWER_FLOORS / 2);
    const ms = run(s, T0, T0 + 2 * TOWER_STAGE_MS);
    // (One moment for each floor, the last one topping the stage out.)
    expect(ms.map(m => [m.stage, m.step])).toEqual(Array.from({ length: TOWER_STEPS }, (_, k) => [0, k + 1]));
    expect(ms[0].at - T0).toBeGreaterThanOrEqual(TOWER_STAGE_MS / TOWER_STEPS);
    const top = ms[TOWER_STEPS - 1];
    expect(top.at - T0).toBeGreaterThanOrEqual(TOWER_STAGE_MS);
    // The top pays more, and crystals; the floors on the way a minute or so of earnings.
    expect(top.cash).toBeGreaterThan(ms[0].cash);
    expect(top.crystals).toBe(TOWER_DONE_CRYSTALS);
    expect(ms[0].crystals).toBe(0);
    expect(ms[0].cash).toBe(towerPay(1, rate).cash);
    // (The next stage waits for City Hall level 8.)
    expect(s.skytower!.at.length).toBe(1);
    expect(towerLook(s, T0 + 2 * TOWER_STAGE_MS)).toEqual({ floors: TOWER_FLOORS, building: true, done: false });
  });

  it("goes one stage at a time, even for a save already far past level 7, and is finished after the last", () => {
    const s = at(11);
    let now = T0;
    const all = run(s, now, (now += TOWER_STAGES * TOWER_STAGE_MS + 3600e3 * TOWER_STAGES));
    expect(all.length).toBe(TOWER_STAGES * TOWER_STEPS);
    // (Each stage starts once the one before is topped out.)
    for (let i = 1; i < TOWER_STAGES; i++) expect(s.skytower!.at[i] - s.skytower!.at[i - 1]).toBeGreaterThanOrEqual(TOWER_STAGE_MS);
    expect(towerFinished(s.skytower, now)).toBe(true);
    expect(towerFloors(s.skytower, now)).toBe(TOWER_STAGES * TOWER_FLOORS);
    expect(towerLook(s, now)).toEqual({ floors: TOWER_STAGES * TOWER_FLOORS, building: false, done: true });
    expect(run(s, now, now + 3 * TOWER_STAGE_MS)).toEqual([]);
  });

  it("pays one moment at a time after a long time away", () => {
    const s = at(7);
    towerTick(s, 7, T0, rate);
    const later = T0 + 3 * TOWER_STAGE_MS;
    for (let k = 1; k <= TOWER_STEPS; k++) expect(towerTick(s, 7, later, rate)?.step).toBe(k);
    expect(towerTick(s, 7, later, rate)).toBeNull();
  });

  it("is kept in the save; older saves have none and start it at City Hall level 7", () => {
    const s = at(8);
    run(s, T0, T0 + TOWER_STAGE_MS);
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.skytower).toEqual(s.skytower);
    const old = JSON.parse(JSON.stringify(defaultSave())) as Record<string, unknown>;
    delete old.skytower;
    expect(normalize(old).skytower).toBeUndefined();
    expect(normalizeTower({ at: [5, "x", 3, -1], paid: 99 })).toEqual({ at: [5, 5], paid: 2 * TOWER_STEPS });
    expect(normalizeTower("nope")).toBeUndefined();
  });
});
