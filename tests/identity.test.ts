// The town's identity (logic/identity.ts): a direction at City Hall 3, specialties at 5 and 7,
// a change of direction for a price, effects the town model and the earnings feel, and old
// saves that load without one.
import { describe, expect, it } from "vitest";
import { defaultSave, normalize, type SaveData } from "../src/logic/save";
import { GATE_HALL, gateOpen, gatesAt } from "../src/logic/gates";
import {
  CHANGE_CRYSTALS, CHANGE_FREE_MS, IDENTITIES, IDENTITY, SPEC_HALL, changePrice, chooseIdentity, chooseSpec, idFx, identityAllMult, identityBizMult, identityDue,
  identityLook, identityTipMult, identityVisitMult, normalizeIdentity,
} from "../src/logic/identity";
import { PARK_RENT, rentUnits, setRole, townModel, visitGapMult } from "../src/logic/lotroles";
import { freeLots } from "../src/logic/purpose";
import { bizMult, tipMult } from "../src/logic/tycoon";
import { BUSINESSES } from "../src/data/tycoon";

const T0 = 1_800_000_000_000;
function at(hall: number): SaveData {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.tips = 3;
  return s;
}

describe("the town's identity", () => {
  it("opens at City Hall 3 through gates.ts, never before", () => {
    expect(GATE_HALL.identity).toBe(3);
    expect(gatesAt(3)).toContain("identity");
    expect(identityDue(at(1))).toBeNull();
    expect(identityDue(at(2))).toBeNull();
    expect(gateOpen(at(2), "identity")).toBe(false);
    expect(identityDue(at(3))).toEqual({ kind: "dir" });
    expect(chooseIdentity(at(2), "cozy", T0)).toBe("locked");
  });

  it("offers a specialty at City Hall 5 and another at 7, two options each", () => {
    const s = at(3);
    expect(chooseIdentity(s, "tech", T0)).toBe("ok");
    expect(identityDue(s)).toBeNull();
    s.chapters.done = 4;
    expect(identityDue(s)).toEqual({ kind: "spec", slot: 0, level: SPEC_HALL[0] });
    expect(chooseSpec(s, 1, "suburbs")).toBe(false);
    expect(chooseSpec(s, 0, "resort")).toBe(false);
    expect(chooseSpec(s, 0, "startup")).toBe(true);
    expect(identityDue(s)).toBeNull();
    s.chapters.done = 6;
    expect(identityDue(s)).toEqual({ kind: "spec", slot: 1, level: SPEC_HALL[1] });
    expect(chooseSpec(s, 1, "convention")).toBe(true);
    expect(s.identity!.spec).toEqual(["startup", "convention"]);
    for (const id of IDENTITIES) for (const tier of IDENTITY[id].spec) expect(tier.length).toBe(2);
    // (The 7th's options mix in another direction.)
    expect(IDENTITY.tech.spec[1].every(o => o.mix && o.mix !== "tech")).toBe(true);
    expect(identityLook(s)).toMatchObject({ id: "tech", mix: "tourist" });
  });

  it("changes direction for crystals, or free after a few days, and starts the specialties over", () => {
    const s = at(5);
    chooseIdentity(s, "cozy", T0);
    chooseSpec(s, 0, "family");
    expect(changePrice(s, T0 + 1000)).toBe(CHANGE_CRYSTALS);
    s.crystals = 10;
    expect(chooseIdentity(s, "tourist", T0 + 1000)).toBe("crystals");
    expect(s.identity!.id).toBe("cozy");
    s.crystals = CHANGE_CRYSTALS + 5;
    expect(chooseIdentity(s, "tourist", T0 + 1000)).toBe("ok");
    expect(s.crystals).toBe(5);
    expect(s.identity).toMatchObject({ id: "tourist", spec: [], changes: 1 });
    expect(identityDue(s)).toEqual({ kind: "spec", slot: 0, level: 5 });
    expect(changePrice(s, T0 + 1000 + CHANGE_FREE_MS)).toBe(0);
    expect(chooseIdentity(s, "tourist", T0)).toBe("same");
  });

  it("boosts different things on each path", () => {
    const cozy = at(3), tech = at(3), tour = at(3);
    chooseIdentity(cozy, "cozy", T0); chooseIdentity(tech, "tech", T0); chooseIdentity(tour, "tourist", T0);
    expect(idFx(cozy).park).toBeGreaterThan(0);
    expect(idFx(tech).shop).toBeGreaterThan(0);
    expect(idFx(tour).tips).toBeGreaterThan(0);
    const bakery = BUSINESSES.find(b => b.id === "bakery")!, mall = BUSINESSES.find(b => b.id === "mall")!;
    expect(identityBizMult(cozy, "bakery")).toBeGreaterThan(1);
    expect(identityBizMult(tech, "bakery")).toBe(1);
    expect(bizMult(cozy, bakery, T0, false)).toBeGreaterThan(bizMult(tech, bakery, T0, false));
    expect(bizMult(tech, mall, T0, false)).toBeGreaterThan(bizMult(cozy, mall, T0, false));
    expect(tipMult(tour)).toBeCloseTo(tipMult(cozy) * identityTipMult(tour));
    expect(identityVisitMult(tour)).toBeLessThan(1);
    expect(visitGapMult(tour)).toBeLessThan(visitGapMult(cozy));
    expect(identityAllMult(defaultSave())).toBe(1);
  });

  it("makes a Cozy Village's parks raise more rent, and a Tech City's shops earn more", () => {
    const base = at(6);
    // A city with a few lots: homes round a park, and a shop.
    base.tycoon.levels = Object.fromEntries(BUSINESSES.slice(0, 8).map(b => [b.id, 120]));
    const lots = freeLots(base).slice(0, 5);
    expect(lots.length).toBe(5);
    lots.forEach((k, i) => { setRole(base, k, i === 2 ? "park" : i === 4 ? "shop" : "home"); base.props[k] = 3; });
    const plain = rentUnits(base);
    const cozy: SaveData = JSON.parse(JSON.stringify(base)), tech: SaveData = JSON.parse(JSON.stringify(base));
    chooseIdentity(cozy, "cozy", T0); chooseIdentity(tech, "tech", T0);
    const park = townModel(cozy).parks.find(p => p.key === lots[2])!;
    expect(park.rent).toBeCloseTo(PARK_RENT[3] * 1.5);
    expect(rentUnits(cozy)).toBeGreaterThan(plain);
    expect(rentUnits(tech)).toBeGreaterThan(plain);
    // (The cache sees the identity change: the same save, before and after.)
    chooseIdentity(base, "cozy", T0);
    expect(rentUnits(base)).toBeCloseTo(rentUnits(cozy));
  });
});

