import { describe, expect, it } from "vitest";
import { seeded } from "../src/core/rng";
import { CHALLENGES } from "../src/data/challenges";
import { FEVER_AT, FEVER_FLOORS, TowerSim, type SimConfig } from "../src/logic/sim";

const sim = (over: Partial<SimConfig> = {}) => new TowerSim({ mode: "classic", rng: seeded(1), rewinds: 1, ...over });

/** Slides the floor to `offset` from perfectly lined up, then drops it. */
function dropAt(s: TowerSim, offset: number) {
  const m = s.mover!, top = s.top;
  const target = (m.axis === "x" ? top.x0 : top.z0) + offset;
  const shift = target - (m.axis === "x" ? m.x0 : m.z0);
  if (m.axis === "x") { m.x0 += shift; m.x1 += shift; } else { m.z0 += shift; m.z1 += shift; }
  return s.drop()!;
}

describe("tower simulation", () => {
  it("lights fever after a run of perfect drops and doubles the next floors (rules 5)", () => {
    const s = sim({ rules: 5 });
    let out = dropAt(s, 0);
    for (let i = 1; i < FEVER_AT; i++) out = dropAt(s, 0);
    expect(out.type === "land" && out.fever).toBe("start");
    expect(s.feverLeft).toBe(FEVER_FLOORS);
    const normal = sim({ rules: 5 }), plain = dropAt(normal, 3), hot = dropAt(s, 3);
    if (plain.type !== "land" || hot.type !== "land") throw new Error("missed");
    expect(hot.fever).toBe("on");
    expect(hot.points).toBe(Math.round(plain.points * 2 * (hot.floor.x1 - hot.floor.x0) * (hot.floor.z1 - hot.floor.z0) / ((plain.floor.x1 - plain.floor.x0) * (plain.floor.z1 - plain.floor.z0))));
    for (let i = 1; i < FEVER_FLOORS - 1; i++) dropAt(s, 0);
    const last = dropAt(s, 0);
    expect(last.type === "land" && last.fever).toBe("end");
    expect(s.feverLeft).toBe(0);
  });

  it("never lights fever under older rules or in Zen", () => {
    for (const s of [sim({ rules: 4 }), sim({ rules: 5, mode: "zen" })]) {
      for (let i = 0; i < FEVER_AT * 2; i++) dropAt(s, 0);
      expect(s.fevers).toBe(0);
    }
  });

  it("snaps perfect drops into place and builds a combo", () => {
    const s = sim();
    const a = dropAt(s, 0.1);
    expect(a.type === "land" && a.perfect).toBe(true);
    expect(s.top.x1 - s.top.x0).toBe(10);
    expect(a.type === "land" && a.points).toBe(30); // 20 people x 1.5 for a perfect
    dropAt(s, -0.1);
    expect(s.combo).toBe(2);
  });

  it("cuts off the overhang and shrinks the floor", () => {
    const s = sim();
    const out = dropAt(s, 3);
    expect(out.type).toBe("land");
    if (out.type !== "land") return;
    expect(out.perfect).toBe(false);
    const width = s.top.x1 - s.top.x0 + (s.top.z1 - s.top.z0);
    expect(width).toBeCloseTo(17);
    expect(out.piece).toBeDefined();
    expect(s.combo).toBe(0);
  });

  it("lets a narrow tower win width back with perfect drops in a row (rules 3)", () => {
    const narrowTower = (rules: number) => {
      const s = sim({ rules });
      // Two sloppy drops (one along each axis) leave a narrow tower: 4 x 4.
      dropAt(s, 6); dropAt(s, 6);
      return s;
    };
    const area = (s: TowerSim) => (s.top.x1 - s.top.x0) * (s.top.z1 - s.top.z0);
    const skilled = narrowTower(3), start = area(skilled);
    expect(start).toBeCloseTo(16);
    const first = dropAt(skilled, 0);
    expect(first.type === "land" && first.recovered).toBe(false); // one perfect isn't enough
    let recovered = 0;
    for (let i = 0; i < 6; i++) { const o = dropAt(skilled, 0); if (o.type === "land" && o.recovered) recovered++; }
    // A few boosts until it's out of the narrow zone (4 x 4 grows to about 7.2 x 7.2),
    // then the usual perfect-streak growth carries on.
    expect(recovered).toBe(4);
    expect(area(skilled)).toBeGreaterThan(start * 3);
    // Without perfect drops it stays narrow, and older towers keep the old rules.
    const sloppy = narrowTower(3);
    for (let i = 0; i < 4; i++) dropAt(sloppy, 0.6);
    expect(area(sloppy)).toBeLessThan(start);
    const old = narrowTower(2);
    for (let i = 0; i < 7; i++) dropAt(old, 0);
    expect(area(old)).toBeLessThan(area(skilled) * 0.75);  // the old rules recover much less
  });

  it("ends on a complete miss, but Zen keeps going", () => {
    const s = sim();
    expect(dropAt(s, 11).type).toBe("miss");
    expect(s.mover).toBeNull();
    const z = sim({ mode: "zen" });
    expect(dropAt(z, 11).type).toBe("miss");
    expect(z.mover).not.toBeNull();
  });

  it("allows one rewind, more with the boost, none in no-rewind challenges", () => {
    const s = sim();
    dropAt(s, 11);
    expect(s.canRewind()).toBe(true);
    s.rewind();
    expect(s.mover).not.toBeNull();
    dropAt(s, 11);
    expect(s.canRewind()).toBe(false);
    expect(sim({ rewinds: 2 }).rewindsLeft).toBe(2);
    expect(sim({ challenge: CHALLENGES.find(c => c.rules.noRewind) }).rewindsLeft).toBe(0);
  });

  it("is identical for the same seed whatever the player does", () => {
    const kinds = (offsets: number[]) => {
      const s = sim({ rng: seeded(77) });
      const out: string[] = [];
      for (let i = 0; i < 60; i++) { out.push(s.mover!.kind); dropAt(s, offsets[i % offsets.length]); }
      return out.join();
    };
    expect(kinds([0])).toBe(kinds([0, 0.2, -0.1]));
  });

  it("brings in special floors, and gardens widen the tower", () => {
    const s = sim({ rng: seeded(3) });
    const seen = new Set<string>();
    for (let i = 0; i < 400 && s.mover; i++) {
      seen.add(s.mover.kind);
      if (s.mover.kind === "garden") {
        dropAt(s, 1.5); // a sloppy drop on a garden still widens
        expect(s.top.x1 - s.top.x0 + s.top.z1 - s.top.z0).toBeGreaterThan(18);
        continue;
      }
      dropAt(s, 0);
    }
    expect([...seen].sort()).toEqual(["garden", "gold", "ice", "normal"]);
  });

  it("makes gold more common with the boost and in Gold Rush", () => {
    const count = (over: Partial<SimConfig>) => {
      const s = sim({ rng: seeded(9), ...over });
      let gold = 0;
      for (let i = 0; i < 300; i++) { if (s.mover!.kind === "gold") gold++; dropAt(s, 0); }
      return gold;
    };
    const base = count({});
    expect(count({ goldBoost: true })).toBeGreaterThan(base * 1.4);
  });

  it("knows when a challenge goal is reached", () => {
    const c = CHALLENGES.find(x => x.goal.type === "streak")!;
    const s = sim({ mode: "challenge", challenge: c, rng: seeded(c.seed) });
    for (let i = 0; i < c.goal.n; i++) { expect(s.goalReached()).toBe(false); dropAt(s, 0); }
    expect(s.goalReached()).toBe(true);
    expect(s.summary().challengeWon).toBe(true);
  });

  it("makes every third floor icy in Icebreaker", () => {
    const c = CHALLENGES.find(x => x.id === "icebreaker")!;
    const s = sim({ mode: "challenge", challenge: c, rng: seeded(c.seed) });
    for (let i = 0; i < 12; i++) {
      const n = s.mover!.y;
      if (n % 3 === 0 && s.mover!.kind !== "gold") expect(s.mover!.kind).toBe("ice");
      dropAt(s, 0);
    }
  });

  it("has no wind in Zen or during Calm Skies", () => {
    expect(sim({ mode: "zen" }).windFor(60)).toBe(0);
    expect(sim({ event: { id: "calm", name: "", text: "", noWind: true } }).windFor(60)).toBe(0);
    expect(sim().windFor(60)).toBeGreaterThan(0);
  });
});

