// The city shop: the featured decoration, and the "How to earn crystals" list (real sources,
// real amounts, locked ones last with the City Hall level that opens them).
import { describe, expect, it } from "vitest";
import { defaultSave } from "../src/logic/save";
import { DECOR } from "../src/data/decor";
import { RARE_CRYSTALS } from "../src/logic/bigevents";
import { TOWER_DONE_CRYSTALS } from "../src/logic/skytower";
import { GATE_HALL } from "../src/logic/gates";
import { earnHtml, earnSources, featuredDecor, featureHtml } from "../src/ui/shopcity";

describe("city shop", () => {
  it("features the cheapest decoration the town doesn't have, never a seasonal prize", () => {
    const s = defaultSave();
    const cheapest = DECOR.filter(d => !d.seasonal).sort((a, b) => (a.crystals ?? 0) - (b.crystals ?? 0))[0];
    expect(featuredDecor(s)?.id).toBe(cheapest.id);
    s.decor.push(cheapest.id);
    expect(featuredDecor(s)?.id).not.toBe(cheapest.id);
    s.decor = DECOR.map(d => d.id);
    expect(featuredDecor(s)).toBeUndefined();
    expect(featureHtml(s, undefined, 10, 10)).toContain("sf-done");
  });

  it("says how many crystals are missing, or offers the buy button", () => {
    const s = defaultSave(), d = featuredDecor(s)!;
    s.crystals = 0;
    expect(featureHtml(s, d, 0, 10)).toContain("sf-earn");
    s.crystals = d.crystals!;
    const html = featureHtml(s, d, 0, 10);
    expect(html).not.toContain("sf-earn");
    expect(html).toContain(`💎 ${d.crystals}`);
  });

  it("lists the real ways to earn crystals with the game's own amounts", () => {
    const list = earnSources(false);
    expect(list.find(e => e.icon === "balloon")?.amount).toBe(`+${RARE_CRYSTALS}`);
    expect(list.find(e => e.icon === "crane")?.amount).toBe(`+${TOWER_DONE_CRYSTALS}`);
    expect(list.some(e => e.amount.includes("VIP"))).toBe(false);
    expect(earnSources(true).length).toBe(list.length + 1);
    // (Nothing from the tower game: no stars, skins or tower levels.)
    for (const e of list) expect(`${e.title} ${e.text}`).not.toMatch(/skin|star|Sky Pass/i);
  });

  it("puts what's open first and says when the rest opens", () => {
    const s = defaultSave();
    const html = earnHtml(s, false, "How to earn crystals", "");
    const firstLocked = html.indexOf("ep-row locked"), lastOpen = html.lastIndexOf('ep-row"');
    expect(firstLocked).toBeGreaterThan(lastOpen);
    expect(html).toContain(`Opens at City Hall level ${GATE_HALL.rare}`);
    s.chapters.done = 10;
    expect(earnHtml(s, false, "x", "")).not.toContain("locked");
  });
});
