// One way to start over (logic/prestige.ts): a move to a new island, early (what a New Era
// was) or after the finale (with a finishing bonus), both for Sky Gems; and old saves, whose
// islands' +25% each become Sky Gems with nothing lost.
import { describe, expect, it } from "vitest";
import { CHAPTERS, CHAPTERS_V } from "../src/data/chapters";
import { ISLAND_BONUS } from "../src/data/story";
import { GEM_BONUS } from "../src/data/tycoon";
import { newIsland } from "../src/logic/island";
import { earnedGemsHeld, finishGems, gemPct, gemsFromEarnings, mergeIslandBonus, moveGems, movePlan, movesMade } from "../src/logic/prestige";
import { nudgeGems } from "../src/logic/eranudge";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { eraGems, multiplier, newEra } from "../src/logic/tycoon";

const NOW = 1_800_000_000_000;

/** An old save (from before the merge): no `isleGems`, with islands and gems. */
function oldSave(islands: number, gems: number, lifetime = 5e13): Record<string, unknown> {
  const s = JSON.parse(JSON.stringify(defaultSave()));
  delete s.isleGems;
  s.islands = islands;
  s.tycoon.gems = gems; s.tycoon.eras = 2; s.tycoon.lifetime = lifetime;
  s.tycoon.levels = { coffee: 40, flowers: 20 }; s.tycoon.managers = ["coffee", "flowers"]; s.tycoon.last = NOW;
  return s;
}
/** What everything earned before the merge: the gems, times +25% for each island. */
const oldMult = (gems: number, islands: number) => (1 + gems * GEM_BONUS) * (1 + ISLAND_BONUS * islands);

describe("old saves", () => {
  it("turn every finished island into Sky Gems worth at least as much", () => {
    for (const [islands, gems] of [[1, 0], [1, 40], [2, 13], [3, 250], [7, 1234]]) {
      const s = normalize(oldSave(islands, gems));
      expect(s.islands).toBe(islands);
      expect(s.tycoon.eras).toBe(2);
      expect(s.isleGems).toBe(finishGems(gems, islands));
      expect(s.tycoon.gems).toBe(gems + finishGems(gems, islands));
      const now = 1 + s.tycoon.gems * GEM_BONUS;
      expect(now).toBeGreaterThanOrEqual(oldMult(gems, islands) - 1e-9);
      // (And not much more: less than one gem's worth over.)
      expect(now).toBeLessThan(oldMult(gems, islands) + GEM_BONUS + 1e-9);
    }
  });

  it("earn at least as much as before, business by business", () => {
    const raw = oldSave(2, 40);
    const s = normalize(raw);
    // (The old sum, worked out on the same save without the conversion: gems × islands.)
    const same = normalize({ ...oldSave(0, 40), isleGems: 0 });
    same.tycoon.levels = s.tycoon.levels; same.tycoon.managers = s.tycoon.managers;
    expect(multiplier(s, NOW, false)).toBeGreaterThanOrEqual(multiplier(same, NOW, false) * (1 + 2 * ISLAND_BONUS) - 1e-9);
  });

  it("keep the gems their earnings are still worth: the converted ones don't count against it", () => {
    const before = oldSave(1, 40, 9e13);
    const owed = gemsFromEarnings(9e13) - 40;
    const s = normalize(before);
    expect(earnedGemsHeld(s)).toBe(40);
    expect(eraGems(s)).toBe(owed);
    expect(nudgeGems(s)).toBe(owed);
    expect(newEra(s, NOW)).toBe(owed);
    expect(s.tycoon.gems).toBe(gemsFromEarnings(9e13) + finishGems(40, 1));
  });

  it("are converted once: loading again changes nothing", () => {
    const s = normalize(oldSave(2, 40));
    const again = normalize(JSON.parse(JSON.stringify(s)));
    expect(again.tycoon.gems).toBe(s.tycoon.gems);
    expect(again.isleGems).toBe(s.isleGems);
    const third = normalize(JSON.parse(JSON.stringify(again)));
    expect(third.tycoon.gems).toBe(s.tycoon.gems);
  });

  it("with no islands, or from before the islands, gain nothing and lose nothing", () => {
    const s = normalize(oldSave(0, 77));
    expect(s.tycoon.gems).toBe(77);
    expect(s.isleGems).toBe(0);
    const older = oldSave(0, 5);
    delete older.islands; delete older.isle;
    const o = normalize(older);
    expect(o.tycoon.gems).toBe(5);
    expect(o.isleGems).toBe(0);
  });

  it("clean up a broken count of finishing gems", () => {
    expect(normalize({ ...oldSave(0, 10), isleGems: 999 }).isleGems).toBe(10);
    expect(normalize({ ...oldSave(0, 10), isleGems: -3 }).isleGems).toBe(0);
    expect(normalize({ ...oldSave(0, 10), isleGems: 2.9 }).isleGems).toBe(2);
    // (A value that isn't a number is a save from before: converted from its islands.)
    expect(normalize({ ...oldSave(1, 10), isleGems: "x" }).isleGems).toBe(finishGems(10, 1));
  });

  it("is the same sum the merge uses for a finale", () => {
    const s = defaultSave();
    s.tycoon.gems = 30;
    s.islands = 1;
    expect(mergeIslandBonus(s, undefined)).toBe(finishGems(30));
    expect(mergeIslandBonus(s, s.isleGems)).toBe(0);
  });
});

