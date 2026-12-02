import { msAt } from "../src/data/constants";
import { describe, expect, it } from "vitest";
import { addXp, dayKey, floorSpeed, GIFTS, giftAmount, giftState, landmarkIndex, perfectWindow, runXp, windAt, xpNeeded } from "../src/logic/rules";
import type { RunSummary } from "../src/logic/types";

const run = (over: Partial<RunSummary> = {}): RunSummary => ({
  mode: "classic", score: 0, floors: 0, meters: 0, perfects: 0, bestStreak: 0, penthouses: 0,
  windFloors: 0, afterRewind: 0, rewindsUsed: 0, ...over,
});

describe("speed and fairness", () => {
  it("levels up at a steady pace: about 10 towers to level 5, 30+ to level 9", () => {
    const typical = { mode: "classic", floors: 30, perfects: 15, score: 1500, meters: 150 } as Parameters<typeof runXp>[0];
    let level = 1, xp = 0, towers = 0;
    while (level < 5) { ({ level, xp } = addXp(level, xp, runXp(typical, false))); towers++; }
    expect(towers).toBeGreaterThanOrEqual(8);
    expect(towers).toBeLessThanOrEqual(14);
    while (level < 9) { ({ level, xp } = addXp(level, xp, runXp(typical, false))); towers++; }
    expect(towers).toBeGreaterThanOrEqual(25);
    // Even a huge tower can't jump many levels at once.
    const huge = runXp({ ...typical, floors: 150, perfects: 120, score: 90000 }, true);
    expect(addXp(1, 0, huge).level).toBeLessThanOrEqual(3);
  });

  it("starts gentle and never gets slower as you climb", () => {
    expect(floorSpeed(1)).toBeLessThan(7);
    expect(floorSpeed(15) - floorSpeed(1)).toBeLessThan(1.5);
    for (let n = 1; n < 120; n++) expect(floorSpeed(n + 1)).toBeGreaterThanOrEqual(floorSpeed(n));
    expect(floorSpeed(200)).toBe(20);
  });

  it("gives perfect drops the same slice of time at any speed", () => {
    expect(perfectWindow(5)).toBeCloseTo(0.35);
    expect(perfectWindow(20) / 20).toBeCloseTo(0.045);
  });

  it("brings in wind gradually from floor 25", () => {
    expect(windAt(24)).toBe(0);
    expect(windAt(40)).toBeCloseTo(0.5);
    expect(windAt(80)).toBe(1);
    expect(windAt(1, 1)).toBe(0);
    expect(windAt(16, 1)).toBeCloseTo(0.5);
  });

  it("only counts a landmark once you're taller than it", () => {
    expect(landmarkIndex(15)).toBe(-1);
    expect(landmarkIndex(20)).toBe(0);
    expect(landmarkIndex(900)).toBe(msAt("burj"));
    expect(landmarkIndex(1001)).toBe(msAt("jeddah"));
  });
});

describe("XP and levels", () => {
  it("handles several level-ups at once and pays stars", () => {
    const r = addXp(4, 0, xpNeeded(4) + xpNeeded(5) + 10);
    expect(r.level).toBe(6);
    expect(r.xp).toBe(10);
    expect(r.stars).toBe(3 + 1); // level 5 pays 3, level 6 pays 1
  });

  it("rewards daily towers more and Zen towers less", () => {
    const base = run({ floors: 20, perfects: 10, score: 400 });
    const classic = runXp(base, false);
    expect(runXp({ ...base, mode: "daily" }, false)).toBeGreaterThan(classic);
    expect(runXp({ ...base, mode: "zen" }, false)).toBeLessThan(classic);
    expect(runXp({ ...base, xpMultiplier: 2 }, false)).toBe(classic * 2);
    expect(runXp(base, true)).toBe(classic + 15);
  });
});

describe("daily gift streak", () => {
  const noon = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime();

  it("continues the streak only from yesterday", () => {
    const now = noon(2026, 10, 5);
    expect(giftState({ last: dayKey(-1, now), streak: 3 }, now)).toEqual({ ready: true, streak: 4 });
    expect(giftState({ last: dayKey(-2, now), streak: 3 }, now)).toEqual({ ready: true, streak: 1 });
    expect(giftState({ last: dayKey(0, now), streak: 3 }, now)).toEqual({ ready: false, streak: 3 });
  });

  it("steps by calendar day even across daylight-saving changes", () => {
    // Just after midnight on the day after a 25-hour day, subtracting 24 hours would land
    // on the same date. Calendar steps never do.
    for (let d = 1; d <= 61; d++) { // October and November cover the EU and US changes
      const now = new Date(2026, 9, d, 0, 30).getTime();
      expect(dayKey(-1, now)).not.toBe(dayKey(0, now));
    }
  });

  it("pays more for longer streaks and repeats weekly", () => {
    expect(giftAmount(1)).toBe(1);
    expect(giftAmount(7)).toBe(5);
    expect(giftAmount(8)).toBe(1);
  });

  it("caps the daily gift however long the streak runs, and survives a broken streak", () => {
    const top = Math.max(...GIFTS);
    for (const n of [1, 7, 14, 365, 1000, 123456789, 2 ** 31, Number.MAX_SAFE_INTEGER, 1e300]) {
      expect(giftAmount(n)).toBeLessThanOrEqual(top);
      expect(GIFTS).toContain(giftAmount(n));
    }
    for (const bad of [NaN, Infinity, -Infinity, -3, 0, 2.5]) expect(GIFTS).toContain(giftAmount(bad));
    // A streak lost to a damaged save starts again instead of staying broken.
    const now = new Date(2026, 9, 10, 12).getTime();
    expect(giftState({ last: dayKey(-1, now), streak: NaN }, now)).toEqual({ ready: true, streak: 1 });
    expect(giftState({ last: dayKey(-1, now), streak: 6.7 }, now)).toEqual({ ready: true, streak: 7 });
    expect(giftState({ last: dayKey(0, now), streak: NaN }, now)).toEqual({ ready: false, streak: 0 });
  });
});

describe("rules 4 speed", () => {
  it("starts faster than before and never slows down", async () => {
    const { floorSpeed4 } = await import("../src/logic/rules");
    expect(floorSpeed4(1)).toBeGreaterThan(floorSpeed(1));
    expect(floorSpeed4(15)).toBeGreaterThan(floorSpeed(15));
    for (let n = 1; n < 120; n++) expect(floorSpeed4(n + 1)).toBeGreaterThanOrEqual(floorSpeed4(n));
    expect(floorSpeed4(200)).toBe(20);
  });
});
