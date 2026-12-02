// The City Album: its pages' progress, rewards paid once, postcards and their skies, and older
// saves (the old tap-to-find album, the building book) carried over.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize } from "../src/logic/save";
import { BUSINESSES } from "../src/data/tycoon";
import { LAND } from "../src/data/land";
import { ALBUM_KINDS } from "../src/data/sights";
import { addDesigns, BOOK_CRYSTALS, DESIGN_LEVELS, DESIGNS_PER_LEVEL } from "../src/logic/collection";
import {
  addCard, albumNews, albumPage, albumPages, albumState, CARD_SUBJECTS, cardForSight, claimPage, markSeen, PAGE_CRYSTALS, RARE_FINDS,
  sightSlot, SIGHT_SLOTS, skyNow, syncAlbum,
} from "../src/logic/cityalbum";
import { GATE_HALL } from "../src/logic/gates";

/** A save at City Hall level `hall`. */
function at(hall: number) {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 3;
  return s;
}

describe("City Album pages", () => {
  it("counts each page's progress", () => {
    const s = at(3);
    s.tycoon.levels = { coffee: 3, flowers: 1, bakery: 0 };
    s.land = ["meadow"];
    s.album = ["park", "home", "th-seawheel"];
    syncAlbum(s, false);
    const p = Object.fromEntries(albumPages(s, true).map(x => [x.id, x]));
    expect(p.biz.have).toBe(2);
    expect(p.biz.total).toBe(BUSINESSES.length);
    expect(p.dist).toMatchObject({ have: 1, total: LAND.length });
    // The Seafront's big wheel fills the Seafront lighthouse's place.
    expect(p.sights).toMatchObject({ have: 3, total: SIGHT_SLOTS.length });
    expect(sightSlot("th-seawheel")).toBe("th-seafront");
    expect(p.cards).toMatchObject({ have: 0, total: CARD_SUBJECTS.length });
    expect(p.rare).toMatchObject({ have: 0, total: RARE_FINDS.length });
    expect(p.buildings.total).toBe(DESIGN_LEVELS * DESIGNS_PER_LEVEL);
    expect(Object.values(p).every(x => !x.ready)).toBe(true);
  });

  it("keeps what was collected through a New Era", () => {
    const s = at(3);
    s.tycoon.levels = { coffee: 1, flowers: 1, fishmarket: 1 };
    s.land = ["meadow"];
    syncAlbum(s, false);
    s.tycoon.levels = { coffee: 1 };
    s.land = [];
    syncAlbum(s, false);
    expect(albumPage(s, "biz").have).toBe(3);
    expect(albumPage(s, "dist").have).toBe(1);
  });

  it("pays a finished page once", () => {
    const s = at(3);
    s.land = LAND.map(l => l.id);
    syncAlbum(s, false);
    expect(albumPage(s, "dist").ready).toBe(true);
    expect(albumNews(s, true)).toBe(true);
    const before = s.crystals;
    expect(claimPage(s, "dist")).toBe(PAGE_CRYSTALS.dist);
    expect(s.crystals).toBe(before + PAGE_CRYSTALS.dist);
    expect(claimPage(s, "dist")).toBe(0);
    expect(s.crystals).toBe(before + PAGE_CRYSTALS.dist);
    expect(albumPage(s, "dist")).toMatchObject({ ready: false, paid: true });
    // A page that isn't finished pays nothing.
    expect(claimPage(s, "biz")).toBe(0);
    // ...and it stays paid after a save and load.
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(claimPage(back, "dist")).toBe(0);
    expect(back.calbum?.dist.length).toBe(LAND.length);
  });

  it("pays the Buildings page through the book (once, like before)", () => {
    const s = at(3);
    const all: string[] = [];
    for (let l = 1; l <= DESIGN_LEVELS; l++) for (let i = 0; i < DESIGNS_PER_LEVEL; i++) all.push(`${l}:${i}`);
    addDesigns(s, all);
    expect(albumPage(s, "buildings").ready).toBe(true);
    expect(claimPage(s, "buildings")).toBe(BOOK_CRYSTALS);
    expect(claimPage(s, "buildings")).toBe(0);
    // The rows still pay on their own.
    expect(albumPage(s, "buildings").ready).toBe(true);
  });

  it("marks what's new until the page is looked at", () => {
    const s = at(3);
    s.land = ["meadow"];
    syncAlbum(s, false);
    expect(albumPage(s, "dist").isNew).toBe(true);
    markSeen(s, "dist");
    expect(albumPage(s, "dist").isNew).toBe(false);
    s.land.push("lakeside");
    syncAlbum(s, false);
    expect(albumPage(s, "dist").isNew).toBe(true);
  });

  it("shows only the Buildings page before City Hall level 3", () => {
    expect(GATE_HALL.album).toBe(3);
    const s = at(2);
    expect(albumPages(s, false).map(p => p.id)).toEqual(["buildings"]);
    s.land = ["meadow"];
    // (No postcards are due while the album is closed.)
    expect(syncAlbum(s, false)).toEqual([]);
    expect(albumNews(s, false)).toBe(false);
  });
});

