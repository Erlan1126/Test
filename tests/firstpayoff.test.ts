import { describe, expect, it, vi } from "vitest";

// Skyrise's own chapters (the tower plan Zephyr tells), as in skyrise-story.test.ts.
vi.mock("../src/edition", () => ({
  EDITION: "skyrise",
  HAS_CITY: false,
  playerStarted: (s: { profile: { towers: number } }) => s.profile.towers >= 1,
}));

const { firstPayoffDue, nextTowerGoal } = await import("../src/logic/firstpayoff");
const { defaultSave, normalize } = await import("../src/logic/save");

describe("first-tower results card", () => {
  it("is due only on Skyrise's first Classic tower, once", () => {
    const s = defaultSave();
    s.profile.towers = 1;
    expect(firstPayoffDue(s, "classic", false, false)).toBe(true);
    expect(firstPayoffDue(s, "classic", false, true)).toBe(false); // Buildaroo
    expect(firstPayoffDue(s, "zen", false, false)).toBe(false);
    expect(firstPayoffDue(s, "classic", true, false)).toBe(false); // a stage
    s.firstPayoff = true;
    expect(firstPayoffDue(s, "classic", false, false)).toBe(false); // already shown
    s.firstPayoff = false;
    s.profile.towers = 2;
    expect(firstPayoffDue(s, "classic", false, false)).toBe(false);
  });

  it("survives a reload: the flag is saved, and old saves with towers never get it", () => {
    const s = defaultSave();
    s.firstPayoff = true;
    expect(normalize(JSON.parse(JSON.stringify(s))).firstPayoff).toBe(true);
    const old = JSON.parse(JSON.stringify(defaultSave()));
    delete old.firstPayoff;
    old.profile.towers = 4;
    expect(normalize(old).firstPayoff).toBe(true);
    delete old.firstPayoff;
    old.profile.towers = 0;
    expect(normalize(old).firstPayoff).toBe(false);
  });

  it("names one next target from the chapter plan, height first", () => {
    const s = defaultSave();
    s.profile.towers = 1;
    s.bestMeters = 18;
    const g = nextTowerGoal(s);
    expect(g?.goal.kind).toBe("height");
    expect(g?.goal.need).toBe(30);
    expect(g?.have).toBe(18);
    s.bestMeters = 35;
    expect(nextTowerGoal(s)?.goal.kind).toBe("towers");
    s.profile.towers = 3;
    expect(nextTowerGoal(s)).toBeNull();
  });
});
