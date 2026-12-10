// Calmer menus (Buildaroo): the Company page folds the businesses still for lease, and the
// player's own city name reaches the page's fixed text (src/i18n.ts setDomRewrite).
import { describe, expect, it } from "vitest";
import { BUSINESSES } from "../src/data/tycoon";
import { defaultSave } from "../src/logic/save";
import { costOf, leaseLater, levelOf, shownBusiness, unlockedBusiness } from "../src/logic/tycoon";
import { townText } from "../src/logic/townname";
import { ES } from "../src/i18n/es";
import { DE } from "../src/i18n/de";
import { FR } from "../src/i18n/fr";
import { PT } from "../src/i18n/pt";

describe("the Company page's for-lease fold", () => {
  it("folds nothing for a new player (one row is no saving)", () => {
    expect(leaseLater(defaultSave()).size).toBe(0);
  });

  it("keeps the cheapest business the player can open, and folds the other waiting ones", () => {
    const s = defaultSave();
    // A grown town: every other business open, so a dozen wait for lease.
    BUSINESSES.forEach((b, i) => { if (i % 2 === 0) s.tycoon.levels[b.id] = 10; });
    const later = leaseLater(s);
    const waiting = BUSINESSES.filter((b, i) => shownBusiness(s, i) && levelOf(s, b.id) === 0);
    expect(waiting.length).toBeGreaterThan(3);
    expect(later.size).toBe(waiting.length - 1);
    const kept = waiting.find(b => !later.has(b.id))!;
    const openable = BUSINESSES.filter((b, i) => waiting.includes(b) && unlockedBusiness(s, i));
    if (openable.length) expect(costOf(kept, 0, 1)).toBe(Math.min(...openable.map(b => costOf(b, 0, 1))));
    // (Never one the player already owns.)
    for (const id of later) expect(levelOf(s, id)).toBe(0);
  });

  it("is translated", () => {
    for (const d of [ES, PT, FR, DE]) for (const k of ["{n} more business for lease", "{n} more businesses for lease"]) {
      expect(d[k], k).toBeTruthy();
      expect(d[k]).toContain("{n}");
    }
  });
});

describe("the player's city name", () => {
  it("replaces the default name in the page's fixed lines", () => {
    const s = { cityName: "Cloudport" };
    expect(townText(s, "Skyhaven earned")).toBe("Cloudport earned");
    expect(townText(s, "How Skyhaven works")).toBe("How Skyhaven works".replace("Skyhaven", "Cloudport"));
    expect(townText({ cityName: "" }, "Skyhaven Inc.")).toBe("Skyhaven Inc.");
    // (In every language: the translations keep "Skyhaven" as it is.)
    for (const d of [ES, PT, FR, DE]) if (d["Skyhaven earned"]) expect(d["Skyhaven earned"]).toContain("Skyhaven");
  });
});
