// Named residents with wishes (City Hall 2) and town moments (City Hall 3): who moves in, what
// they wish for, the thank-you, gentle moods, the town's Happiness and its small bonus, the
// moments' timing and rewards, and old saves loading without any of it.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { BUSINESSES } from "../src/data/tycoon";
import { multiplier, perSecond } from "../src/logic/tycoon";
import { gateOpen } from "../src/logic/gates";
import { cellOf, dist, setRole } from "../src/logic/lotroles";
import { freeLots } from "../src/logic/purpose";
import { capRoom, lotRoom } from "../src/logic/caps";
import {
  FIRST_WISH_MS, MOOD_FLOOR, MOOD_START, THANK_MOOD, WISH_GAP_MS, WISH_LETGO_MS, drawWish, happiness, happyBonus, maxWishes,
  peopleOpen, residentName, syncResidents, thank, tickPeople, wishDone, wishOptions, wishTarget,
} from "../src/logic/residents";
import { HAPPY_MAX, HAPPY_VISIT, happyVisitMult, normalizeMoments, normalizePeople } from "../src/logic/peoplestate";
import {
  MISS_GRACE_MS, MISS_MOOD, MOMENT_FIRST_MS, MOMENT_GAP_MAX_MS, MOMENT_GAP_MIN_MS, MOMENT_KINDS, finishMoment, missMoment, momentDue, momentsOpen, planMoment, playTick, startMoment, tapSpot,
  type Moment,
} from "../src/logic/moments";

const T0 = 1_800_000_000_000;
function city(hall = 3): SaveData {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 10;
  for (const b of BUSINESSES.slice(0, 6)) { s.tycoon.levels[b.id] = 40; s.tycoon.managers.push(b.id); }
  s.tycoon.last = T0;
  return s;
}
/** `n` lot homes built side by side. */
function withHomes(s: SaveData, n = 3, lv = 2): string[] {
  const free = freeLots(s), c0 = cellOf(free[0])!;
  const lots = free.filter(k => dist(cellOf(k)!, c0) <= 1).slice(0, n);
  for (const k of lots) s.props[k] = lv;
  return lots;
}

describe("residents open with City Hall 2 and moments with City Hall 5", () => {
  it("stays out of a new game", () => {
    const s = city(1);
    expect(gateOpen(s, "people")).toBe(false);
    expect(peopleOpen(s)).toBe(false);
    withHomes(s, 2);
    expect(syncResidents(s, T0).moved).toEqual([]);
    expect(s.people).toBeUndefined();
    expect(momentsOpen(city(4))).toBe(false);
    expect(momentsOpen(city(5))).toBe(true);
  });
});