describe("city postcards", () => {
  it("sends one for each district and landmark once it opens", () => {
    const s = at(3);
    s.land = ["meadow", "canal"];
    const due = syncAlbum(s, true);
    // The two districts, and Maple Grove's clock tower (it goes up at City Hall level 3).
    expect(due.sort()).toEqual(["d:canal", "d:meadow", "q:grove"]);
    for (const id of due) expect(addCard(s, id, "day")).toBe(true);
    expect(syncAlbum(s, true)).toEqual([]);
    expect(albumPage(s, "cards").have).toBe(3);
    s.chapters.done = 5; // Hall 6: the Seafront's and Midtown's landmarks are up.
    expect(syncAlbum(s, true).sort()).toEqual(["q:midtown", "q:seafront"]);
  });

  it("collects each sky once, and a tapped landmark adds another sky's view", () => {
    const s = at(3);
    s.land = ["meadow"];
    addCard(s, "d:meadow", "day");
    expect(addCard(s, "d:meadow", "day")).toBe(false);
    expect(cardForSight(s, "th-marina")).toBe("d:meadow");
    expect(cardForSight(s, "th-palace")).toBe(""); // no Cloud Kingdom card yet
    expect(addCard(s, "d:meadow", "snow")).toBe(true);
    expect(albumState(s).cards["d:meadow"]).toEqual(["day", "snow"]);
    // A second view counts as new on the page, but not as another postcard.
    expect(albumPage(s, "cards").have).toBe(1);
    expect(RARE_FINDS.find(r => r.id === "sky-snow")!.got(s)).toBe(true);
    expect(addCard(s, "d:nowhere", "day")).toBe(false);
  });

  it("picks the sky from the weather, then the hour", () => {
    expect(skyNow("snow", 12)).toBe("snow");
    expect(skyNow("rain", 22)).toBe("rain");
    expect(skyNow("clear", 18)).toBe("sunset");
    expect(skyNow("clear", 23)).toBe("night");
    expect(skyNow("clear", 3)).toBe("night");
    expect(skyNow("clear", 10)).toBe("day");
  });
});

describe("older saves", () => {
  it("start the album from what they already have", () => {
    const s = normalize({ chapters: { done: 4 }, land: ["meadow", "lakeside"], tycoon: { econ: 2, levels: { coffee: 5, flowers: 2, fishmarket: 1 } }, album: ["park"] });
    expect(s.calbum).toBeUndefined();
    expect(albumPage(s, "biz").have).toBe(3);
    expect(albumPage(s, "dist").have).toBe(2);
    expect(albumPage(s, "sights").have).toBe(1);
    expect(s.calbum?.paid).toEqual([]);
  });

  it("count an old album that was finished (and paid then) as paid", () => {
    const s = normalize({ chapters: { done: 4 }, album: [...ALBUM_KINDS] });
    expect(albumState(s).paid).toContain("sights");
    // The landmarks added since still fill the page, but it doesn't pay twice.
    s.album.push("th-grove", "th-seawheel", "th-midtown");
    expect(albumPage(s, "sights")).toMatchObject({ have: SIGHT_SLOTS.length, ready: false, paid: true });
    expect(claimPage(s, "sights")).toBe(0);
  });

  it("keep the building book's rewards", () => {
    const s = normalize({ collection: { seen: ["1:0", "1:1"], paid: [1, 0] } });
    expect(s.collection.paid).toEqual([1, 0]);
    expect(albumState(s).paid).toContain("buildings");
    expect(albumPage(s, "buildings")).toMatchObject({ have: 2, paid: true });
  });

  it("clean a broken album", () => {
    const s = normalize({ calbum: { biz: ["coffee", "nope", 4], dist: ["meadow", "mars"], cards: { "d:meadow": ["day", "fog"], "x:y": ["day"], "d:canal": [] }, paid: ["dist", "bogus"], seen: { biz: 3, zz: 1, dist: "x" } } });
    expect(s.calbum).toEqual({ biz: ["coffee"], dist: ["meadow"], cards: { "d:meadow": ["day"] }, paid: ["dist"], seen: { biz: 3 } });
  });
});
