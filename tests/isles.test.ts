import { afterEach, describe, expect, it } from "vitest";
import { ISLES, ISLE_STRINGS, isleFor, setIsleSkin } from "../src/data/isles";
import { isleHello, isleLine, isleNext, isleNow, islandNumber } from "../src/logic/isles";
import { stageName } from "../src/logic/tycoon";
import { defaultSave, normalize } from "../src/logic/save";
import { ES } from "../src/i18n/es";
import { DE } from "../src/i18n/de";
import { FR } from "../src/i18n/fr";
import { PT } from "../src/i18n/pt";

describe("island looks", () => {
  afterEach(() => setIsleSkin(null));

  it("leaves the first island as it was", () => {
    expect(isleFor(1)).toBeNull();
    expect(isleFor(0)).toBeNull();
    const s = defaultSave();
    expect(islandNumber(s)).toBe(1);
    expect(isleNow(s)).toBeNull();
    expect(isleHello(s)).toBe("");
    expect(isleLine(s, 0)).toBe("");
  });

  it("cycles snow, canyon, jungle, autumn after the first island, then repeats with changes", () => {
    expect([2, 3, 4, 5].map(n => isleFor(n)!.id)).toEqual(["frost", "canyon", "jungle", "autumn"]);
    const a = isleFor(2)!, b = isleFor(6)!, c = isleFor(10)!;
    expect(b.id).toBe("frost");
    expect(b.round).toBe(1);
    expect(b.name).not.toBe(a.name);
    // (The second time round some colours change; the third is the first's colours again.)
    expect(b.lawn).not.toBe(a.lawn);
    expect(c.lawn).toBe(a.lawn);
    expect(c.name).not.toBe(b.name);
    expect(isleFor(11)!.id).toBe("canyon");
  });

  it("picks a save's look from its island number alone", () => {
    const s = defaultSave();
    s.islands = 1;
    expect(isleNow(s)!.id).toBe("frost");
    expect(isleNext(s)!.id).toBe("canyon");
    // (An early move counts as an island too: the number the game shows.)
    s.tycoon.eras = 2;
    expect(islandNumber(s)).toBe(4);
    expect(isleNow(s)!.id).toBe("jungle");
    // The same after a save round trip: nothing new is stored.
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(isleNow(back)!.id).toBe("jungle");
    expect(Object.keys(back)).not.toContain("isleLook");
    expect(isleNext(defaultSave())!.id).toBe("frost");
  });

  it("gives Pip a hello and a few chapter lines per look", () => {
    const s = defaultSave();
    s.islands = 1;
    expect(isleHello(s)).toMatch(/cocoa/);
    expect(isleLine(s, 0)).toMatch(/Cocoa Stand/);
    expect(isleLine(s, 1)).toBe("");
    for (const l of ISLES) expect(Object.keys(l.lines).length).toBeGreaterThanOrEqual(3);
  });

  it("renames only the first business's first stage, only on a later island", () => {
    expect(stageName("coffee", 0)).toBe("Coffee Cart");
    setIsleSkin(isleFor(2)!.skin);
    expect(stageName("coffee", 0)).toBe("Cocoa Stand");
    expect(stageName("coffee", 1)).toBe("Coffee Shop");
    expect(stageName("flowers", 0)).toBe("Flower Kiosk");
    setIsleSkin(null);
    expect(stageName("coffee", 0)).toBe("Coffee Cart");
  });

  it("translates every island string", () => {
    const keys = [...ISLE_STRINGS, "Welcome to {name}!", "Next: {name}"];
    for (const dict of [ES, DE, FR, PT]) for (const k of keys) {
      expect(dict[k], k).toBeTruthy();
      expect([...dict[k].matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()).toEqual([...k.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort());
    }
  });
});