describe("residents", () => {
  it("move into every home on a lot, the same people for the same town", () => {
    const a = city(2), b = city(2);
    const lots = withHomes(a, 3); withHomes(b, 3);
    const r = syncResidents(a, T0);
    expect(r.first).toBe(true);
    expect(r.moved.map(x => x.home).sort()).toEqual([...lots].sort());
    expect(syncResidents(b, T0).moved.map(residentName)).toEqual(r.moved.map(residentName));
    // (A park on a lot has no residents; a new home gets new ones, told this time.)
    const park = freeLots(a).find(k => !lots.includes(k))!;
    setRole(a, park, "park"); a.props[park] = 1;
    expect(syncResidents(a, T0 + 1000).moved).toEqual([]);
    const home = freeLots(a)[0];
    a.props[home] = 1;
    const later = syncResidents(a, T0 + 2000);
    expect(later.first).toBe(false);
    expect(later.moved.map(x => x.home)).toEqual([home]);
    expect(a.people!.list.every(x => x.mood === MOOD_START)).toBe(true);
    expect(happiness(a.people)).toBe(MOOD_START);
  });

  it("wish one at a time at City Hall 2 (more later), never before the first wait, seeded", () => {
    const a = city(2), b = city(2);
    withHomes(a, 3); withHomes(b, 3);
    syncResidents(a, T0); syncResidents(b, T0);
    expect(drawWish(a, T0 + 1000)).toBeNull();
    const w = drawWish(a, T0 + FIRST_WISH_MS)!;
    expect(w).not.toBeNull();
    expect(drawWish(b, T0 + FIRST_WISH_MS)).toEqual(w);
    expect(maxWishes(a)).toBe(1);
    expect(drawWish(a, T0 + FIRST_WISH_MS + WISH_GAP_MS * 3)).toBeNull();
    const c = city(6); withHomes(c, 4); syncResidents(c, T0);
    let t = T0 + FIRST_WISH_MS, n = 0;
    for (let i = 0; i < 10; i++, t += WISH_GAP_MS) if (drawWish(c, t)) n++;
    expect(n).toBe(3);
    expect(c.people!.wishes.length).toBe(3);
    expect(new Set(c.people!.wishes.map(x => x.id)).size).toBe(3);
  });

  it("thank the player once a wish is granted: crystals, a tip, a happier mood and a memory", () => {
    const s = city(3);
    withHomes(s, 3);
    syncResidents(s, T0);
    const r = s.people!.list[0];
    s.people!.wishes.push({ id: r.id, kind: "grow", x: r.home, n: 3, at: T0 });
    expect(thank(s, r.id, T0)).toBeNull();
    expect(wishTarget(s, s.people!.wishes[0])).toEqual({ lot: r.home });
    s.props[r.home] = 3;
    expect(tickPeople(s, T0 + 1000).granted.length).toBe(1);
    const gems = s.crystals, cash = s.tycoon.coins;
    const got = thank(s, r.id, T0 + 2000)!;
    expect(got.crystals).toBeGreaterThan(0);
    expect(s.crystals).toBe(gems + got.crystals);
    expect(s.tycoon.coins).toBeCloseTo(cash + got.cash);
    // (Modest: about three minutes of earnings.)
    expect(got.cash).toBeLessThanOrEqual(perSecond(s, T0, false) * 200);
    expect(r.mood).toBe(MOOD_START + THANK_MOOD);
    expect(r.hist.map(h => h.k)).toContain("grow");
    expect(s.people!.wishes).toEqual([]);
    expect(thank(s, r.id, T0 + 3000)).toBeNull();
  });

  it("park and neighbor wishes are granted by building next to them", () => {
    const s = city(4);
    const lots = withHomes(s, 1);
    syncResidents(s, T0);
    const r = s.people!.list[0];
    const w = { id: r.id, kind: "neighbors" as const, n: 0, at: T0 };
    s.people!.wishes.push(w);
    const tg = wishTarget(s, w);
    expect(tg.role).toBe("home");
    expect(dist(cellOf(tg.lot!)!, cellOf(lots[0])!)).toBeLessThanOrEqual(2);
    s.props[tg.lot!] = 1;
    expect(wishDone(s, w)).toBe(true);
  });

  it("never wish for a new lot City Hall's limits don't allow", () => {
    const s = city(3);
    const free = freeLots(s);
    // (Every lot City Hall allows, built as homes, and parks and shops up to their limits.)
    for (const k of free) { if (lotRoom(s) <= 0) break; const role = capRoom(s, "home") ? "home" : capRoom(s, "park") ? "park" : "shop"; setRole(s, k, role); s.props[k] = 1; }
    expect(lotRoom(s)).toBe(0);
    syncResidents(s, T0);
    for (const r of s.people!.list) for (const o of wishOptions(s, r)) expect(["grow", "biz"]).toContain(o.w.kind);
  });

  it("sag gently while a wish waits, never below the floor, and let it go after a while", () => {
    const s = city(3);
    withHomes(s, 2);
    syncResidents(s, T0);
    const r = s.people!.list[0];
    s.people!.wishes.push({ id: r.id, kind: "grow", x: r.home, n: 3, at: T0 });
    tickPeople(s, T0 + 15 * 60e3);
    expect(r.mood).toBe(MOOD_START);
    // (Ticks every second add up to the same as one long tick.)
    for (let t = T0 + 15 * 60e3; t <= T0 + 60 * 60e3; t += 1000) tickPeople(s, t);
    expect(r.mood).toBeLessThan(MOOD_START);
    expect(r.mood).toBeGreaterThan(MOOD_START - 4);
    // (A day away counts as an hour at most, and moods never go under the floor.)
    for (let i = 0; i < 30; i++) tickPeople(s, T0 + 60 * 60e3 + i * 3600e3 / 10);
    expect(r.mood).toBeGreaterThanOrEqual(MOOD_FLOOR - 3);
    tickPeople(s, T0 + WISH_LETGO_MS + 10 * 3600e3);
    expect(s.people!.wishes).toEqual([]);
    expect(r.hist.at(-1)!.k).toBe("gone");
    expect(r.mood).toBeGreaterThanOrEqual(MOOD_FLOOR - 3);
  });

  it("make a town cared for earn a little more and see visitors more often, a typical or unhappy one never less", () => {
    expect(happyBonus(null)).toBe(0);
    expect(happyBonus(40)).toBe(0);
    // (A typical town, everyone at their starting mood, gets nothing extra: the pacing is untouched.)
    expect(happyBonus(MOOD_START)).toBe(0);
    expect(happyBonus(85)).toBeCloseTo(HAPPY_MAX / 2);
    expect(happyBonus(100)).toBeCloseTo(HAPPY_MAX);
    const s = city(3);
    withHomes(s, 2);
    const before = multiplier(s, T0);
    syncResidents(s, T0);
    expect(multiplier(s, T0)).toBeCloseTo(before);
    expect(happyVisitMult(s)).toBe(1);
    for (const r of s.people!.list) r.mood = 85;
    expect(multiplier(s, T0) / before).toBeCloseTo(1 + HAPPY_MAX / 2);
    expect(happyVisitMult(s)).toBeCloseTo(1 - HAPPY_VISIT / 2);
    for (const r of s.people!.list) r.mood = 45;
    expect(multiplier(s, T0)).toBeCloseTo(before);
    expect(happyVisitMult(s)).toBe(1);
  });
});

