import { describe, expect, it } from "vitest";
import { defaultSave, normalize } from "../src/logic/save";
import { multiplier } from "../src/logic/tycoon";
import { UPGRADES } from "../src/data/tycoon";
import { UPGRADE_TABLE, migrateUpgrades } from "../src/logic/upgradever";

const NOW = 1_800_000_000_000;
/** A save as an older build wrote it: no upgrade-table marker. */
const oldSave = (ups: string[]) => {
  const s = JSON.parse(JSON.stringify(defaultSave()));
  s.tycoon.upgrades = ups;
  delete s.tycoon.upv;
  return s;
};
const allMult = (ups: string[]) => UPGRADES.filter(u => u.biz === "all" && ups.includes(u.id)).reduce((m, u) => m * u.mult, 1);

describe("the re-cut city-wide upgrades", () => {
  it("are steps of at most about ×1.6 (the mid-game climbs instead of leaping)", () => {
    // (Neon Signs, the early one, stays ×2.)
    for (const u of UPGRADES.filter(x => x.biz === "all" && x.id !== "all0")) expect(u.mult, u.id).toBeLessThanOrEqual(1.75);
    expect(UPGRADES.find(u => u.id === "all3")?.name).toBe("Radio Jingles");
  });

  it("a save from before that had the old ×2 Billboards keeps at least what it earned", () => {
    const s = normalize(oldSave(["all0", "all1"]));
    expect(s.tycoon.upgrades).toContain("all3");
    expect(allMult(s.tycoon.upgrades)).toBeGreaterThanOrEqual(2 * 2);
    expect(s.tycoon.upv).toBe(UPGRADE_TABLE);
    expect(multiplier(s, NOW, false)).toBeGreaterThan(0);
  });

  it("only once, and never for new saves", () => {
    // Without the Billboards nothing is added, and the marker is set.
    const a = normalize(oldSave(["all0"]));
    expect(a.tycoon.upgrades).toEqual(["all0"]);
    expect(a.tycoon.upv).toBe(UPGRADE_TABLE);
    // Buying the Billboards later doesn't hand out the Jingles on the next load.
    a.tycoon.upgrades.push("all1");
    expect(normalize(JSON.parse(JSON.stringify(a))).tycoon.upgrades).toEqual(["all0", "all1"]);
    // A new city starts on the current table.
    const n = defaultSave();
    expect(n.tycoon.upv).toBe(UPGRADE_TABLE);
    n.tycoon.upgrades.push("all1");
    expect(migrateUpgrades(n.tycoon)).toBe(false);
    expect(normalize(JSON.parse(JSON.stringify(n))).tycoon.upgrades).toEqual(["all1"]);
  });
});
