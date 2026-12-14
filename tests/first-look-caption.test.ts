// The "Your first building!" banner over the player's first building belongs to the first look
// at the town. It used to come back on every later close-up (the neighbor's daily hello, the
// terrace opening, a project opening), even for players with a manager.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { starterCaption } from "../src/logic/firstlook";

describe("the first building's caption", () => {
  it("shows during the first look at the town", () => {
    expect(starterCaption({ framing: true, firstLook: true, quick: false, tips: 0 })).toBe(true);
  });
  it("stays away on a later close-up (the daily hello, a terrace or project opening)", () => {
    expect(starterCaption({ framing: true, firstLook: false, quick: false, tips: 5 })).toBe(false);
    expect(starterCaption({ framing: true, firstLook: false, quick: false, tips: 0 })).toBe(false);
  });
  it("is never shown without a close-up", () => {
    expect(starterCaption({ framing: false, firstLook: true, quick: false, tips: 0 })).toBe(false);
  });
  it("waits through a quick start's first steps, where the Coffee Cart is the thing to read", () => {
    expect(starterCaption({ framing: true, firstLook: true, quick: true, tips: 0 })).toBe(false);
    expect(starterCaption({ framing: true, firstLook: true, quick: true, tips: 3 })).toBe(true);
  });
  it("is what the town screen uses (not just any close-up)", () => {
    const src = readFileSync(new URL("../src/ui/tycoon.ts", import.meta.url), "utf8");
    expect(src).toMatch(/const cap = starterCaption\(/);
    expect(src).not.toMatch(/const cap = live\.frame/);
  });
});