describe("old saves and bad data", () => {
  it("load without residents or moments, and keep them once they're there", () => {
    const old = city(3);
    withHomes(old, 2);
    const raw = JSON.parse(JSON.stringify(old));
    delete raw.people; delete raw.moments;
    const back = normalize(raw);
    expect(back.people).toBeUndefined();
    expect(back.moments).toBeUndefined();
    syncResidents(back, T0);
    back.people!.wishes.push({ id: back.people!.list[0].id, kind: "park", at: T0 });
    playTick(back, 3000);
    const again = normalize(JSON.parse(JSON.stringify(back)));
    expect(again.people).toEqual(back.people);
    expect(again.moments).toEqual(back.moments);
  });
  it("drop what doesn't make sense", () => {
    expect(normalizePeople(null)).toBeUndefined();
    const p = normalizePeople({ list: [{ id: 1, home: "g:1,1", mood: 900, hist: [{ k: "park", at: 1 }, { k: "boom", at: 2 }] }, { id: 1, home: "g:2,2" }, { id: 2, home: "bad" }], wishes: [{ id: 7, kind: "park" }, { id: 1, kind: "castle" }, { id: 1, kind: "grow", n: 3 }] })!;
    expect(p.list.length).toBe(1);
    expect(p.list[0].mood).toBe(100);
    expect(p.list[0].hist.map(h => h.k)).toEqual(["park"]);
    expect(p.wishes).toEqual([{ id: 1, kind: "grow", n: 3, at: 0 }]);
    expect(normalizeMoments("x")).toBeUndefined();
    expect(normalizeMoments({ play: -5, n: 2.7, last: "<b>" })).toEqual({ play: 0, next: 0, n: 2, done: 0 });
  });
});

