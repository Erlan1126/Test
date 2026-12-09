// Big town events (logic/bigevents.ts): one every 10-20 minutes of play from City Hall level 2,
// never on top of a small event or a level-up, with fair rewards and a save that keeps the timer.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize } from "../src/logic/save";
import { gateOpen } from "../src/logic/gates";
import { BUSINESSES } from "../src/data/tycoon";
import { basePay, payOf } from "../src/logic/tycoon";
import {
  BIG_CLEAR_MS, BIG_GAP_MAX_MS, BIG_GAP_MIN_MS, BUS_MS, BUS_MULT, BUS_SHOPS, CELEB_MS, CELEB_TIP_MIN, CELEB_TIP_SECONDS, FEST_MS, FEST_MULT, FEST_STALLS,
  STORM_FIX_MS, STORM_RAIN_MS, STORM_ROOFS_MAX, STORM_ROOFS_MIN, bigBoost, bigGap, bigKindsFor, bigOver, bigReward, bigTap, bigTapOpen, bigTick, countdown,
  endBig, newBig, normalizeBig, pickBig, smallHold, startBig, type BigSave,
} from "../src/logic/bigevents";

const T0 = 1_800_000_000_000;
const town = { owned: ["coffee", "flowers", "bakery", "pizza"], homes: 8 };

/** Plays `ms` in one-second ticks; returns how long until the event was due (or -1). */
function play(b: BigSave, ms: number, o: { open?: boolean; calm?: boolean; busyAt?: (t: number) => number } = {}): number {
  for (let t = 1000; t <= ms; t += 1000) {
    if (bigTick(b, 1000, { open: o.open ?? true, calm: o.calm ?? true, now: T0 + t, busyAt: o.busyAt?.(T0 + t) ?? 0 })) return t;
  }
  return -1;
}

describe("big events: when they come", () => {
  it("opens with City Hall level 4", () => {
    const s = defaultSave();
    s.tycoon.tips = 3;
    expect(gateOpen(s, "big")).toBe(false);
    s.chapters.done = 2;
    expect(gateOpen(s, "big")).toBe(false);
    s.chapters.done = 3;
    expect(gateOpen(s, "big")).toBe(true);
  });

  it("waits 10-20 minutes of play between events", () => {
    for (const r of [0, 0.25, 0.5, 0.99, 1]) {
      const g = bigGap(() => r);
      expect(g).toBeGreaterThanOrEqual(BIG_GAP_MIN_MS);
      expect(g).toBeLessThanOrEqual(BIG_GAP_MAX_MS);
    }
    const b = newBig(() => 0.5), due = play(b, 30 * 60e3);
    expect(due).toBe(15 * 60e3);
    // After one ends, the next is a fresh gap away.
    const run = startBig(b, "celebrity", town, T0 + due, () => 0);
    endBig(b, run, () => 0);
    expect(b.wait).toBe(BIG_GAP_MIN_MS);
    expect(b.n).toBe(1);
    expect(b.last).toBe("celebrity");
  });

  it("never counts down while closed (before City Hall level 2)", () => {
    const b = newBig(() => 0);
    expect(play(b, 60 * 60e3, { open: false })).toBe(-1);
    expect(b.wait).toBe(BIG_GAP_MIN_MS);
  });

  it("counts play, not time away: a long jump counts a few seconds at most", () => {
    const b = newBig(() => 0);
    bigTick(b, 3 * 3600e3, { open: true, calm: true, now: T0, busyAt: 0 });
    expect(b.wait).toBeGreaterThan(BIG_GAP_MIN_MS - 10e3);
  });

  it("waits for a calm town, and stays clear of small events and level-ups", () => {
    const b = newBig(() => 0);
    // Busy (a sheet open) the whole time: it's due, but it doesn't start.
    expect(play(b, 12 * 60e3, { calm: false })).toBe(-1);
    expect(b.wait).toBe(0);
    // A small event was on just now: it waits until BIG_CLEAR_MS after it.
    const busyAt = T0 + 5000;
    const due = play(b, 5 * 60e3, { busyAt: t => (t <= busyAt ? t : busyAt) });
    expect(due - 5000).toBe(BIG_CLEAR_MS);
  });

  it("holds the small events off around a big one", () => {
    const b = newBig(() => 0);
    expect(smallHold(b, null, 0, T0)).toBe(false);
    b.wait = BIG_CLEAR_MS - 1;
    expect(smallHold(b, null, 0, T0)).toBe(true);
    const run = startBig(b, "bus", town, T0, () => 0);
    expect(smallHold(b, run, 0, T0)).toBe(true);
    endBig(b, run, () => 0);
    expect(smallHold(b, null, T0, T0 + BIG_CLEAR_MS - 1)).toBe(true);
    expect(smallHold(b, null, T0, T0 + BIG_CLEAR_MS)).toBe(false);
    expect(smallHold(undefined, null, 0, T0)).toBe(false);
  });

  it("picks one that fits the town, and not the same twice in a row", () => {
    expect(bigKindsFor({ owned: ["flowers"], homes: 1 })).toEqual(["celebrity"]);
    expect(bigKindsFor({ owned: [], homes: 0 })).toEqual([]);
    expect(bigKindsFor(town)).toEqual(["festival", "celebrity", "storm", "bus"]);
    const b = newBig();
    for (let i = 0; i < 40; i++) {
      const k = pickBig(b, town, Math.random);
      expect(k).not.toBe(b.last);
      b.last = k as BigSave["last"];
    }
    expect(pickBig({ ...newBig(), last: "celebrity" }, { owned: ["flowers"], homes: 0 })).toBe("celebrity");
    expect(pickBig(newBig(), { owned: [], homes: 0 })).toBe("");
  });
});

