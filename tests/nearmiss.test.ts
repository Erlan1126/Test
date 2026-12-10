import { describe, expect, it } from "vitest";
import { MILESTONES } from "../src/data/constants";
import { nearMiss } from "../src/logic/progress";
import { defaultSave } from "../src/logic/save";
import type { RunSummary } from "../src/logic/types";

const run = (meters: number): RunSummary => ({
  mode: "classic", score: 30, floors: meters / 5, meters, perfects: 0, bestStreak: 0, penthouses: 0,
  windFloors: 0, afterRewind: 0, rewindsUsed: 0,
});

describe("the near-miss line on the results card", () => {
  it("agrees with the HUD when the tower is exactly level with a landmark", () => {
    // Bot playtest, Dec 2026: the HUD said "Level with House" and the card said "Just 1 m short of a house!".
    const house = MILESTONES[0];
    const s = defaultSave();
    const line = nearMiss(s, run(house.m), true);
    expect(line).toContain("Level with");
    expect(line).not.toContain("short");
  });

  it("still counts down when the landmark is ahead", () => {
    const house = MILESTONES[0];
    expect(nearMiss(defaultSave(), run(house.m - 5), true)).toContain("short of");
  });
});
