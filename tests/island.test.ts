// The story's end and the new island (logic/island.ts, data/story.ts, ui/finale.ts's numbers).
import { describe, expect, it } from "vitest";
import { CHAPTERS, CHAPTERS_V } from "../src/data/chapters";
import { HALL_BEATS, HALL_TITLES, ISLAND_BONUS, LAST_HALL, NEIGHBOR_BEATS } from "../src/data/story";
import { ISLAND_HALL, islandOpen } from "../src/logic/gates";
import { addPlay, cityComplete, cityStats, newIsland, PLAY_STEP_MAX } from "../src/logic/island";
import { finishGems, gemsFromEarnings } from "../src/logic/prestige";
import { GEM_BONUS } from "../src/data/tycoon";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { hallLevel, multiplier, perSecond } from "../src/logic/tycoon";
import { ES } from "../src/i18n/es";
import { DE } from "../src/i18n/de";
import { FR } from "../src/i18n/fr";
import { PT } from "../src/i18n/pt";
import { simulate } from "../scripts/pacing-model";

const NOW = 1_800_000_000_000;

/** A save that has finished the whole story, with a bit of everything in it. */
function complete(): SaveData {
  const s = normalize(defaultSave());
  s.chapters = { done: CHAPTERS.length, seen: CHAPTERS.length - 1, v: CHAPTERS_V };
  const ty = s.tycoon;
  ty.coins = 5e12; ty.lifetime = 9e13; ty.gems = 40; ty.eras = 1; ty.boost = true; ty.rankBest = 6;
  ty.levels = { coffee: 300, flowers: 250, bakery: 200 }; ty.managers = ["coffee", "flowers", "bakery"];
  ty.evolved = { coffee: 4 }; ty.upgrades = ["u1"]; ty.vault = 2; ty.offices = 3; ty.builders = 2;
  ty.advisors = ["a1"]; ty.picks = 1; ty.goldenAll = 40; ty.built = 120; ty.tips = 60;
  ty.builds = [{ kind: "home", id: "g:1,1", start: NOW, end: NOW + 1e5 }];
  s.props = { "g:1,1": 4, "t:2,0": 3 }; s.land = ["meadow", "lakeside"]; s.annex = { pick: "lookout" };
  s.placed = { fountain: "g:2,2", garden: "" };
  s.cafe.terrace = 2; s.cafe.done = ["flowers"];
  s.bonusMarks = ["g:9:0"];
  s.crystals = 321; s.decor = ["lanterns"]; s.album = ["cafe"]; s.cityTrophies = ["t1"]; s.profile.trophies = ["p1"];
  s.paints = ["mint"]; s.purchases = ["p"]; s.scrapbook = { "6": NOW - 1e9 };
  s.settings.music = false; s.settings.lang = "de";
  s.cityName = "Pipton"; s.seenFeatures = ["name-city", "ty-city"];
  s.isle = { at: NOW - 5e9, play: 7.2e6, base: 1e13, seen: true, names: [] };
  return s;
}

describe("the end of the story", () => {
  it("is the last chapter done, at the City Hall's last level", () => {
    const s = complete();
    expect(cityComplete(s)).toBe(true);
    expect(hallLevel(s)).toBe(LAST_HALL);
    expect(ISLAND_HALL).toBe(LAST_HALL);
    expect(LAST_HALL).toBe(CHAPTERS.length + 1);
    expect(islandOpen(s)).toBe(true);
    s.chapters.done--;
    expect(cityComplete(s)).toBe(false);
    expect(islandOpen(s)).toBe(false);
  });

  it("gives every City Hall level a title and a short Pip line, in every language", () => {
    expect(HALL_TITLES.length).toBe(LAST_HALL + 1);
    expect(HALL_BEATS.length).toBe(LAST_HALL + 1);
    for (let lv = 1; lv <= LAST_HALL; lv++) {
      const title = HALL_TITLES[lv], beat = HALL_BEATS[lv];
      expect(beat.length).toBeGreaterThan(10);
      // (One or two short lines: read in a second, over a celebration.)
      expect(beat.length).toBeLessThanOrEqual(90);
      for (const d of [ES, DE, FR, PT]) { expect(d[title], title).toBeTruthy(); expect(d[beat], beat).toBeTruthy(); }
    }
    expect(new Set(HALL_TITLES.slice(1)).size).toBe(LAST_HALL);
  });

  it("gives the first neighbor a short line of their own from City Hall 3 to the end, in every language", () => {
    expect(NEIGHBOR_BEATS.length).toBe(LAST_HALL + 1);
    for (let lv = 3; lv <= LAST_HALL; lv++) {
      const line = NEIGHBOR_BEATS[lv];
      expect(line.length).toBeGreaterThan(10);
      expect(line.length).toBeLessThanOrEqual(90);
      for (const d of [ES, DE, FR, PT]) expect(d[line], line).toBeTruthy();
    }
    expect(new Set(NEIGHBOR_BEATS.slice(3)).size).toBe(LAST_HALL - 2);
  });

  it("counts this island's numbers for the complete card", () => {
    const s = complete();
    const st = cityStats(s);
    expect(st).toMatchObject({ businesses: 3, districts: 2, golden: 40, managers: 3, islands: 0, playMs: 7.2e6 });
    expect(st.earned).toBe(9e13 - 1e13);
    expect(st.homes).toBeGreaterThan(0);
    addPlay(s, 10e3);
    addPlay(s, 5 * 3600e3); // (a phone asleep: one step counts at most PLAY_STEP_MAX)
    addPlay(s, -5);
    expect(cityStats(s).playMs).toBe(7.2e6 + 10e3 + PLAY_STEP_MAX);
  });
});

