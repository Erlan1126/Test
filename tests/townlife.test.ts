// Life in the town: citizens on the sidewalks and in the parks, traffic lights at the
// crossings, steam over the food shops and balloons over a bigger town. Counts follow the
// town (calm at the start), low graphics cuts them hard, and everything is a handful of draws.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CITIZEN_CAP, addCitizens, citizenCounts, type FootWays } from "../src/render3d/citizens";
import { LIGHT_CYCLE, lightFor, mustStop } from "../src/render3d/traffic";
import { addSteam, steamPuffs } from "../src/render3d/shopfx";
import { addTownBalloons, townBalloons } from "../src/render3d/skylife";

/** A straight sidewalk along x for the tests (no real streets). */
const line: FootWays = {
  spawn: () => ({ i: 0, j: 0, d: [1, 0], seg: null, turn: false, u: 0, lane: 0 }),
  step: (w, ds, _goal, pos, dir) => { w.u += ds; pos.set(w.u, 0, 0); dir.set(1, 0, 0); },
};

describe("citizens", () => {
  it("start calm and grow with the City Hall, the homes and the town's size", () => {
    const start = citizenCounts(1, 0, false, 0, 1, 20);
    expect(start.home).toBe(0);
    expect(start.walk).toBeLessThanOrEqual(6);
    const mid = citizenCounts(4, 0.4, false, 8, 2, 120);
    const big = citizenCounts(8, 1, false, 30, 6, 300);
    expect(mid.walk).toBeGreaterThan(start.walk);
    expect(big.walk).toBeGreaterThan(mid.walk);
    expect(big.home).toBeGreaterThan(mid.home);
    expect(big.park).toBeGreaterThanOrEqual(mid.park);
    expect(big.walk + big.home + big.park).toBeLessThanOrEqual(CITIZEN_CAP);
  });

  it("are about a third as many in low graphics", () => {
    const hi = citizenCounts(8, 1, false, 30, 6, 300), lo = citizenCounts(8, 1, true, 30, 6, 300);
    expect(lo.walk + lo.home + lo.park).toBeLessThanOrEqual(Math.ceil((hi.walk + hi.home + hi.park) * 0.4));
  });

  it("are four instanced draws at most, whatever the crowd, and walk when ticked", () => {
    const parent = new THREE.Group();
    const c = addCitizens({ parent, foot: line, hall: 8, busy: 1, low: false, streets: 300, homes: () => Array.from({ length: 20 }, (_, i) => ({ x: i * 3, z: 4 })), parks: () => [{ x: 0, z: 0, r: 1.8 }, { x: 9, z: 9, r: 1.2 }], doors: () => [{ x: 1, z: 1 }] });
    expect(c.count).toBeGreaterThan(30);
    const meshes = parent.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    expect(parent.children.length).toBeLessThanOrEqual(4);
    expect(meshes.reduce((a, m) => a + m.count, 0)).toBe(c.count);
    const m4 = new THREE.Matrix4(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    c.tick(0, 0.016, 0);
    meshes[0].getMatrixAt(0, m4); p0.setFromMatrixPosition(m4);
    c.tick(1, 1, 0);
    meshes[0].getMatrixAt(0, m4); p1.setFromMatrixPosition(m4);
    expect(p1.distanceTo(p0)).toBeGreaterThan(0.05);
    // (Kept light: every kind of person is a few hundred triangles at most.)
    for (const m of meshes) expect(m.geometry.attributes.position.count / 3).toBeLessThan(520);
  });

  it("are none without streets or parks", () => {
    const c = addCitizens({ parent: new THREE.Group(), foot: null, hall: 3, busy: 0.5, low: false, homes: () => [], parks: () => [], doors: () => [] });
    expect(c.count).toBe(0);
  });
});

describe("traffic lights", () => {
  it("never show green both ways, and give each way its turn", () => {
    let xs = 0, zs = 0;
    for (let t = 0; t < LIGHT_CYCLE; t += 0.1) {
      const x = lightFor(2, 3, [1, 0], t), z = lightFor(2, 3, [0, -1], t);
      expect(x === "green" && z === "green").toBe(false);
      if (x === "green") xs++;
      if (z === "green") zs++;
    }
    expect(xs).toBeGreaterThan(20);
    expect(zs).toBeGreaterThan(20);
  });

  it("only stop cars at real crossings, never at a bend or a roundabout", () => {
    const red = (t: number) => lightFor(1, 1, [1, 0], t) === "red";
    const t = Array.from({ length: 110 }, (_, k) => k / 10).find(red)!;
    expect(mustStop(1, 1, [1, 0], t, 4, false)).toBe(true);
    expect(mustStop(1, 1, [1, 0], t, 2, false)).toBe(false);
    expect(mustStop(1, 1, [1, 0], t, 4, true)).toBe(false);
  });
});

describe("shop moments and the town's sky", () => {
  it("puffs steam from each food shop in one draw, fewer in low graphics", () => {
    expect(steamPuffs(true)).toBeLessThan(steamPuffs(false));
    const g = new THREE.Group();
    const s = addSteam(g, [{ x: 0, y: 2, z: 0, s: 1 }, { x: 4, y: 3, z: 0, s: 1 }], false);
    expect(g.children).toHaveLength(1);
    expect(s.count).toBe(2 * steamPuffs(false));
    s.tick(1, 0);
    expect(addSteam(new THREE.Group(), [], false).count).toBe(0);
  });

  it("sends balloons over a bigger town only, and none in low graphics", () => {
    expect(townBalloons(3, false)).toBe(0);
    expect(townBalloons(4, false)).toBe(1);
    expect(townBalloons(8, false)).toBe(2);
    expect(townBalloons(8, true)).toBe(0);
    const g = new THREE.Group();
    const tick = addTownBalloons(g, 0, 0, 10, 2);
    expect(g.children).toHaveLength(2);
    tick(5, false);
    expect(g.children[0].position.y).toBeGreaterThan(5);
  });
});
