// Geometry for buildings: any convex footprint raised into a prism, with texture
// coordinates in world units so window textures line up the same on every floor.
import * as THREE from "three";
import type { XZ } from "../render/footprint";

/** Height of one floor in world units (the 2D view drew a floor 1.3x a ground unit). */
export const FH = 1.3;

/**
 * A prism over a counter-clockwise footprint from y0 to y1 (world units). Group 0 is the
 * walls (u runs along the wall in units of 2 world units, v one floor per unit), group 1
 * the roof. Normals are flat, so angled shapes keep crisp edges; a round footprint's many
 * facets read as a smooth curve once lit.
 */
export function prism(pts: XZ[], y0: number, y1: number, smooth = false, vOff = 0): THREE.BufferGeometry {
  const n = pts.length;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const idx: number[] = [];
  let u = 0;
  const vTop = (y1 - y0) / FH;
  // Vertex normals for smooth (round) footprints: average of the two faces at each corner.
  const edgeN = pts.map((a, i) => {
    const b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  });
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-4) continue;
    let na = edgeN[i], nb = edgeN[i];
    if (smooth) {
      const p = edgeN[(i + n - 1) % n], q = edgeN[(i + 1) % n];
      na = norm2(edgeN[i][0] + p[0], edgeN[i][1] + p[1]);
      nb = norm2(edgeN[i][0] + q[0], edgeN[i][1] + q[1]);
    }
    const base = pos.length / 3;
    pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
    nor.push(na[0], 0, na[1], nb[0], 0, nb[1], nb[0], 0, nb[1], na[0], 0, na[1]);
    uv.push(u / 2, vOff, (u + len) / 2, vOff, (u + len) / 2, vOff + vTop, u / 2, vOff + vTop);
    // Wound so the outside is the front face.
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    u += len;
  }
  const wallCount = idx.length;
  // Roof: a fan from the first corner (the footprint is convex).
  const roof = pos.length / 3;
  for (const p of pts) { pos.push(p[0], y1, p[1]); nor.push(0, 1, 0); uv.push(p[0] / 8, p[1] / 8); }
  for (let i = 1; i < n - 1; i++) idx.push(roof, roof + i + 1, roof + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.addGroup(0, wallCount, 0);
  g.addGroup(wallCount, idx.length - wallCount, 1);
  return g;
}