describe("big events: rewards", () => {
  it("pays a few minutes of earnings for the celebrity, with a floor for a small town", () => {
    expect(bigReward("celebrity", 100)).toBe(100 * CELEB_TIP_SECONDS);
    expect(bigReward("celebrity", 0)).toBe(CELEB_TIP_MIN);
    expect(bigReward("celebrity", NaN)).toBe(CELEB_TIP_MIN);
    expect(bigReward("storm", 100)).toBeLessThan(bigReward("bus", 100));
    expect(bigReward("festival", 100)).toBeLessThan(bigReward("storm", 100));
  });

  it("taps each target once, only while it's on", () => {
    const b = newBig(), run = startBig(b, "celebrity", town, T0, () => 0);
    expect(run.targets).toEqual(["coffee"]);
    expect(bigTap(run, 0, 10, T0 + CELEB_MS)).toBe(0);
    expect(bigTap(run, 1, 10, T0 + 1000)).toBe(0);
    expect(bigTap(run, 0, 1, T0 + 1000)).toBe(CELEB_TIP_MIN);
    expect(bigTap(run, 0, 10, T0 + 2000)).toBe(0);
    expect(bigOver(run, T0 + 2000)).toBe(true);
  });

  it("storm: 3-5 different roofs, fixable once the rain stops", () => {
    for (const r of [0, 0.5, 0.99]) {
      const run = startBig(newBig(), "storm", town, T0, () => r);
      expect(run.targets.length).toBeGreaterThanOrEqual(STORM_ROOFS_MIN);
      expect(run.targets.length).toBeLessThanOrEqual(STORM_ROOFS_MAX);
      expect(new Set(run.targets).size).toBe(run.targets.length);
      expect(run.targets.every(k => Number(k) < town.homes)).toBe(true);
      expect(run.until).toBe(T0 + STORM_RAIN_MS + STORM_FIX_MS);
    }
    const run = startBig(newBig(), "storm", town, T0, () => 0);
    expect(bigTapOpen(run, 0, T0 + 1000)).toBe(false);
    run.targets.forEach((_, k) => expect(bigTap(run, k, 4, T0 + STORM_RAIN_MS + 1)).toBeGreaterThan(0));
    expect(bigOver(run, T0 + STORM_RAIN_MS + 1)).toBe(true);
    // (A town with only three roofs gets three.)
    expect(startBig(newBig(), "storm", { owned: ["coffee"], homes: 3 }, T0, () => 0.99).targets.length).toBe(3);
  });

  it("festival: food businesses earn ×1.5 for five minutes (live only), and it lasts its time", () => {
    const s = defaultSave();
    for (const id of ["coffee", "flowers", "bakery"]) s.tycoon.levels[id] = 5;
    s.bigEvents = newBig();
    const coffee = BUSINESSES.find(b => b.id === "coffee")!, flowers = BUSINESSES.find(b => b.id === "flowers")!;
    const c0 = payOf(s, coffee, T0), f0 = payOf(s, flowers, T0);
    const run = startBig(s.bigEvents, "festival", { owned: ["coffee", "flowers", "bakery"], homes: 0 }, T0);
    expect(run.targets.length).toBe(FEST_STALLS);
    expect(s.bigEvents.boost?.ids).toEqual(["coffee", "bakery"]);
    expect(payOf(s, coffee, T0 + 1000) / c0).toBeCloseTo(FEST_MULT);
    expect(payOf(s, flowers, T0 + 1000)).toBeCloseTo(f0);
    expect(basePay(s, coffee, T0 + 1000, false)).toBeCloseTo(basePay(s, coffee, T0, false));
    expect(payOf(s, coffee, T0 + FEST_MS)).toBeCloseTo(c0);
    run.targets.forEach((_, k) => bigTap(run, k, 1, T0 + 1000));
    expect(bigOver(run, T0 + 1000)).toBe(false);
    expect(bigOver(run, T0 + FEST_MS)).toBe(true);
    expect(countdown(T0 + FEST_MS, T0)).toBe("5:00");
    expect(countdown(T0 + 61500, T0)).toBe("1:02");
  });

  it("bus: a few shops earn ×2 for two minutes, and the bus pays a bonus", () => {
    const b = newBig(), run = startBig(b, "bus", town, T0, () => 0);
    expect(run.shops.length).toBe(BUS_SHOPS);
    expect(new Set(run.shops).size).toBe(BUS_SHOPS);
    for (const id of run.shops) expect(bigBoost(b, id, T0 + BUS_MS - 1)).toBe(BUS_MULT);
    expect(bigBoost(b, run.shops[0], T0 + BUS_MS)).toBe(1);
    expect(bigBoost(b, "casino", T0)).toBe(1);
    expect(bigTap(run, 0, 1, T0 + 100)).toBeGreaterThan(0);
    expect(bigTap(run, 0, 1, T0 + 200)).toBe(0);
    // (The bus stays parked while its tourists shop, bonus paid or not.)
    expect(bigOver(run, T0 + 200)).toBe(false);
    expect(bigOver(run, T0 + BUS_MS)).toBe(true);
  });
});

