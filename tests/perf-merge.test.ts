import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placedCopy, splitByArea } from "../src/render3d/geom";
import { insidePoly } from "../src/render3d/townplan";

// The performance pass sped these up; they must give exactly the same numbers as before, so
// the towns look the same to the last vertex.

const same = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => {
  expect(Object.keys(a.attributes).sort()).toEqual(Object.keys(b.attributes).sort());
  for (const k of Object.keys(a.attributes)) {
    const x = a.attributes[k] as THREE.BufferAttribute, y = b.attributes[k] as THREE.BufferAttribute;
    expect(x.itemSize).toBe(y.itemSize);
    expect(x.normalized).toBe(y.normalized);
    expect(x.array.constructor).toBe(y.array.constructor);
    expect(Array.from(x.array)).toEqual(Array.from(y.array));
  }
  expect(a.index).toBeNull();
  expect(a.groups).toEqual(b.groups);
};

describe("placedCopy", () => {
  const mats = [
    new THREE.Matrix4(),
    new THREE.Matrix4().compose(new THREE.Vector3(3.3, -1.2, 7.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.4)), new THREE.Vector3(1.7, 0.4, 2.2)),
    new THREE.Matrix4().makeScale(-1, 2, 0.5).multiply(new THREE.Matrix4().makeRotationY(2.4)),
  ];
  const geos = (): THREE.BufferGeometry[] => {
    const box = new THREE.BoxGeometry(1.3, 0.7, 2.1, 2, 1, 3);
    const sphere = new THREE.SphereGeometry(0.6, 9, 7);
    const flat = new THREE.CylinderGeometry(0.4, 0.5, 1, 7).toNonIndexed();
    const coloured = new THREE.ConeGeometry(0.5, 1, 6);
    const c = new Uint8Array(coloured.attributes.position.count * 3).map((_, i) => (i * 37) % 255);
    coloured.setAttribute("color", new THREE.BufferAttribute(c, 3, true));
    const packed = new THREE.PlaneGeometry(1, 1);
    packed.setAttribute("position", new THREE.BufferAttribute(new Int16Array(packed.attributes.position.array.length).map((_, i) => i * 1000), 3, true));
    return [box, sphere, flat, coloured, packed];
  };
  it("gives the same geometry as clone, applyMatrix4 and toNonIndexed", () => {
    for (const m of mats) for (const g of geos()) {
      let ref = g.clone().applyMatrix4(m);
      if (ref.index) ref = ref.toNonIndexed();
      same(placedCopy(g, m), ref);
    }
  });
  it("keeps only the attributes asked for", () => {
    for (const m of mats) for (const g of geos()) {
      let ref = g.clone().applyMatrix4(m);
      if (ref.index) ref = ref.toNonIndexed();
      for (const k of Object.keys(ref.attributes)) if (!["position", "normal", "uv"].includes(k)) ref.deleteAttribute(k);
      same(placedCopy(g, m, ["position", "normal", "uv"]), ref);
    }
  });
});

describe("insidePoly", () => {
  // The old version, for comparison.
  const before = (poly: [number, number][], x: number, z: number, m = 0) => {
    let inn = false, near = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inn = !inn;
      if (m > 0) {
        const ex = xj - xi, ez = zj - zi, L = ex * ex + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((x - xi) * ex + (z - zi) * ez) / L));
        near = Math.min(near, Math.hypot(x - (xi + ex * t), z - (zi + ez * t)));
      }
    }
    return inn && (m <= 0 || near >= m);
  };
  it("answers as before, near the edge and far from it", () => {
    const blob: [number, number][] = Array.from({ length: 180 }, (_, i) => { const a = (i / 180) * Math.PI * 2, r = 10 + 3 * Math.sin(a * 5) + Math.cos(a * 3); return [r * Math.cos(a), r * Math.sin(a)]; });
    let n = 0;
    for (let x = -15; x <= 15; x += 0.37) for (let z = -15; z <= 15; z += 0.41) for (const m of [0, 0.3, 0.45, 1, 2.5]) { expect(insidePoly(blob, x, z, m)).toBe(before(blob, x, z, m)); n++; }
    expect(n).toBeGreaterThan(20000);
  });
});

describe("splitByArea", () => {
  it("cuts a wide mesh into neighbourhoods without changing a single triangle", () => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 900; i++) parts.push(placedCopy(new THREE.BoxGeometry(0.8, 1 + (i % 5), 0.8), new THREE.Matrix4().makeTranslation((i % 30) * 3 - 45, 0, Math.floor(i / 30) * 3 - 45)));
    const whole = mergeGeometries(parts)!;
    const tri = (g: THREE.BufferGeometry, t: number) => Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return Array.from(a.array.slice(t * 3 * a.itemSize, (t + 1) * 3 * a.itemSize)).join(","); }).join("|");
    const pieces = splitByArea(whole, 1000);
    expect(pieces.length).toBeGreaterThan(5);
    const all = new Map<string, number>();
    for (let t = 0; t < whole.attributes.position.count / 3; t++) { const k = tri(whole, t); all.set(k, (all.get(k) ?? 0) + 1); }
    let n = 0;
    for (const p of pieces) {
      expect(p.attributes.position.count / 3).toBeLessThanOrEqual(1000 * 1.5 + 12);
      for (let t = 0; t < p.attributes.position.count / 3; t++) { const k = tri(p, t); expect(all.get(k)).toBeGreaterThan(0); all.set(k, all.get(k)! - 1); n++; }
      // Each piece covers a small part of the area, so it can be skipped off screen.
      p.computeBoundingSphere();
      expect(p.boundingSphere!.radius).toBeLessThan(40);
    }
    expect(n).toBe(whole.attributes.position.count / 3);
  });
  it("leaves a small mesh whole", () => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    expect(splitByArea(g)).toEqual([g]);
  });
});
