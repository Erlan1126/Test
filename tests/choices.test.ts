import { describe, expect, it } from "vitest";
import { defaultSave, normalize } from "../src/logic/save";
import { BUSINESSES } from "../src/data/tycoon";
import { bizMult, multiplier, offlineHours, tipMult } from "../src/logic/tycoon";
import { CHOICE_GAP_MIN, CHOICE_PAIRS, choiceDue, choiceShown, normalizeChoices, pairFor, pickChoice, quietStreets } from "../src/logic/choices";
import { bizCell, homeKey, homeLevel, homeNeighbors, neighborMult, neighborView, COZY_CAP, NOISE_CAP, PARK_NEXT } from "../src/logic/neighbors";
import { CELLS } from "../src/render3d/townplan";

const T0 = 1_800_000_000_000;
const biz = (id: string) => BUSINESSES.find(b => b.id === id)!;
/** A save with the City Hall at `hall` and a few businesses open. */
function town(hall: number) {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.tycoon.levels = { coffee: 6, flowers: 3, bakery: 2, pizza: 1 }; // (12 levels: 4 homes, nearest the plaza)
  s.tycoon.managers = ["coffee", "flowers"];
  return s;
}

describe("Mayor Pip's pick-one offers", () => {
  it("offers nothing at City Hall level 1, then one offer per level", () => {
    const s = town(1);
    expect(choiceDue(s, T0)).toBeNull();
    s.chapters.done = 1; // level 2
    const due = choiceDue(s, T0);
    expect(due?.level).toBe(2);
    expect(due?.pair.id).toBe(CHOICE_PAIRS[0].id);
    expect(due!.pair.options).toHaveLength(2);
  });

  it("never offers more often than every 20 minutes", () => {
    const s = town(4);
    expect(choiceDue(s, T0)?.level).toBe(2);
    expect(pickChoice(s, 2, "park", T0)).toBe(0);
    expect(choiceDue(s, T0 + 60e3)).toBeNull();
    expect(choiceDue(s, T0 + (CHOICE_GAP_MIN - 1) * 60e3)).toBeNull();
    expect(choiceDue(s, T0 + CHOICE_GAP_MIN * 60e3)?.level).toBe(3);
    // "Decide later" waits too.
    choiceShown(s, T0 + CHOICE_GAP_MIN * 60e3);
    expect(choiceDue(s, T0 + (CHOICE_GAP_MIN + 5) * 60e3)).toBeNull();
    expect(choiceDue(s, T0 + (CHOICE_GAP_MIN + 5) * 60e3, true)?.level).toBe(3);
  });

  it("can't pick twice, or for a level not reached, or an unknown option", () => {
    const s = town(2);
    expect(pickChoice(s, 3, "cash", T0)).toBe(-1);
    expect(pickChoice(s, 2, "nope", T0)).toBe(-1);
    expect(pickChoice(s, 2, "market", T0)).toBe(0);
    expect(pickChoice(s, 2, "park", T0)).toBe(-1);
    expect(s.choices.picked).toEqual({ "2": "market" });
  });

  it("a business style pick makes those businesses earn more, the others the same", () => {
    const s = town(2), coffee0 = bizMult(s, biz("coffee"), T0), pizza0 = bizMult(s, biz("pizza"), T0);
    pickChoice(s, 2, "park", T0);
    expect(bizMult(s, biz("coffee"), T0) / coffee0).toBeCloseTo(1.15, 6);
    expect(bizMult(s, biz("pizza"), T0) / pizza0).toBeCloseTo(1, 6);
  });

  it("cash now pays at once; investing raises every business for good", () => {
    const a = town(3), b = town(3);
    pickChoice(a, 2, "park", T0); pickChoice(b, 2, "park", T0);
    const coins = a.tycoon.coins, m = multiplier(b, T0);
    const paid = pickChoice(a, 3, "cash", T0);
    expect(paid).toBeGreaterThan(0);
    expect(a.tycoon.coins - coins).toBe(paid);
    expect(pickChoice(b, 3, "invest", T0)).toBe(0);
    expect(multiplier(b, T0) / m).toBeCloseTo(1.05, 6);
  });

  it("tourists make tips bigger; the night shift adds hours away", () => {
    const a = town(4), b = town(4);
    for (const s of [a, b]) { pickChoice(s, 2, "park", T0); pickChoice(s, 3, "invest", T0); }
    const tips = tipMult(a), hours = offlineHours(b, T0);
    pickChoice(a, 4, "tourists", T0); pickChoice(b, 4, "night", T0);
    expect(tipMult(a) / tips).toBeCloseTo(1.5, 6);
    expect(offlineHours(b, T0) - hours).toBe(2);
  });

  it("goes round the offers again past the last one", () => {
    expect(pairFor(2)).toBe(CHOICE_PAIRS[0]);
    expect(pairFor(2 + CHOICE_PAIRS.length)).toBe(CHOICE_PAIRS[0]);
    for (const p of CHOICE_PAIRS) expect(p.options[0].id).not.toBe(p.options[1].id);
    const ids = CHOICE_PAIRS.flatMap(p => p.options.map(o => o.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("is kept in the save, and an old save without it loads with nothing picked", () => {
    const s = town(3);
    pickChoice(s, 2, "market", T0);
    const back = normalize(JSON.parse(JSON.stringify(s)));
    expect(back.choices.picked).toEqual({ "2": "market" });
    expect(back.choices.last).toBe(T0);
    const old = JSON.parse(JSON.stringify(town(5))) as Record<string, unknown>;
    delete old.choices;
    const o = normalize(old);
    expect(o.choices).toEqual({ picked: {}, last: 0 });
    // The old save's offers come one after another from level 2.
    expect(choiceDue(o, T0)?.level).toBe(2);
    expect(normalizeChoices({ picked: { "2": "park", "3": "park", x: "cash", "1": "cash" }, last: -5 })).toEqual({ picked: { "2": "park" }, last: 0 });
  });
});

describe("Neighbor bonuses", () => {
  it("puts the town's businesses on its blocks, in order", () => {
    expect(bizCell("coffee")).toEqual(CELLS[0]);
    expect(bizCell("spaceport")).toEqual(CELLS[9]);
    expect(bizCell("nope")).toBeUndefined();
  });

  it("a cozy business earns more with homes next door, more with bigger homes, up to a cap", () => {
    const s = town(2);
    // The Cloud Bakery's block [0,1] has homes beside it at [-1,1] and [0,2]: built late.
    expect(homeLevel(s, [0, 2])).toBe(0);
    const none = neighborView(s, "bakery");
    expect(none.parts.find(p => p.kind === "homes")).toBeUndefined();
    s.props[homeKey([0, 2])] = 1;
    const one = neighborView(s, "bakery").total;
    expect(one - none.total).toBeCloseTo(0.03, 6);
    s.props[homeKey([0, 2])] = 3;
    expect(neighborView(s, "bakery").total - none.total).toBeCloseTo(0.05, 6);
    s.props[homeKey([0, 2])] = 5; s.props[homeKey([-1, 1])] = 5;
    expect(neighborView(s, "bakery").parts.find(p => p.kind === "homes")!.pct).toBeCloseTo(Math.min(COZY_CAP, 0.14), 6);
    // It's in what the business earns.
    const m = bizMult(s, biz("bakery"), T0), nm = neighborMult(s, "bakery");
    s.props = {};
    expect(m / bizMult(s, biz("bakery"), T0)).toBeCloseTo(nm / neighborMult(s, "bakery"), 6);
    expect(nm).toBeGreaterThan(neighborMult(s, "bakery"));
  });

  it("a noisy business earns a little less with homes next door, unless the streets are quiet", () => {
    const s = town(5);
    s.tycoon.levels.cinema = 1;
    s.props[homeKey([2, 0])] = 1; s.props[homeKey([3, 1])] = 2;
    const v = neighborView(s, "cinema");
    expect(v.parts.find(p => p.kind === "noise")!.pct).toBeCloseTo(-NOISE_CAP, 6);
    // (Its park next door makes up for some of it.)
    expect(v.parts.find(p => p.kind === "park")!.pct).toBe(PARK_NEXT);
    pickChoice(s, 2, "park", T0); pickChoice(s, 3, "cash", T0); pickChoice(s, 4, "night", T0);
    expect(pickChoice(s, 5, "quiet", T0)).toBe(0);
    expect(quietStreets(s)).toBe(true);
    expect(neighborView(s, "cinema").parts.some(p => p.kind === "noise")).toBe(false);
  });

  it("a busy shop likes open businesses next door", () => {
    const s = town(2);
    const v = neighborView(s, "pizza");
    // Pizza [1,1]: the cart, the kiosk and the bakery are open beside it.
    expect(v.parts.find(p => p.kind === "shops")).toEqual({ kind: "shops", n: 3, pct: 0.06 });
  });

  it("a home's card knows what growing it does for the businesses beside it", () => {
    const s = town(5);
    s.tycoon.levels.cinema = 1;
    s.props[homeKey([2, 0])] = 1;
    const ns = homeNeighbors(s, homeKey([2, 0]));
    expect(ns.map(n => n.id).sort()).toEqual(["cinema", "flowers", "pizza"]);
    const flowers = ns.find(n => n.id === "flowers")!;
    // Growing it a level adds a little more for the cozy kiosk; the cinema already counts it.
    expect(flowers.next - flowers.now).toBeCloseTo(0.01, 6);
    expect(ns.find(n => n.id === "cinema")!.next).toBeCloseTo(ns.find(n => n.id === "cinema")!.now, 6);
    expect(homeNeighbors(s, "g:1,1")).toEqual([]);
    // (It reads the save without changing it.)
    expect(s.props).toEqual({ [homeKey([2, 0])]: 1 });
  });

  it("keeps the numbers modest", () => {
    const s = town(8);
    for (const b of BUSINESSES) s.tycoon.levels[b.id] = 50;
    for (const k of ["2,0", "0,2", "3,1", "1,3", "4,2", "2,4", "5,3", "3,5", "4,5", "-1,1", "5,2"]) s.props[`t:${k}`] = 5;
    for (const b of BUSINESSES) {
      const m = neighborMult(s, b.id);
      expect(m).toBeGreaterThanOrEqual(0.94);
      expect(m).toBeLessThanOrEqual(1.2);
    }
  });
});