describe("a new island", () => {
  it("can't start before the story is done", () => {
    const s = complete();
    s.chapters.done = CHAPTERS.length - 1;
    const before = JSON.stringify(s);
    expect(newIsland(s, NOW)).toBe(0);
    expect(JSON.stringify(s)).toBe(before);
  });

  it("starts the town over, from a little hamlet", () => {
    const s = complete();
    expect(newIsland(s, NOW)).toBeGreaterThan(0);
    const ty = s.tycoon;
    expect(hallLevel(s)).toBe(1);
    expect(s.chapters).toEqual({ done: 0, seen: -1, v: CHAPTERS_V });
    expect(ty.coins).toBe(0);
    expect(ty.levels).toEqual({ coffee: 1 });
    expect(ty.managers).toEqual([]);
    expect(ty.evolved).toEqual({});
    expect(ty.upgrades).toEqual([]);
    expect(ty.vault).toBe(0);
    expect(ty.offices).toBe(0);
    expect(ty.builds).toEqual([]);
    expect(ty.rankBest).toBe(0);
    // (The City Hall's counted goals start over too, or they'd be done before they're asked.)
    expect(ty.goldenAll).toBe(0);
    expect(ty.built).toBe(0);
    expect(s.props).toEqual({});
    expect(s.land).toEqual([]);
    expect(s.annex.pick).toBe("");
    expect(s.cafe.terrace).toBe(0);
    expect(s.cafe.done).toEqual([]);
    expect(s.bonusMarks).toEqual([]);
    // A new name for the new island (Pip asks again), the old one remembered.
    expect(s.cityName).toBe("");
    expect(s.seenFeatures).not.toContain("name-city");
    expect(s.seenFeatures).toContain("ty-city");
    expect(s.isle).toEqual({ at: NOW, play: 0, base: 9e13, seen: false, names: ["Pipton"] });
    // A grand opening, and no tutorial again.
    expect(ty.opening).toBeGreaterThan(NOW);
    expect(ty.tips).toBeGreaterThanOrEqual(3);
    expect(cityComplete(s)).toBe(false);
    expect(cityStats(s).earned).toBe(0);
  });

  it("keeps what was paid for and collected", () => {
    const s = complete();
    newIsland(s, NOW);
    const ty = s.tycoon;
    expect(s.islands).toBe(1);
    expect(s.crystals).toBe(321);
    // (The gems held, the gems the earnings are worth, and the finishing bonus on top.)
    const earned = gemsFromEarnings(9e13);
    expect(ty.gems).toBe(earned + finishGems(earned));
    expect(s.isleGems).toBe(finishGems(earned));
    expect(ty.eras).toBe(1);
    expect(ty.boost).toBe(true);
    expect(ty.builders).toBe(2);
    expect(ty.advisors).toEqual(["a1"]);
    expect(ty.picks).toBe(1);
    expect(ty.lifetime).toBe(9e13);
    expect(s.decor).toEqual(["lanterns"]);
    // (Decorations owned stay owned, put away for the new island.)
    expect(s.placed).toEqual({ fountain: "", garden: "" });
    expect(s.album).toEqual(["cafe"]);
    expect(s.cityTrophies).toEqual(["t1"]);
    expect(s.profile.trophies).toEqual(["p1"]);
    expect(s.paints).toEqual(["mint"]);
    expect(s.purchases).toEqual(["p"]);
    expect(s.scrapbook).toEqual({ "6": NOW - 1e9 });
    expect(s.settings.music).toBe(false);
    expect(s.settings.lang).toBe("de");
  });

  it("counts islands up, and survives a save and load", () => {
    const s = complete();
    newIsland(s, NOW);
    s.chapters.done = CHAPTERS.length;
    s.cityName = "Seaview";
    newIsland(s, NOW + 1);
    expect(s.islands).toBe(2);
    expect(s.isle?.names).toEqual(["Pipton", "Seaview"]);
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.islands).toBe(2);
    expect(back.isle).toEqual(s.isle);
    expect(back.tycoon.levels).toEqual({ coffee: 1 });
    expect(back.chapters.done).toBe(0);
  });
});

