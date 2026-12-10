// Toy-diorama trees and bushes: chunky, rounded canopies made of a few soft "puffs" (low-poly
// balls with normals that point out from the whole crown, so a crown lights like one smooth,
// rounded mass), coloured on the vertices from a deep shade underneath to a sunlit top, with a
// little colour drift per tree. No leaf cards and no alpha, so they read clean from far away,
// merge into the town's one nature draw (trees.ts) and cost fewer triangles than the old
// leaf-card trees. Four looks for the town (round, tall oval, cone and blossom) plus the
// island-only kinds.
import * as THREE from "three";

/** The atlas's plain white spot (trees.ts R_PLAIN): every toy piece takes its colour from the
 *  vertices alone. */
const PLAIN_U = 0.875, PLAIN_V = 0.125;

/** A small, steady random from a seed. */
export function toyRng(seed: number): () => number {
  let a = (Math.floor(seed * 7919 + 104729) >>> 0) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}

const tmp = new THREE.Color(), tmp2 = new THREE.Color(), v3 = new THREE.Vector3();

/** Colours one piece (non-indexed) from `low` at its foot to `high` at its top, with optional
 *  normals pointing out from `centre` (squashed by `squash`, so an oval crown shades round). */
function paint(g: THREE.BufferGeometry, low: string, high: string, opts: { centre?: THREE.Vector3; squash?: THREE.Vector3; y0?: number; y1?: number; ao?: number } = {}): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  g !== geo && g.dispose();
  geo.computeVertexNormals();
  const p = geo.getAttribute("position"), n = p.count, nrm = geo.getAttribute("normal") as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!, y0 = opts.y0 ?? bb.min.y, y1 = opts.y1 ?? bb.max.y, h = Math.max(1e-4, y1 - y0);
  const lo = new THREE.Color(low), hi = new THREE.Color(high);
  const col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const y = p.getY(i);
    let k = Math.min(1, Math.max(0, (y - y0) / h));
    if (opts.centre) {
      const sq = opts.squash ?? new THREE.Vector3(1, 1, 1);
      v3.set((p.getX(i) - opts.centre.x) / sq.x, (y - opts.centre.y) / sq.y, (p.getZ(i) - opts.centre.z) / sq.z);
      const out = Math.min(1, v3.length());
      v3.normalize(); v3.y += 0.25; v3.normalize();
      nrm.setXYZ(i, v3.x, v3.y, v3.z);
      // (Deeper inside and underneath the crown: a soft occlusion, so it reads as a solid mass.)
      k = Math.min(1, k * 0.75 + out * 0.35 * (opts.ao ?? 1));
    }
    // A gentle S-curve: most of the crown in its middle tones, the top catching the light.
    const e = k * k * (3 - 2 * k);
    tmp.copy(lo).lerp(hi, e);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    uv[i * 2] = PLAIN_U; uv[i * 2 + 1] = PLAIN_V;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Nudges a ball's points in and out a little (the same amount for points that coincide, so
 *  the ball stays closed): a hand-made, lumpy puff instead of a perfect sphere. */
function lumpy(g: THREE.BufferGeometry, amt: number, seed: number): THREE.BufferGeometry {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453, f = 1 + (h - Math.floor(h) - 0.5) * 2 * amt;
    p.setXYZ(i, x * f, y * f, z * f);
  }
  return g;
}

/** A tapering trunk, root flare included. */
function trunk(parts: THREE.BufferGeometry[], h: number, r: number, low: string, high: string, lean = 0): void {
  const t = new THREE.CylinderGeometry(r * 0.72, r, h, 6, 1).translate(0, h / 2, 0);
  if (lean) t.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, lean, 0, 0, 0));
  parts.push(paint(t, low, high));
  parts.push(paint(new THREE.CylinderGeometry(r * 1.02, r * 1.45, r * 0.9, 6, 1).translate(0, r * 0.45, 0), low, low));
}

