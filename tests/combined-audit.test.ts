// The lot roles (Homes / Park / Shop) and City Hall's build limits, played together: one lot
// limit (each kind's own), the same numbers everywhere, and no request or goal the town can't do.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { BUSINESSES } from "../src/data/tycoon";
import { BUILD_CATS, capFor, lotCap } from "../src/data/townhall";
import { capHallNeed, capOf, capUsed, lotHallFor, lotRoom, roomAt } from "../src/logic/caps";
import { lotsAllowed, lotsBuilt, propBlock, propHallNeed } from "../src/logic/props";
import { setRole } from "../src/logic/lotroles";
import { cityNeeds, freeLots, nextLotHall } from "../src/logic/purpose";
import { requestOptions } from "../src/logic/townrequest";
import { newAsk } from "../src/logic/asks";
import { needText } from "../src/ui/needs";
import { hallLevel, nextGrowAt, usedFloors } from "../src/logic/tycoon";

const T0 = 1_800_000_000_000;
function town(hall: number): SaveData {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 10; s.tycoon.opening = 0; s.tycoon.coins = 1e15;
  for (const b of BUSINESSES.slice(0, 6)) { s.tycoon.levels[b.id] = 60; s.tycoon.managers.push(b.id); }
  return s;
}
/** Lots built as these kinds, in the order the city grew. */
function build(s: SaveData, roles: ("home" | "shop" | "park")[], lv = 2): string[] {
  const keys = freeLots(s).slice(0, roles.length);
  keys.forEach((k, i) => { setRole(s, k, roles[i]); s.props[k] = lv; });
  return keys;
}

describe("one lot limit: each kind's own", () => {
  it("adds up to the lots City Hall allows, level by level, so the cards and the shop agree", () => {
    for (let h = 1; h <= 12; h++) {
      const s = town(h);
      expect(hallLevel(s)).toBe(h);
      expect(lotRoom(s)).toBe(lotsAllowed(s));
      expect(lotRoom(s)).toBe(lotCap(h));
      // Built up to each limit: no room left, and the next level that has some is the one the cards name.
      const roles = BUILD_CATS.filter(c => c !== "decor").flatMap(c => Array<"home" | "shop" | "park">(capFor(h, c)).fill(c as "home" | "shop" | "park"));
      build(s, roles);
      expect(lotRoom(s)).toBe(0);
      expect(lotsBuilt(s)).toBe(lotsAllowed(s));
      const next = lotHallFor(s);
      expect(next).toBeGreaterThan(h);
      expect(roomAt(s, next)).toBeGreaterThan(0);
      expect(nextLotHall(s)).toBe(next);
    }
  });

  it("lets a town that kept more homes from before the limits still build its park, with the card's numbers", () => {
    // City Hall 2: 3 homes and 1 park. This town built 4 homes under the old rule (2 + Hall lots).
    const s = town(2);
    build(s, ["home", "home", "home", "home"]);
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(capUsed(back, "home")).toBe(4);
    expect(lotsBuilt(back)).toBe(lotsAllowed(back));
    const lot = freeLots(back)[0];
    // The park fits under its own limit (before: refused, "Parks: 0 of 1 ... One more at City Hall Lv 2").
    setRole(back, lot, "park");
    expect(propBlock(back, lot)).toBe("");
    expect(lotRoom(back)).toBe(1);
    // Homes wait for the level whose limit is above four, and the card says that level.
    setRole(back, lot, "home");
    expect(propBlock(back, lot)).toBe("hall");
    expect(propHallNeed(back, lot)).toBe(capHallNeed(back, "home"));
    expect(propHallNeed(back, lot)).toBe(6);
  });
});

describe("requests and needs the town can do", () => {
  it("never asks for more homes in a rush than City Hall has room for", () => {
    // City Hall 3: 3 homes, a shop, a park. Two homes and the park built: one home left.
    const s = town(3);
    build(s, ["home", "home", "park"]);
    expect(capOf(s, "home") - capUsed(s, "home")).toBe(1);
    const rush = requestOptions(s, T0).filter(o => o.kind === "rush");
    for (const r of rush) expect(r.need).toBeLessThanOrEqual(1);
    // Homes full: no rush at all (a shop lot is still free, but a rush is about homes).
    build(s, ["home"]);
    expect(requestOptions(s, T0).some(o => o.kind === "rush")).toBe(false);
  });

  it("has no neighbor ask for a new home while the Homes limit is full", () => {
    const s = town(3);
    build(s, ["home", "home", "home"]);
    expect(lotRoom(s)).toBe(2); // a shop and a park still fit
    const homes = Object.keys(s.props);
    for (let i = 0; i < 40; i++) {
      s.asks = { list: [], next: 0, done: 0 };
      const a = newAsk(s, homes, T0, () => (i + 0.5) / 40);
      expect(a?.kind).not.toBe("home");
    }
  });

  it("says which kind's limit a need waits for", () => {
    const s = town(3);
    build(s, ["home", "home", "home", "park"]);
    const n = cityNeeds(s).find(x => x.role === "home");
    if (n) {
      expect(n.hall).toBe(capHallNeed(s, "home"));
      expect(needText(n).sub).toBe(`More homes at City Hall Lv ${capHallNeed(s, "home")}`);
    }
    const p = cityNeeds(s).find(x => x.role === "park");
    if (p) expect(needText(p).sub).toBe(`Another park at City Hall Lv ${capHallNeed(s, "park")}`);
  });
});

describe("a brand-new town", () => {
  it("has no empty lot until its businesses grow, so nothing asks for a home on one yet", () => {
    const s = defaultSave();
    s.tycoon.tips = 3; s.tycoon.levels = { coffee: 3, flowers: 1 }; s.tycoon.managers = ["coffee"];
    expect(freeLots(s)).toEqual([]);
    // (The Build shop says when lots come: at this many business levels.)
    expect(nextGrowAt(s)).toBe(40);
    expect(usedFloors(s)).toBeLessThan(nextGrowAt(s));
    for (let i = 0; i < 20; i++) {
      s.asks = { list: [], next: 0, done: 0 };
      expect(newAsk(s, ["t:0,0"], T0, () => (i + 0.5) / 20)?.kind).not.toBe("home");
    }
    // Forty levels on, the grid has lots to build on.
    s.tycoon.levels = { coffee: 30, flowers: 10 };
    expect(freeLots(s).length).toBeGreaterThan(0);
  });
});