describe("big events: the save", () => {
  it("an old save has none, and loads fine", () => {
    const old = JSON.parse(JSON.stringify(defaultSave()));
    delete old.bigEvents;
    const s = normalize(old);
    expect(s.bigEvents).toBeUndefined();
    expect(bigBoost(s.bigEvents, "coffee")).toBe(1);
  });

  it("keeps the timer, the count and a boost through a reload", () => {
    const s = defaultSave();
    s.bigEvents = { wait: 123456, n: 4, last: "storm", boost: { ids: ["coffee"], mult: FEST_MULT, until: T0 } };
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.bigEvents).toEqual(s.bigEvents);
  });

  it("cleans broken values", () => {
    expect(normalizeBig(null)).toBeUndefined();
    expect(normalizeBig("x")).toBeUndefined();
    expect(normalizeBig({ wait: -5, n: 2.5, last: "zzz" })).toEqual({ wait: 0, n: 0, last: "" });
    expect(normalizeBig({ wait: 1e15 })!.wait).toBe(BIG_GAP_MAX_MS);
    expect(normalizeBig({ wait: 1, boost: { ids: ["coffee"], mult: 99, until: T0 } })!.boost!.mult).toBe(BUS_MULT);
    expect(normalizeBig({ wait: 1, boost: { ids: [], mult: 2, until: T0 } })!.boost).toBeUndefined();
  });
});