/** A crown of puffs: a big one in the middle and a few round it, all shaded as one mass. */
function crown(parts: THREE.BufferGeometry[], r: () => number, c: THREE.Vector3, R: number, sq: THREE.Vector3, n: number, low: string, high: string, seed: number, detail = 1): void {
  const pieces: [number, number, number, number][] = [[0, 0.05, 0, 0.78]];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.8, up = (r() - 0.35) * 0.7;
    pieces.push([Math.cos(a) * 0.5, up * 0.55, Math.sin(a) * 0.5, 0.52 + r() * 0.12]);
  }
  pieces.push([(r() - 0.5) * 0.2, 0.48, (r() - 0.5) * 0.2, 0.5]);
  for (const [px, py, pz, pr] of pieces) {
    const g = lumpy(new THREE.IcosahedronGeometry(R * pr, detail), 0.07, seed + px * 10);
    g.scale(sq.x, sq.y, sq.z).translate(c.x + px * R * sq.x, c.y + py * R * sq.y, c.z + pz * R * sq.z);
    parts.push(paint(g, low, high, { centre: c, squash: new THREE.Vector3(R * sq.x * 1.25, R * sq.y * 1.25, R * sq.z * 1.25), y0: c.y - R * sq.y * 1.1, y1: c.y + R * sq.y * 1.2 }));
  }
}

/** Shifts a colour pair a little (per tree), so a row of trees is never one flat green. */
function drift(pair: [string, string], r: () => number, amt = 1): [string, string] {
  const dh = (r() - 0.5) * 0.04 * amt, ds = (r() - 0.5) * 0.12 * amt, dl = (r() - 0.5) * 0.08 * amt;
  return [tmp.set(pair[0]).offsetHSL(dh, ds, dl).getStyle(), tmp2.set(pair[1]).offsetHSL(dh, ds, dl).getStyle()];
}

const BARK: [string, string] = ["#6b4a32", "#94694a"];
/** The town's greens: sage, leaf and a deeper olive (dark underside, sunlit top). */
const GREENS: [string, string][] = [["#3f7a3a", "#a8d468"], ["#4a8240", "#bfd977"], ["#356f3f", "#93c86a"], ["#507a34", "#c2d06a"]];

export type ToyKind = "oak" | "pine" | "cypress" | "birch" | "cherry" | "maple" | "apple" | "aspen";
export const TOY_KINDS = new Set<string>(["oak", "pine", "cypress", "birch", "cherry", "maple", "apple", "aspen"]);

/** A toy tree, about 2 units tall at s = 1, standing at the origin. `lite`: fewer puffs (the
 *  town's street and park trees, hundreds of them). */
