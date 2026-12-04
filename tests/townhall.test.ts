import { describe, expect, it } from "vitest";
import { defaultSave, normalize } from "../src/logic/save";
import { BUILD_CATS, HALL_CAPS, capFor, classHall, hallForCap, lotCap } from "../src/data/townhall";
import { capHallNeed, capRoom, capUsed } from "../src/logic/caps";
import { lotsFor, propBlock, propCap, upgradeProp } from "../src/logic/props";
import { setRole } from "../src/logic/lotroles";
import { PLACE_ITEMS, buyPlace, movePlace, storePlace } from "../src/logic/placedecor";
import { startBuild } from "../src/logic/builds";
import { BUSINESSES } from "../src/data/tycoon";
import { CHAPTERS } from "../src/data/chapters";
import { hallLevel } from "../src/logic/tycoon";

const ready = (done = 0) => { const s = defaultSave(); s.tycoon.levels = { [BUSINESSES[0].id]: 5 }; s.tycoon.tips = 3; s.tycoon.opening = 0; s.chapters.done = done; s.tycoon.coins = 1e15; return s; };
/** A lot built with a role, as a finished build leaves it. */
const built = (s: ReturnType<typeof ready>, key: string, role: "home" | "shop" | "park") => { setRole(s, key, role); s.props[key] = 1; };

describe("City Hall's build limits", () => {
  it("never shrink from one level to the next, and homes, shops and parks add up to the lots", () => {
    for (let h = 1; h <= 14; h++) {
      for (const c of BUILD_CATS) expect(capFor(h + 1, c)).toBeGreaterThanOrEqual(capFor(h, c));
      expect(lotCap(h)).toBe(lotsFor(h));
      // (The same lots as before the limits: two plus the City Hall's level.)
      expect(lotsFor(h)).toBe(2 + h);
    }
    expect(HALL_CAPS.length).toBe(CHAPTERS.length + 1);
  });

  it("give every City Hall level something new to build", () => {
    for (let h = 2; h <= HALL_CAPS.length; h++) {
      const more = BUILD_CATS.some(c => capFor(h, c) > capFor(h - 1, c));
      const decor = PLACE_ITEMS.some(it => !it.won && it.hall === h);
      expect(more || decor, `City Hall ${h}`).toBe(true);
    }
  });

  it("open grander buildings with the City Hall: the high-class landmarks come last", () => {
    expect(classHall(2)).toBe(1);
    expect(classHall(5)).toBe(4);
    const lux = PLACE_ITEMS.filter(it => ["luxhotel", "mansion", "goldtower"].includes(it.id));
    expect(lux.map(it => it.hall)).toEqual([8, 9, 10]);
    for (const it of lux) expect(it.cash).toBeGreaterThan(PLACE_ITEMS.find(p => p.id === "airport")!.cash);
    // (A building can grow one class above the City Hall's level.)
    const s = ready(2);
    expect(propCap(s)).toBe(4);
  });

  it("let a kind be built only while there's room for it", () => {
    const s = ready(1); // City Hall 2: 3 homes, 0 shops, 1 park
    expect(hallLevel(s)).toBe(2);
    for (let i = 0; i < 3; i++) built(s, `g:${i},9`, "home");
    expect(capUsed(s, "home")).toBe(3);
    expect(capRoom(s, "home")).toBe(false);
    expect(propBlock(s, "g:5,5")).toBe("hall");
    expect(capHallNeed(s, "home")).toBe(hallForCap("home", 3));
    expect(capHallNeed(s, "home")).toBe(4);
    // The park still fits; a shop waits for City Hall 3.
    setRole(s, "g:5,5", "park");
    expect(propBlock(s, "g:5,5")).toBe("");
    setRole(s, "g:5,5", "shop");
    expect(propBlock(s, "g:5,5")).toBe("hall");
    expect(capHallNeed(s, "shop")).toBe(3);
  });

  it("count a lot being built, so two builders can't overrun a limit", () => {
    const s = ready(1), now = 1e12;
    s.tycoon.builders = 2;
    built(s, "g:0,9", "home"); built(s, "g:1,9", "home");
    setRole(s, "g:2,9", "home");
    expect(startBuild(s, "home", "g:2,9", now)).toBe("ok");
    expect(capUsed(s, "home")).toBe(3);
    setRole(s, "g:3,9", "home");
    expect(startBuild(s, "home", "g:3,9", now)).toBe("locked");
  });

  it("keep everything a town built before the limits, and only stop it adding more", () => {
    const s = ready(1);
    // Four homes at City Hall 2 (the old rule allowed four lots of anything).
    for (let i = 0; i < 4; i++) built(s, `g:${i},9`, "home");
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(Object.keys(back.props).filter(k => k.startsWith("g:") && back.props[k] >= 1)).toHaveLength(4);
    expect(capUsed(back, "home")).toBe(4);
    // They still grow as before...
    expect(upgradeProp(back, "g:0,9", 1e12)).toBe("ok");
    // ...but a fifth waits for the City Hall level whose limit is above four.
    expect(propBlock(back, "g:7,7")).toBe("hall");
    expect(capHallNeed(back, "home")).toBe(6);
  });

  it("limit decorations standing at once, and putting one away frees its place", () => {
    const s = ready(1); // City Hall 2: one decoration
    expect(buyPlace(s, "pocketpark", "g:0,9")).toBe("ok");
    s.chapters.done = 2; // City Hall 3: three, and the fountain and garden open
    expect(buyPlace(s, "fountain", "g:1,9")).toBe("ok");
    expect(buyPlace(s, "garden", "g:2,9")).toBe("ok");
    s.chapters.done = 3; s.placed.gingerbread = "";
    // City Hall 4 allows four: one more fits.
    expect(movePlace(s, "gingerbread", "g:3,9")).toBe(true);
    expect(buyPlace(s, "statue", "g:4,9")).toBe("full");
    // Moving one that stands is always fine; putting one away makes room.
    expect(movePlace(s, "fountain", "g:5,9")).toBe(true);
    expect(storePlace(s, "garden")).toBe(true);
    expect(buyPlace(s, "statue", "g:4,9")).toBe("ok");
    expect(capUsed(s, "decor")).toBe(4);
  });

  it("leave the story's decoration goal reachable at its City Hall level", () => {
    // Chapter 3 ("The City", worked on at City Hall 3) asks for 3 decorations.
    const ch = CHAPTERS[2], g = ch.goals.find(x => x.kind === "decor");
    expect(g).toBeTruthy();
    expect(capFor(3, "decor")).toBeGreaterThanOrEqual(g!.need);
    expect(PLACE_ITEMS.filter(it => !it.won && it.hall <= 3).length).toBeGreaterThanOrEqual(g!.need);
  });
});