/** A save at the end of the story. */
function done(): SaveData {
  const s = normalize(defaultSave());
  s.chapters = { done: CHAPTERS.length, seen: CHAPTERS.length - 1, v: CHAPTERS_V };
  s.tycoon.lifetime = 4e13; s.tycoon.gems = 100; s.tycoon.eras = 1;
  return s;
}

describe("a move to a new island", () => {
  it("before the finale is the early, smaller one: the earned gems only, the City Hall stays", () => {
    const s = done();
    s.chapters.done = 6;
    const p = movePlan(s, false);
    expect(p).toMatchObject({ full: false, bonus: 0, earned: moveGems(s) });
    expect(p.gems).toBe(gemsFromEarnings(4e13) - 100);
    expect(newEra(s, NOW)).toBe(p.gems);
    expect(s.chapters.done).toBe(6);
    expect(movesMade(s)).toBe(2);
    expect(s.isleGems).toBe(0);
  });

  it("after the finale is the full one: the same earned gems and a finishing bonus", () => {
    const s = done();
    const early = movePlan(s, false), full = movePlan(s, true);
    expect(full.earned).toBe(early.earned);
    expect(full.bonus).toBe(finishGems(100 + early.earned));
    expect(full.gems).toBeGreaterThan(early.gems);
    expect(newIsland(s, NOW)).toBe(full.gems);
    expect(s.tycoon.gems).toBe(100 + full.gems);
    expect(s.isleGems).toBe(full.bonus);
    expect(s.chapters.done).toBe(0);
    expect(movesMade(s)).toBe(2);
    // (Right after a move there's nothing more to collect from the same earnings.)
    expect(moveGems(s)).toBe(0);
    expect(full.after).toBe(gemPct(s.tycoon.gems));
  });

  it("never pays the same earnings twice, early move or full", () => {
    const s = done();
    s.chapters.done = 3;
    newEra(s, NOW);
    s.chapters.done = CHAPTERS.length;
    const p = movePlan(s, true);
    expect(p.earned).toBe(0);
    expect(p.bonus).toBeGreaterThan(0);
  });

  it("counts every move in the island number", () => {
    const s = defaultSave();
    expect(movesMade(s)).toBe(0);
    s.tycoon.eras = 2; s.islands = 3;
    expect(movesMade(s)).toBe(5);
  });
});