describe("the island bonus", () => {
  it("is paid in Sky Gems: at least ISLAND_BONUS more on everything", () => {
    const s = complete();
    const a = multiplier(s, NOW, false);
    const gems = s.tycoon.gems;
    newIsland(s, NOW);
    // (Compared with the gems alone, the finishing bonus adds ISLAND_BONUS.)
    const earned = gemsFromEarnings(9e13);
    expect(1 + s.tycoon.gems * GEM_BONUS).toBeGreaterThanOrEqual((1 + earned * GEM_BONUS) * (1 + ISLAND_BONUS) - 1e-9);
    expect(1 + s.tycoon.gems * GEM_BONUS).toBeLessThan((1 + earned * GEM_BONUS) * (1 + ISLAND_BONUS) + GEM_BONUS);
    expect(s.tycoon.gems).toBeGreaterThan(gems);
    expect(a).toBeGreaterThan(0);
  });

  it("is not counted twice: islands alone add nothing to what businesses earn", () => {
    const a = defaultSave(), b = defaultSave();
    a.tycoon.levels = b.tycoon.levels = { coffee: 40, flowers: 20 };
    a.tycoon.managers = b.tycoon.managers = ["coffee", "flowers"];
    a.tycoon.last = b.tycoon.last = NOW;
    b.islands = 2;
    expect(multiplier(b, NOW, false)).toBeCloseTo(multiplier(a, NOW, false), 9);
    b.tycoon.gems = 25;
    expect(perSecond(b, NOW, false) / perSecond(a, NOW, false)).toBeCloseTo(1 + 25 * GEM_BONUS, 6);
  });
});

describe("old saves", () => {
  it("load with no islands and a fresh island record", () => {
    const old = JSON.parse(JSON.stringify(defaultSave()));
    delete old.islands; delete old.isle;
    old.tycoon.lifetime = 5e6;
    const s = normalize(old);
    expect(s.islands).toBe(0);
    expect(s.isle).toEqual({ at: 0, play: 0, base: 0, seen: false, names: [] });
    expect(s.isleGems).toBe(0);
    // (Everything earned so far counts toward this island's total.)
    expect(cityStats(s).earned).toBe(5e6);
  });

  it("finished before the finale existed: the finale still plays once", () => {
    const old = JSON.parse(JSON.stringify(complete()));
    delete old.islands; delete old.isle;
    const s = normalize(old);
    expect(cityComplete(s)).toBe(true);
    expect(s.isle?.seen).toBe(false);
  });

  it("clean up broken values", () => {
    const s = normalize({ islands: -4, isle: { at: "x", play: -1, base: 1e99, seen: "yes", names: [1, "ok", "x".repeat(40)] }, tycoon: { lifetime: 100 } });
    expect(s.islands).toBe(0);
    expect(s.isle).toEqual({ at: 0, play: 0, base: 100, seen: false, names: ["ok"] });
    expect(normalize({ islands: 2.7 }).islands).toBe(2);
    expect(normalize({ islands: "3" }).islands).toBe(0);
  });
});

describe("a second island's pace", () => {
  // (The same player as tests/pacing.test.ts, through the first day, with one island's bonus.
  // A big step keeps it quick. Later levels wait on golden customers and the night's sleep
  // as much as on cash: the bonus helps less there, as it should.)
  const base = simulate({ days: 1, dt: 6, quiet: true });
  const again = simulate({ days: 1, dt: 6, quiet: true, prep: s => { s.islands = 1; s.tycoon.gems = s.isleGems = finishGems(0); } });
  it("is faster, but still a real climb", () => {
    // (Each level through Hall 5 comes sooner, but never in under half the time it took the
    // first time round: the first day is still a day of play.)
    for (let n = 3; n <= 5; n++) {
      expect(again.hall[n]).toBeLessThanOrEqual(base.hall[n]);
      expect(again.hall[n]).toBeGreaterThanOrEqual(base.hall[n] * 0.5);
    }
    expect(again.hall[5]).toBeLessThan(base.hall[5] * 0.9);
    expect(again.hall[5]).toBeGreaterThanOrEqual(60);
  });
});