export function toyTree(kind: ToyKind, seed: number, lite: boolean): THREE.BufferGeometry[] {
  const r = toyRng(seed), parts: THREE.BufferGeometry[] = [];
  const n = lite ? 3 : 4;
  switch (kind) {
    case "oak": {
      // The round tree: a short sturdy trunk and a full, wide dome.
      trunk(parts, 0.85, 0.1, BARK[0], BARK[1]);
      const [lo, hi] = drift(GREENS[Math.floor(r() * GREENS.length)], r);
      crown(parts, r, new THREE.Vector3(0, 1.32, 0), 0.68, new THREE.Vector3(1.05, 0.92, 1.05), n, lo, hi, seed);
      break;
    }
    case "maple": case "aspen": {
      // Warm autumn colour (terracotta to butter): the same round tree, a touch taller.
      trunk(parts, 0.9, 0.09, kind === "aspen" ? "#b8ae9c" : BARK[0], kind === "aspen" ? "#ece4d2" : BARK[1]);
      const [lo, hi] = drift(kind === "aspen" ? ["#c08a24", "#ffe07a"] : r() < 0.5 ? ["#b4502e", "#f5a35a"] : ["#c0702a", "#f7c25e"], r);
      crown(parts, r, new THREE.Vector3(0, 1.36, 0), 0.58, new THREE.Vector3(1, 1.02, 1), n, lo, hi, seed);
      break;
    }
    case "apple": {
      trunk(parts, 0.7, 0.09, BARK[0], BARK[1]);
      const [lo, hi] = drift(["#3f7a32", "#a6d266"], r);
      const c = new THREE.Vector3(0, 1.12, 0);
      crown(parts, r, c, 0.56, new THREE.Vector3(1.1, 0.85, 1.1), n, lo, hi, seed);
      // A few red apples on the outside of the crown.
      for (let k = 0; k < 7; k++) {
        const a = r() * Math.PI * 2, e = (r() - 0.3) * 1.1;
        parts.push(paint(new THREE.IcosahedronGeometry(0.06, 0).translate(c.x + Math.cos(a) * Math.cos(e) * 0.66, c.y + Math.sin(e) * 0.5, c.z + Math.sin(a) * Math.cos(e) * 0.66), "#b8282a", "#ff6a4a"));
      }
      break;
    }
    case "cherry": {
      // The blossom tree: a dusty-pink crown on a dark trunk.
      trunk(parts, 0.72, 0.085, "#4a3028", "#7a5446");
      const [lo, hi] = drift(r() < 0.6 ? ["#c97896", "#ffd6e4"] : ["#d48aa8", "#ffe4ee"], r, 0.6);
      crown(parts, r, new THREE.Vector3(0, 1.18, 0), 0.6, new THREE.Vector3(1.12, 0.82, 1.12), n, lo, hi, seed);
      break;
    }
    case "birch": {
      // The tall oval: a slim pale trunk and a light, upright crown.
      trunk(parts, 1.1, 0.065, "#cfc6b6", "#f4efe4");
      for (let k = 0; k < 4; k++) parts.push(paint(new THREE.BoxGeometry(0.06, 0.025, 0.012).translate(0, 0, 0.062).rotateY(r() * 6.3).translate(0, 0.25 + k * 0.22, 0), "#3a3430", "#3a3430"));
      const [lo, hi] = drift(["#5d8a3a", "#d8e88a"], r);
      crown(parts, r, new THREE.Vector3(0, 1.55, 0), 0.42, new THREE.Vector3(0.95, 1.45, 0.95), lite ? 2 : 3, lo, hi, seed);
      break;
    }
    case "pine": {
      // The cone: three soft, rounded tiers, deep green.
      trunk(parts, 0.45, 0.08, BARK[0], BARK[1]);
      const [lo, hi] = drift(["#24573e", "#6ea870"], r, 0.7);
      const c = new THREE.Vector3(0, 1.2, 0);
      for (let t = 0; t < 3; t++) {
        const w = 0.68 - t * 0.17, h = 0.72 - t * 0.1, y = 0.38 + t * 0.42;
        const g = lumpy(new THREE.ConeGeometry(w, h, lite ? 7 : 9, 2), 0.05, seed + t).translate(0, y + h / 2, 0);
        parts.push(paint(g, lo, hi, { centre: c, squash: new THREE.Vector3(0.8, 1.4, 0.8), y0: 0.3, y1: 2.0, ao: 0.6 }));
      }
      break;
    }
    case "cypress": {
      trunk(parts, 0.35, 0.06, BARK[0], BARK[1]);
      const [lo, hi] = drift(["#2a5a3a", "#78ac6a"], r, 0.6);
      const c = new THREE.Vector3(0, 1.2, 0);
      const g = lumpy(new THREE.IcosahedronGeometry(0.3, 1), 0.06, seed).scale(1, 3.0, 1).translate(0, 1.22, 0);
      parts.push(paint(g, lo, hi, { centre: c, squash: new THREE.Vector3(0.35, 1.0, 0.35), y0: 0.3, y1: 2.1, ao: 0.6 }));
      break;
    }
  }
  return parts;
}

