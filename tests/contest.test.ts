// Buildaroo's weekly contest in the game: the prize paid once per week, old saves, the gate,
// the pretend board, and Game Center's city boards.
import { describe, expect, it } from "vitest";
import { contestTier, mockContest, payContest } from "../src/logic/contest";
import { GATE_HALL, gateOpen, gatesAt } from "../src/logic/gates";
import { defaultSave, normalize } from "../src/logic/save";
import { cityScoresToSend, GC_CITY_BOARDS } from "../src/gamecenter";

describe("the weekly contest's prize", () => {
  it("adds a week's crystals once", () => {
    const s = defaultSave(), before = s.crystals;
    expect(payContest(s, { week: 5, rank: 1, total: 20, crystals: 10 })).toBe(10);
    expect(payContest(s, { week: 5, rank: 1, total: 20, crystals: 10 })).toBe(0);
    expect(payContest(s, { week: 6, rank: 9, total: 20, crystals: 4 })).toBe(4);
    expect(s.crystals).toBe(before + 14);
    expect(s.contestPaid).toEqual([5, 6]);
  });
  it("never pays more than the top prize, whatever the server says", () => {
    const s = defaultSave(), before = s.crystals;
    expect(payContest(s, { week: 1, rank: 1, total: 2, crystals: 9999 })).toBe(10);
    expect(payContest(s, { week: 2.5, rank: 1, total: 2, crystals: 10 })).toBe(0);
    expect(s.crystals).toBe(before + 10);
  });
  it("names the tier a rank is in", () => {
    expect(contestTier(3, 30)?.label).toBe("Top 10%");
    expect(contestTier(4, 30)?.label).toBe("Top 50%");
    expect(contestTier(16, 30)).toBeUndefined();
  });
});

describe("saves", () => {
  it("loads old saves without the contest, and keeps the paid weeks", () => {
    const old = JSON.parse(JSON.stringify(defaultSave()));
    delete old.contestPaid;
    expect(normalize(old).contestPaid).toBeUndefined();
    const s = defaultSave();
    s.contestPaid = [3, 4];
    expect(normalize(JSON.parse(JSON.stringify(s))).contestPaid).toEqual([3, 4]);
    expect(normalize({ ...JSON.parse(JSON.stringify(s)), contestPaid: [1, "x", 2.5, 1, -3] }).contestPaid).toEqual([1]);
  });
});

describe("the contest's gate", () => {
  it("opens with City Hall level 5 and is listed on that level-up card", () => {
    expect(GATE_HALL.contest).toBe(5);
    const s = defaultSave();
    s.chapters.done = 3;
    expect(gateOpen(s, "contest")).toBe(false);
    s.chapters.done = 4;
    expect(gateOpen(s, "contest")).toBe(true);
    expect(gatesAt(5)).toContain("contest");
  });
});

describe("the pretend board (?debug&contest=mock)", () => {
  it("puts the player at #7 among fifteen towns, in order", () => {
    const b = mockContest(Date.UTC(2026, 11, 2), { name: "Me", city: "My Town", hall: 4, code: "ABC234" });
    expect(b.rows.length).toBe(16);
    expect(b.me?.rank).toBe(7);
    expect(b.rows[6]).toMatchObject({ code: "ABC234", rank: 7 });
    for (let i = 1; i < b.rows.length; i++) expect(b.rows[i].score).toBeLessThanOrEqual(b.rows[i - 1].score);
    expect(b.endsIn).toBeGreaterThan(0);
  });
});

describe("Game Center's city boards", () => {
  it("has the three ids set up in App Store Connect", () => {
    expect(GC_CITY_BOARDS).toEqual({ hall: "buildaroo.hall_level", people: "buildaroo.population", weekly: "buildaroo.weekly_growth" });
  });
  it("sends only scores that changed, and nothing empty", () => {
    expect(cityScoresToSend({ hall: 4, people: 1200, weekly: 0 }, {})).toEqual([["buildaroo.hall_level", 4], ["buildaroo.population", 1200]]);
    expect(cityScoresToSend({ hall: 4, people: 1300, weekly: 50 }, { "buildaroo.hall_level": 4, "buildaroo.population": 1200 }))
      .toEqual([["buildaroo.population", 1300], ["buildaroo.weekly_growth", 50]]);
    expect(cityScoresToSend({ hall: NaN }, {})).toEqual([]);
  });
});