describe("town moments", () => {
  function town(): SaveData { const s = city(5); withHomes(s, 4); syncResidents(s, T0); return s; }

  it("come after a few minutes of calm play, then every 10-20 minutes", () => {
    const s = town();
    for (let i = 0; i < 40; i++) playTick(s, 60e3); // (a tick counts 5 s at most)
    expect(momentDue(s)).toBe(false);
    for (let t = 0; t < MOMENT_FIRST_MS; t += 5000) playTick(s, 5000);
    expect(momentDue(s)).toBe(true);
    const mo = planMoment(s, T0)!;
    startMoment(s, mo);
    expect(momentDue(s)).toBe(false);
    const gap = s.moments!.next - s.moments!.play;
    expect(gap).toBeGreaterThanOrEqual(MOMENT_GAP_MIN_MS);
    expect(gap).toBeLessThanOrEqual(MOMENT_GAP_MAX_MS);
    expect(mo.until - mo.start).toBeLessThanOrEqual(60e3);
  });

  it("are drawn from a seed, and never the same kind twice in a row", () => {
    const a = town(), b = town();
    const kinds: string[] = [];
    for (let i = 0; i < 12; i++) {
      const x = planMoment(a, T0)!, y = planMoment(b, T0)!;
      expect(x).toEqual(y);
      if (kinds.length) expect(x.kind).not.toBe(kinds.at(-1));
      kinds.push(x.kind);
      startMoment(a, x); startMoment(b, y);
    }
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(4);
    expect(kinds.every(k => (MOMENT_KINDS as string[]).includes(k))).toBe(true);
  });

  it("pay modestly once solved, and nothing when too late", () => {
    const s = town(), ps = perSecond(s, T0, false);
    const jam: Moment = { kind: "traffic", n: 0, start: T0, until: T0 + 40e3, spots: ["a|b", "a|c", "a|d"], hit: [] };
    expect(finishMoment(s, jam, "", T0)).toBeNull();
    expect(tapSpot(jam, 0, T0)).toBe(false);
    expect(tapSpot(jam, 0, T0)).toBe(false);
    expect(tapSpot(jam, 1, T0)).toBe(false);
    expect(tapSpot(jam, 2, T0)).toBe(true);
    const pay = finishMoment(s, jam, "", T0)!;
    expect(pay.cash).toBeGreaterThan(0);
    expect(pay.cash).toBeLessThanOrEqual(ps * 60 * 5);
    const late: Moment = { ...jam, hit: [0, 1, 2], until: T0 - 10e3 };
    expect(finishMoment(s, late, "", T0)).toBeNull();
  });

  it("let the festival's choice matter, and remember a resident's complaint", () => {
    const s = town();
    const fest: Moment = { kind: "festival", n: 0, start: T0, until: T0 + 45e3, spots: ["bakery"], hit: [] };
    expect(finishMoment(s, fest, "", T0)).toBeNull();
    expect(finishMoment(s, fest, "food", T0)!.boost).toBe("bakery");
    expect(s.tycoon.reviews.bakery).toBeGreaterThan(T0);
    const moods = s.people!.list.map(r => r.mood);
    const c = finishMoment(s, { ...fest }, "concert", T0)!;
    expect(c.crystals).toBeGreaterThan(0);
    s.people!.list.forEach((r, i) => expect(r.mood).toBeGreaterThan(moods[i]));
    const r = s.people!.list[0], before = r.mood;
    finishMoment(s, { kind: "complaint", n: 1, start: T0, until: T0 + 60e3, spots: [r.home], hit: [], who: r.id, what: 0 }, "chat", T0);
    expect(r.mood).toBeGreaterThan(before);
    expect(r.hist.at(-1)!.k).toBe("chat");
  });
});

describe("an ignored moment (small stakes, only while playing)", () => {
  function town(): SaveData { const s = city(5); withHomes(s, 4); syncResidents(s, T0); return s; }
  const mo = (s: SaveData, kind: Moment["kind"]): Moment => {
    const r = s.people!.list[0];
    return { kind, n: 1, start: T0, until: T0 + 30e3, spots: kind === "outage" ? s.people!.list.slice(0, 3).map(x => x.home) : [r.home], hit: [], who: r.id, what: 0 };
  };

  it("leaves the residents it touched a little grumpy, and the town a touch less happy", () => {
    const s = town(), before = s.people!.list.map(r => r.mood), h0 = happiness(s.people)!;
    const m = mo(s, "outage");
    const miss = missMoment(s, m, m.until + 1000)!;
    expect(miss).toEqual({ mood: MISS_MOOD.outage, people: 3 });
    s.people!.list.forEach((r, i) => {
      if (m.spots.includes(r.home)) expect(r.mood).toBe(Math.max(Math.min(before[i], MOOD_FLOOR), before[i] + MISS_MOOD.outage!));
      else expect(r.mood).toBe(before[i]);
    });
    expect(happiness(s.people)!).toBeLessThan(h0);
    // (A complaint or a lost dog touches only the one resident.)
    const c = missMoment(s, mo(s, "complaint"), T0 + 31e3)!;
    expect(c.people).toBe(1);
  });

  it("costs nothing for traffic or a festival, or for one that ran out while the game was away", () => {
    const s = town(), before = s.people!.list.map(r => r.mood);
    expect(missMoment(s, mo(s, "traffic"), T0 + 31e3)).toBeNull();
    expect(missMoment(s, mo(s, "festival"), T0 + 31e3)).toBeNull();
    const m = mo(s, "outage");
    expect(missMoment(s, m, m.until + MISS_GRACE_MS + 1)).toBeNull();
    expect(missMoment(s, m, m.until - 1)).toBeNull();
    expect(s.people!.list.map(r => r.mood)).toEqual(before);
  });

  it("never pushes a mood below the floor", () => {
    const s = town();
    for (const r of s.people!.list) r.mood = MOOD_FLOOR;
    const m = mo(s, "outage");
    missMoment(s, m, m.until + 1000);
    for (const r of s.people!.list) expect(r.mood).toBeGreaterThanOrEqual(MOOD_FLOOR);
  });
});