export type ToyGarden = "bush" | "flowerbush" | "hedge" | "topiary" | "pot";
export const TOY_GARDEN = new Set<string>(["bush", "flowerbush", "hedge", "topiary", "pot"]);
const BLOOMS: [string, string][] = [["#d9557e", "#ff9fbe"], ["#e8a82a", "#ffe58a"], ["#8a6ad0", "#c8b4ff"], ["#e8744a", "#ffb48a"], ["#f2ece0", "#fffaf0"]];

/** Bushes, hedges and planted pots in the same rounded toy style. */
export function toyGarden(kind: ToyGarden, seed: number): THREE.BufferGeometry[] {
  const r = toyRng(seed), parts: THREE.BufferGeometry[] = [];
  const [lo, hi] = drift(GREENS[Math.floor(r() * GREENS.length)], r);
  const puff = (x: number, y: number, z: number, rad: number, sy = 0.85, c = new THREE.Vector3(x, y, z), sq = new THREE.Vector3(rad * 1.3, rad * 1.3 * sy, rad * 1.3)) => {
    const g = lumpy(new THREE.IcosahedronGeometry(rad, 1), 0.08, seed + x * 7).scale(1, sy, 1).translate(x, y, z);
    parts.push(paint(g, lo, hi, { centre: c, squash: sq, y0: c.y - sq.y, y1: c.y + sq.y }));
  };
  const blooms = (n: number, cx: number, cy: number, cz: number, rx: number, ry: number, pick: number) => {
    for (let k = 0; k < n; k++) {
      const fc = BLOOMS[pick >= 0 ? pick : Math.floor(r() * BLOOMS.length)], a = r() * Math.PI * 2, e = r() * 1.1;
      parts.push(paint(new THREE.IcosahedronGeometry(0.045, 0).translate(cx + Math.cos(a) * Math.cos(e) * rx, cy + Math.sin(e) * ry, cz + Math.sin(a) * Math.cos(e) * rx), fc[0], fc[1]));
    }
  };
  switch (kind) {
    case "bush":
      puff(0, 0.2, 0, 0.24); puff(0.17, 0.15, 0.06, 0.16, 0.8, new THREE.Vector3(0.05, 0.18, 0.02), new THREE.Vector3(0.36, 0.3, 0.36));
      break;
    case "flowerbush":
      puff(0, 0.2, 0, 0.25);
      blooms(9, 0, 0.22, 0, 0.24, 0.18, seed % 4);
      break;
    case "hedge": {
      // A clipped hedge: a soft-edged block with a rounded top.
      const c = new THREE.Vector3(0, 0.2, 0), sq = new THREE.Vector3(0.7, 0.26, 0.22);
      const core = new THREE.BoxGeometry(1.1, 0.3, 0.3, 4, 1, 1).translate(0, 0.15, 0);
      parts.push(paint(core, lo, hi, { centre: c, squash: sq, y0: -0.05, y1: 0.42 }));
      for (let k = 0; k < 4; k++) {
        const g = lumpy(new THREE.IcosahedronGeometry(0.19, 1), 0.06, seed + k).scale(1.2, 0.75, 0.85).translate(-0.4 + k * 0.27, 0.3, 0);
        parts.push(paint(g, lo, hi, { centre: c, squash: sq, y0: -0.05, y1: 0.42 }));
      }
      break;
    }
    case "topiary": {
      parts.push(paint(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 10).translate(0, 0.15, 0), "#a85a3a", "#d88a5e"));
      parts.push(paint(new THREE.CylinderGeometry(0.02, 0.022, 0.3, 5).translate(0, 0.42, 0), BARK[0], BARK[1]));
      puff(0, 0.72, 0, 0.22, 1);
      break;
    }
    case "pot": {
      parts.push(paint(new THREE.CylinderGeometry(0.16, 0.11, 0.24, 10).translate(0, 0.12, 0), "#9a5232", "#d88a5e"));
      puff(0, 0.3, 0, 0.15);
      blooms(7, 0, 0.32, 0, 0.15, 0.1, -1);
      break;
    }
  }
  return parts;
}