function norm2(x: number, z: number): number[] {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/** A box footprint, counter-clockwise. */
export const boxFoot = (b: { x0: number; x1: number; z0: number; z1: number }): XZ[] =>
  [[b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1], [b.x0, b.z0]];

const placeN = new THREE.Matrix3();
/** A piece's geometry moved by `m` and without an index, ready to merge: the same numbers as
 *  `geo.clone().applyMatrix4(m).toNonIndexed()`, made in one pass over the plain arrays instead
 *  of three (copy, move, unpack) and without working out bounds nobody reads. A big town merges
 *  tens of thousands of pieces, and this was a good part of the wait while it was built.
 *  `keep` limits which attributes come along (the rest are left out, not copied then dropped).
 *  Anything unusual (packed or interleaved data, morphs, tangents) takes the general route. */
export function placedCopy(geo: THREE.BufferGeometry, m: THREE.Matrix4, keep?: readonly string[]): THREE.BufferGeometry {
  const attrs = geo.attributes, pos = attrs.position as THREE.BufferAttribute | undefined, nor = attrs.normal as THREE.BufferAttribute | undefined;
  const plainF = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined) => !a || (!(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized && a.itemSize === 3);
  const simple = !!pos && plainF(pos) && plainF(nor) && !attrs.tangent && !Object.keys(geo.morphAttributes).length
    && Object.values(attrs).every(a => !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute);
  if (!simple) {
    let g = geo.clone().applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();
    if (keep) for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    return g;
  }
  const idx = geo.index?.array ?? null, out = new THREE.BufferGeometry();
  for (const name of Object.keys(attrs)) {
    if (keep && !keep.includes(name)) continue;
    const a = attrs[name] as THREE.BufferAttribute, k = a.itemSize, src = a.array;
    let arr: typeof src;
    if (idx) {
      arr = new (src.constructor as new (n: number) => typeof src)(idx.length * k);
      for (let i = 0, o = 0; i < idx.length; i++) for (let j = 0, b = idx[i] * k; j < k; j++) arr[o++] = src[b + j];
    } else arr = src.slice() as typeof src;
    out.setAttribute(name, new THREE.BufferAttribute(arr, k, a.normalized));
  }
  // Positions: as Vector3.applyMatrix4 (with the divide, for any matrix).
  const e = m.elements, p = out.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
  // Normals: the normal matrix, then normalized (as Vector3.applyNormalMatrix).
  const na = out.attributes.normal as THREE.BufferAttribute | undefined;
  if (na) {
    const n = placeN.getNormalMatrix(m).elements, q = na.array as Float32Array;
    for (let i = 0; i < q.length; i += 3) {
      const x = q[i], y = q[i + 1], z = q[i + 2];
      let nx = n[0] * x + n[3] * y + n[6] * z, ny = n[1] * x + n[4] * y + n[7] * z, nz = n[2] * x + n[5] * y + n[8] * z;
      const s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= s; ny *= s; nz *= s;
      q[i] = nx; q[i + 1] = ny; q[i + 2] = nz;
    }
  }
  for (const g of geo.groups) out.addGroup(g.start, g.count, g.materialIndex);
  if (!idx) { out.name = geo.name; out.setDrawRange(geo.drawRange.start, geo.drawRange.count); }
  return out;
}

/** Merged meshes are cut up to about this many triangles. One mesh as wide as the whole town
 *  can't be skipped when most of it is off screen (the town is zoomed in: about a fifth of it
 *  shows), so every frame drew all of it, twice with shadows. In pieces of this size the
 *  phone draws only the neighbourhoods in view, for a few more draws. */
export const CHUNK_TRIS = 12000;
/** A piece wider than this many 8 m squares is cut further, if it has a fair share of triangles. */
const WIDE_CELLS = 5;

/** A merged (unindexed) geometry cut into neighbourhoods of about `max` triangles: the ground
 *  is cut into 8 m squares, and the squares are grouped by halving the area along its wider
 *  side, at the middle by triangles, until each group is small enough. Every triangle keeps
 *  its exact numbers and, within its piece, its order. Small or unusual geometry stays whole. */
export function splitByArea(geo: THREE.BufferGeometry, max = CHUNK_TRIS): THREE.BufferGeometry[] {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos || geo.index || geo.groups.length || Object.keys(geo.morphAttributes).length) return [geo];
  const tris = Math.floor(pos.count / 3);
  if (tris <= max / 6 || tris * 3 !== pos.count) return [geo];
  if (Object.values(geo.attributes).some(a => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)) return [geo];
  const S = 8, cellOf = new Int32Array(tris), cells = new Map<number, { x: number; z: number; n: number; id: number; chunk: number }>(), list: { x: number; z: number; n: number; id: number; chunk: number }[] = [];
  // (Straight from the array when it's plain numbers: the same values, without a call per corner.)
  const P = pos.itemSize === 3 && !pos.normalized ? pos.array : null;
  for (let t = 0; t < tris; t++) {
    const v = t * 3, o = v * 3;
    const cx = P ? (P[o] + P[o + 3] + P[o + 6]) / 3 : (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
    const cz = P ? (P[o + 2] + P[o + 5] + P[o + 8]) / 3 : (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
    // (A number key per 8 m square: the town spans far less than 65,536 squares either way.)
    const gx = Math.floor(cx / S), gz = Math.floor(cz / S), key = gx * 65536 + gz;
    let c = cells.get(key);
    if (!c) { c = { x: gx, z: gz, n: 0, id: list.length, chunk: 0 }; cells.set(key, c); list.push(c); }
    c.n++; cellOf[t] = c.id;
  }
  let chunks = 0;
  const split = (l: typeof list): void => {
    const n = l.reduce((s, c) => s + c.n, 0);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const c of l) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
    // (Small enough, unless it's a thin spread over a wide area, which is cut further.)
    const wide = Math.max(x1 - x0, z1 - z0) + 1 > WIDE_CELLS && n > max / 6;
    if ((n <= max && !wide) || l.length < 2) { const id = chunks++; for (const c of l) c.chunk = id; return; }
    const ax = x1 - x0 >= z1 - z0 ? "x" : "z";
    const sorted = l.slice().sort((a, b) => a[ax] - b[ax] || a.id - b.id);
    let acc = 0, k = 0;
    for (; k < sorted.length - 2; k++) { acc += sorted[k].n; if (acc >= n / 2) break; }
    split(sorted.slice(0, k + 1));
    split(sorted.slice(k + 1));
  };
  split(list);
  if (chunks < 2) return [geo];
  const count = new Int32Array(chunks);
  for (let t = 0; t < tris; t++) count[list[cellOf[t]].chunk]++;
  const out: THREE.BufferGeometry[] = [];
  for (let c = 0; c < chunks; c++) out.push(new THREE.BufferGeometry());
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name] as THREE.BufferAttribute, k = a.itemSize * 3, src = a.array;
    const arrs = Array.from(count, n => new (src.constructor as new (n: number) => typeof src)(n * k)), at = new Int32Array(chunks);
    for (let t = 0; t < tris; t++) {
      const c = list[cellOf[t]].chunk, dst = arrs[c], o = at[c];
      for (let j = 0, b = t * k; j < k; j++) dst[o + j] = src[b + j];
      at[c] = o + k;
    }
    arrs.forEach((arr, c) => out[c].setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)));
  }
  return out;
}

/** How tall a geometry is, top to bottom. */
export function heightOf(geo: THREE.BufferGeometry): number {
  const p = geo.attributes.position as THREE.BufferAttribute;
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return y1 - y0;
}