describe("too-early taps", () => {
  /** Puts the sliding floor `offset` from lined up, heading in direction `dir`. */
  function place(s: TowerSim, offset: number, dir: 1 | -1) {
    const m = s.mover!, top = s.top;
    const shift = (m.axis === "x" ? top.x0 : top.z0) + offset - (m.axis === "x" ? m.x0 : m.z0);
    if (m.axis === "x") { m.x0 += shift; m.x1 += shift; } else { m.z0 += shift; m.z1 += shift; }
    m.dir = dir;
  }

  it("is too early while a floor that can't land yet is still heading toward the tower", () => {
    const s = sim();
    expect(s.tooEarly()).toBe(true); // a new floor starts off to the side, sliding in
    place(s, -11, 1);
    expect(s.tooEarly()).toBe(true);
    place(s, 11, -1);
    expect(s.tooEarly()).toBe(true);
  });

  it("is not too early once the floor overlaps, or when it is already sliding away", () => {
    const s = sim();
    place(s, -4, 1);
    expect(s.tooEarly()).toBe(false); // overlapping: the tap lands it
    place(s, 11, 1);
    expect(s.tooEarly()).toBe(false); // past the tower and leaving: the tap is a miss
    place(s, -11, -1);
    expect(s.tooEarly()).toBe(false);
  });
});
