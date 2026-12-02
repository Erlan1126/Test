import { describe, expect, it } from "vitest";
import { BONUS_FLOOR, DISTRICT_BONUS_CRYSTALS, DISTRICT_BONUS_MINUTES, GOAL_BONUS_MINUTES, checkCityBonus, districtsComplete } from "../src/logic/milestones";
import { defaultSave, normalize } from "../src/logic/save";
import { BUSINESSES, OFFLINE_HALL_HOURS, OFFLINE_HALL_MAX, OFFLINE_HOURS } from "../src/data/tycoon";
import { hallAwayHours, hireManager, offlineHours, perSecond, tick } from "../src/logic/tycoon";

const T0 = 1_800_000_000_000;

/** A city partway up: City Hall level 2 (the Town's goals on now), a managed Coffee Cart. */
function city() {
  const s = defaultSave();
  s.chapters = { done: 1, seen: 1, v: 4 };
  s.tycoon.last = T0;
  s.tycoon.levels = { coffee: 40 };
  s.tycoon.coins = 1e6;
  hireManager(s, "coffee", T0);
  s.tycoon.coins = 0; s.tycoon.lifetime = 0;
  return s;
}

describe("mini milestones between City Hall levels", () => {
  it("start from what a save already has, without paying it", () => {
    const s = city();
    s.cafe.done = ["flowers"]; // the Town's first goal, already met
    expect(checkCityBonus(s, T0)).toBeNull();
    expect(s.bonusMarks).toEqual(["g:1:0"]);
    expect(s.tycoon.coins).toBe(0);
    expect(checkCityBonus(s, T0)).toBeNull();
  });

  it("pay a few minutes' earnings for each City Hall goal done, once", () => {
    const s = city();
    expect(checkCityBonus(s, T0)).toBeNull(); // (seeds: nothing done yet)
    s.cafe.done = ["flowers"];
    s.tycoon.coins = 1e9;
    const b = checkCityBonus(s, T0)!;
    expect(b.kind).toBe("goal");
    expect(b.kind === "goal" && b.goal).toBe(0);
    expect(b.cash).toBe(Math.round(Math.max(BONUS_FLOOR, perSecond(s, T0, false) * 60 * GOAL_BONUS_MINUTES)));
    expect(s.tycoon.coins).toBe(1e9 + b.cash);
    expect(checkCityBonus(s, T0)).toBeNull();
  });

  it("never pay more than half the bank (beyond a small floor)", () => {
    const s = city();
    checkCityBonus(s, T0);
    s.cafe.done = ["flowers"];
    s.tycoon.coins = 1000;
    expect(checkCityBonus(s, T0)!.cash).toBe(500);
    const t = city();
    checkCityBonus(t, T0);
    t.cafe.done = ["flowers"];
    t.tycoon.coins = 0;
    expect(checkCityBonus(t, T0)!.cash).toBe(BONUS_FLOOR);
  });

  it("pay nothing for the first chapter's goals, or for the goal that finishes a chapter", () => {
    const s = defaultSave();
    s.chapters = { done: 0, seen: 0, v: 4 };
    checkCityBonus(s, T0);
    s.cafe.terrace = 2;
    expect(checkCityBonus(s, T0)).toBeNull();
    // (The Town with every goal met: the City Hall level-up is its reward.)
    const c = city();
    checkCityBonus(c, T0);
    c.cafe.done = ["flowers"]; c.tycoon.managers = ["coffee", "flowers", "bakery", "pizza"];
    c.tycoon.levels = { coffee: 400, flowers: 300, bakery: 200, pizza: 150 };
    expect(checkCityBonus(c, T0)).toBeNull();
  });

  it("pay a district complete once every one of its businesses is open", () => {
    const s = city();
    checkCityBonus(s, T0);
    s.land = ["meadow"];
    const harbor = BUSINESSES.filter(b => b.land === "meadow");
    expect(harbor.length).toBe(6);
    for (const b of harbor.slice(0, 5)) s.tycoon.levels[b.id] = 1;
    expect(districtsComplete(s)).toEqual([]);
    expect(checkCityBonus(s, T0)).toBeNull();
    s.tycoon.levels[harbor[5].id] = 1;
    s.tycoon.coins = 1e9;
    const crystals = s.crystals, b = checkCityBonus(s, T0)!;
    expect(b.kind).toBe("district");
    expect(b.kind === "district" && b.land).toBe("meadow");
    expect(b.cash).toBe(Math.round(Math.max(BONUS_FLOOR, perSecond(s, T0, false) * 60 * DISTRICT_BONUS_MINUTES)));
    expect(s.crystals).toBe(crystals + DISTRICT_BONUS_CRYSTALS);
    expect(checkCityBonus(s, T0)).toBeNull();
    // (Kept through the next City Hall level; the old chapter's goals are let go.)
    s.chapters.done = 2;
    checkCityBonus(s, T0);
    expect(s.bonusMarks).toContain("d:meadow");
    expect(s.bonusMarks!.some(k => k.startsWith("g:1:"))).toBe(false);
  });

  it("are kept in the save, and junk is dropped", () => {
    const s = city();
    s.bonusMarks = ["g:1:0", "d:meadow"];
    expect(normalize(JSON.parse(JSON.stringify(s))).bonusMarks).toEqual(["g:1:0", "d:meadow"]);
    expect(normalize({ ...JSON.parse(JSON.stringify(s)), bonusMarks: ["g:1:0", "<script>", 5] }).bonusMarks).toEqual(["g:1:0"]);
    expect(normalize({}).bonusMarks).toBeUndefined();
  });
});

describe("offline earnings grow with the City Hall", () => {
  it("add half an hour of away time a level, up to a limit", () => {
    const s = city();
    s.chapters.done = 0;
    expect(hallAwayHours(s)).toBe(0);
    expect(offlineHours(s, T0)).toBe(OFFLINE_HOURS);
    s.chapters.done = 4; // City Hall level 5
    expect(hallAwayHours(s)).toBe(4 * OFFLINE_HALL_HOURS);
    expect(offlineHours(s, T0)).toBe(OFFLINE_HOURS + 2);
    s.chapters.done = 30;
    expect(hallAwayHours(s)).toBe(OFFLINE_HALL_MAX);
  });

  it("pay the managers for the longer night, and not past it", () => {
    const at = (done: number, hours: number) => { const s = city(); s.chapters.done = done; s.tycoon.opening = 1; tick(s, T0 + hours * 3600e3); return s.tycoon.coins; };
    // City Hall level 1: four hours away count. Level 5: six hours count, the seventh doesn't.
    expect(at(0, 6)).toBeCloseTo(at(0, 4), 6);
    expect(at(4, 6) / at(4, 4)).toBeCloseTo(1.5, 1);
    expect(at(4, 7)).toBeCloseTo(at(4, 6), 6);
  });
});
