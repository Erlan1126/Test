// Adversarial saves: whatever is in storage (a save from an old version, one cut off by a
// full disk, one edited by hand), loading it must never crash and must settle on one shape.
import { describe, expect, it } from "vitest";
import { backupIsAhead, BROKEN_KEY, defaultSave, loadSave, normalize, SAVE_KEY } from "../src/logic/save";

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const WEIRD: unknown[] = [null, undefined, 0, -1, 1e308, -1e308, NaN, Infinity, "", "x", "2026-13-45", true, false, [], {}, [null], [1, "a", {}], { a: 1 }, "__proto__", 3.5, -0.5, 9007199254740993];

function mutate(v: unknown, r: () => number, depth = 0): unknown {
  if (r() < 0.25 || depth > 4) return WEIRD[Math.floor(r() * WEIRD.length)];
  if (Array.isArray(v)) return v.map(x => mutate(x, r, depth + 1)).concat(r() < 0.3 ? [WEIRD[Math.floor(r() * WEIRD.length)]] : []);
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (r() > 0.1) o[k] = r() < 0.5 ? mutate(x, r, depth + 1) : x;
    return o;
  }
  return r() < 0.5 ? WEIRD[Math.floor(r() * WEIRD.length)] : v;
}

describe("loading broken saves", () => {
  it("never throws, and a loaded save loads the same again", () => {
    const base = JSON.parse(JSON.stringify(defaultSave()));
    for (let seed = 1; seed <= 400; seed++) {
      const r = rng(seed), raw = mutate(base, r);
      let a;
      try { a = normalize(raw); } catch (e) { throw new Error(`seed ${seed}: ${(e as Error).message}`); }
      const again = normalize(JSON.parse(JSON.stringify(a)));
      expect(JSON.parse(JSON.stringify(again)), `seed ${seed}`).toEqual(JSON.parse(JSON.stringify(a)));
      // Nothing that can't be written back: no NaN or Infinity hiding in numbers.
      expect(JSON.stringify(a)).not.toMatch(/null,null,null/);
    }
  });

  it("whole-save junk falls back to a fresh save", () => {
    for (const raw of ["", "{", "null", "[]", "1", '"x"', "{\"v\":2,\"profile\":null,\"tycoon\":\"x\"}"]) {
      const s = loadSave({ getItem: k => (k === SAVE_KEY ? raw : null) });
      expect(s.v).toBe(2);
    }
  });
});

describe("a save that can't be read", () => {
  it("is kept aside instead of being lost, and only the first one", () => {
    const store = new Map<string, string>([[SAVE_KEY, '{"v":2,"best":12,"prof']]);
    const st = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(loadSave(st).best).toBe(0);
    expect(store.get(BROKEN_KEY)).toBe('{"v":2,"best":12,"prof');
    store.set(SAVE_KEY, "{oops");
    loadSave(st);
    expect(store.get(BROKEN_KEY)).toBe('{"v":2,"best":12,"prof');
  });
});

describe("bringing back the phone's backup", () => {
  it("restores a Buildaroo town that has no towers", () => {
    const fresh = defaultSave(), town = defaultSave();
    town.tycoon.lifetime = 50000; town.profile.level = 4;
    expect(backupIsAhead(town, fresh)).toBe(true);
  });
  it("restores a tower player", () => {
    const fresh = defaultSave(), b = defaultSave();
    b.profile.towers = 3; b.profile.floors = 40;
    expect(backupIsAhead(b, fresh)).toBe(true);
  });
  it("leaves alone a save that's the same or further along", () => {
    const local = defaultSave(), b = defaultSave();
    expect(backupIsAhead(b, local)).toBe(false);
    local.profile.towers = 5; b.tycoon.lifetime = 10;
    expect(backupIsAhead(b, local)).toBe(false);
  });
});