describe("saves", () => {
  it("loads an old save with no identity, and offers the choice once it's at City Hall 3", () => {
    const old = at(4) as unknown as Record<string, unknown>;
    delete old.identity;
    const s = normalize(JSON.parse(JSON.stringify(old)));
    expect(s.identity).toBeUndefined();
    expect(s.identityAsked).toBeUndefined();
    expect(identityDue(s)).toEqual({ kind: "dir" });
    expect(normalize({}).identity).toBeUndefined();
  });

  it("keeps a chosen identity, and cleans up a broken one", () => {
    const s = at(7);
    chooseIdentity(s, "tourist", T0); chooseSpec(s, 0, "festival"); chooseSpec(s, 1, "resort");
    s.identityAsked = T0;
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.identity).toEqual({ id: "tourist", spec: ["festival", "resort"], at: T0 });
    expect(back.identityAsked).toBe(T0);
    expect(normalizeIdentity({ id: "castle" })).toBeUndefined();
    expect(normalizeIdentity("cozy")).toBeUndefined();
    // (A specialty from another path, or a second one without a first, is dropped.)
    expect(normalizeIdentity({ id: "cozy", spec: ["startup", "garden"], at: -5 })).toEqual({ id: "cozy", spec: [], at: 0 });
    expect(normalizeIdentity({ id: "cozy", spec: ["flowers", "nope"], at: T0, changes: 2 })).toEqual({ id: "cozy", spec: ["flowers"], at: T0, changes: 2 });
    expect(normalize({ identityAsked: "soon" }).identityAsked).toBeUndefined();
  });
});
