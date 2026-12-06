// The toy-diorama look shared by the town's buildings: a warm palette (creams, terracotta,
// butter, sage, teal, dusty pink, lilac; no pure white, black or cold blue-grey), chunky
// chamfered blocks that catch a bright edge of light like a painted wooden model, and small
// pieces of charm (flower boxes, lanterns, roof tiles, rooftop plant) the models share.
// Everything here is plain geometry and plain colours: the town merges it into a few meshes
// with the colours baked in per vertex, so none of it costs a draw call.
import * as THREE from "three";

/** The art direction's palette (warm, soft, saturated but never neon). */
export const TOY = {
  cream: "#f3d9a6", ivory: "#f7e6c4", trim: "#fbeedb", sand: "#ecd2a8", stone: "#e2d2b8", stoneDk: "#c9b495",
  terra: "#cf6e4a", terraDk: "#a8503a", roofTerra: "#c2603e", brick: "#b8664a",
  butter: "#f6d27a", honey: "#e8b04a", sage: "#9cc08a", leaf: "#6aa85a", leafDk: "#4e8a4a",
  teal: "#5fb4a8", tealDk: "#3f8f86", water: "#86d0cf", pink: "#e9a6a0", rose: "#d97a7a", lilac: "#b8a2d8", plum: "#7a5a7a",
  /** Warm darks in place of black and navy. */
  ink: "#4a3934", cocoa: "#6a4a3c", wood: "#a8724a", woodDk: "#7a5038",
  /** Warm metal and slate in place of cold blue-grey. */
  metal: "#9a8f86", metalDk: "#6e625c", slate: "#6e5f63", slateLt: "#8a7a7c",
  glassWarm: "#bfe3e6", bulb: "#fff1c4",
} as const;

/** Cold or harsh colours the older models used, mapped to their warm toy counterparts. */
const WARM: Record<string, string> = {
  "#ffffff": TOY.ivory, "#fbf8ff": TOY.trim, "#fff6e8": TOY.cream, "#fff1e0": TOY.cream, "#fff1d0": "#fbeccc",
  "#e6e1f2": "#efe4d2", "#e9e4f5": TOY.sand, "#d9d2e6": TOY.stone, "#efe7d8": TOY.sand, "#e6f6ff": "#e4f2ee",
  "#c0c4dd": "#cbbfb2", "#c8cce0": "#cdc2b4", "#e8ecf4": "#e6ddd2",
  "#4a4f7a": TOY.metalDk, "#3a2f5a": TOY.ink, "#3a3f6a": TOY.ink, "#2a2f4a": TOY.ink, "#2a1f4a": TOY.ink, "#4a3a5a": TOY.slate, "#4a3a6a": TOY.plum,
  "#3fbf6a": "#3fae5c", "#3a3f4a": TOY.metalDk, "#8a5a3a": TOY.woodDk, "#b07a4a": TOY.wood,
  "#cfeeff": "#d6eef0", "#d9f4ff": "#d8f0ee", "#cfe9ff": "#cfe8e8", "#4fc3ff": "#5ec4c8", "#6fc6ff": "#66c8c8",
  "#2a2e38": TOY.ink, "#4a4f5a": TOY.slate, "#3a3f48": TOY.metalDk, "#f4f4f0": TOY.ivory, "#2a3a4a": "#4a5a58", "#e8ecf0": "#ece2d4",
  "#e8334f": "#d9534a", "#ff4f8b": "#ef6f8a", "#4f8bff": "#6a9ad8", "#ffc93c": TOY.butter,
};
/** A colour as the toy palette would paint it (unknown colours pass through). */
export function warm(c: string | THREE.Color): string | THREE.Color {
  if (typeof c !== "string") return c;
  return WARM[c.toLowerCase()] ?? c;
}
/** Business colours softened toward the palette: a touch of cream so a brand's purple or
 *  blue sits with the terracotta and sage instead of shouting over them. */
export function soften(c: string, _k = 0.18): string {
  // (The art direction wants each business's own colour strong: saturated, never neon. So
  // the hue stays, the saturation is only capped, a blue leans warm toward cornflower and a
  // green toward leaf, and very light or very dark shades come in from the edges.)
  const col = new THREE.Color(c), hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  let h = hsl.h * 360;
  if (h > 195 && h < 260) h += (228 - h) * 0.4;
  else if (h > 95 && h < 175) h += (135 - h) * 0.3;
  col.setHSL(h / 360, Math.min(hsl.s, 0.78), Math.min(0.74, Math.max(0.3, hsl.l)));
  return "#" + col.getHexString();
}

/** A box with its edges and corners cut at 45°, standing on y = 0 (centred on x and z):
 *  the chunky, hand-made look, and the cut edges catch a line of light. Flat shaded, 44
 *  triangles. `r` is the size of the cut. */
export function chamferBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const X = w / 2, Y = h, Z = d / 2;
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => { pos.push(...a, ...b, ...c); };
  const quad = (a: number[], b: number[], c: number[], d2: number[]) => { tri(a, b, c); tri(a, c, d2); };
  // The 24 points: each corner of the box split in three (one per face it touches).
  const P = (sx: number, sy: number, sz: number, face: "x" | "y" | "z") => {
    const x = face === "x" ? sx * X : sx * (X - r);
    const y = face === "y" ? (sy > 0 ? Y : 0) : (sy > 0 ? Y - r : r);
    const z = face === "z" ? sz * Z : sz * (Z - r);
    return [x, y, z];
  };
  // Faces (wound counter-clockwise seen from outside).
  quad(P(1, -1, 1, "x"), P(1, -1, -1, "x"), P(1, 1, -1, "x"), P(1, 1, 1, "x"));
  quad(P(-1, -1, -1, "x"), P(-1, -1, 1, "x"), P(-1, 1, 1, "x"), P(-1, 1, -1, "x"));
  quad(P(-1, 1, 1, "y"), P(1, 1, 1, "y"), P(1, 1, -1, "y"), P(-1, 1, -1, "y"));
  quad(P(-1, -1, -1, "y"), P(1, -1, -1, "y"), P(1, -1, 1, "y"), P(-1, -1, 1, "y"));
  quad(P(-1, -1, 1, "z"), P(1, -1, 1, "z"), P(1, 1, 1, "z"), P(-1, 1, 1, "z"));
  quad(P(1, -1, -1, "z"), P(-1, -1, -1, "z"), P(-1, 1, -1, "z"), P(1, 1, -1, "z"));
  // Edge bevels: along x (between y and z faces), along y (x and z), along z (x and y).
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const a = P(-1, sy, sz, "y"), b = P(1, sy, sz, "y"), c = P(1, sy, sz, "z"), e = P(-1, sy, sz, "z");
    if (sy * sz > 0) quad(e, c, b, a); else quad(a, b, c, e);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const a = P(sx, -1, sz, "x"), b = P(sx, 1, sz, "x"), c = P(sx, 1, sz, "z"), e = P(sx, -1, sz, "z");
    if (sx * sz > 0) quad(a, b, c, e); else quad(e, c, b, a);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const a = P(sx, sy, -1, "x"), b = P(sx, sy, 1, "x"), c = P(sx, sy, 1, "y"), e = P(sx, sy, -1, "y");
    if (sx * sy > 0) quad(e, c, b, a); else quad(a, b, c, e);
  }
  // Corner triangles.
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const a = P(sx, sy, sz, "x"), b = P(sx, sy, sz, "y"), c = P(sx, sy, sz, "z");
    if (sx * sy * sz > 0) tri(a, b, c); else tri(a, c, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  orient(g, (cx, cy, cz, out) => out.set(cx, cy - h / 2, cz));
  return g;
}

/** Turns every triangle of a plain (unindexed) geometry to face the way `dir` says it should
 *  (from its middle), then gives it flat normals: shapes built by hand never show inside out. */
export function orient(g: THREE.BufferGeometry, dir: (cx: number, cy: number, cz: number, out: THREE.Vector3) => THREE.Vector3): void {
  const p = g.attributes.position as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), want = new THREE.Vector3();
  for (let t = 0; t + 2 < p.count; t += 3) {
    a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c.fromBufferAttribute(p, t + 2);
    dir((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3, want);
    b.sub(a); c.sub(a);
    if (b.cross(c).dot(want) < 0) for (const at of Object.values(g.attributes) as THREE.BufferAttribute[]) for (let k = 0; k < at.itemSize; k++) { const v = at.getComponent(t + 1, k); at.setComponent(t + 1, k, at.getComponent(t + 2, k)); at.setComponent(t + 2, k, v); }
  }
  g.computeVertexNormals();
}

/** Shading baked into a piece's vertices (1 = its own colour): the town's merge multiplies
 *  its colour by this per vertex, so stripes and gradients cost nothing to draw. */
export function tone(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const p = g.attributes.position, t = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) t[i] = f(p.getX(i), p.getY(i), p.getZ(i));
  g.setAttribute("tone", new THREE.BufferAttribute(t, 1));
  return g;
}

/** A pitched roof over a w (along x) × d block from y = 0, with eaves overhanging by `ov` and
 *  courses of tiles: alternating light and dark bands baked into its colour. Geometry only,
 *  centred on x and z. */
export function tiledGable(w: number, d: number, rise: number, ov = 0.16, courses = 5): THREE.BufferGeometry {
  const hw = w / 2 + ov, hd = d / 2 + ov, pos: number[] = [], tn: number[] = [];
  // Each slope is split into `courses` strips; a strip's lower edge sits a little proud (it
  // overlaps the next), so each row of tiles throws a line of light.
  for (const s of [-1, 1]) for (let i = 0; i < courses; i++) {
    const t0 = i / courses, t1 = (i + 1) / courses;
    const z0 = s * hd * (1 - t0), z1 = s * hd * (1 - t1), y0 = rise * t0 - 0.025, y1 = rise * t1;
    const lip = s * 0.02;
    const a = [-hw, y0, z0 + lip], b = [hw, y0, z0 + lip], c = [hw, y1, z1], e = [-hw, y1, z1];
    const k = i % 2 ? 0.9 : 1.0, kb = 0.82;
    if (s > 0) pos.push(...a, ...b, ...c, ...a, ...c, ...e); else pos.push(...b, ...a, ...e, ...b, ...e, ...c);
    tn.push(kb, kb, k, kb, k, k);
  }
  // The gable ends (closed triangles) and the eaves' underside.
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 + 0.002);
    // (A pentagon, so it reaches right up under the slopes: no gap shows at the ends.)
    const ye = rise * (ov / hd) - 0.03;
    const a = [x, -0.02, -d / 2], b = [x, -0.02, d / 2], c = [x, rise - 0.03, 0], e = [x, ye, d / 2], f = [x, ye, -d / 2];
    for (const [p1, p2, p3] of [[a, b, e], [a, e, c], [a, c, f]]) {
      if (sx > 0) pos.push(...p1, ...p3, ...p2); else pos.push(...p1, ...p2, ...p3);
      tn.push(0.95, 0.95, 0.95);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("tone", new THREE.Float32BufferAttribute(tn, 1));
  // (Ends face out along x, slopes up and out along z.)
  orient(g, (cx, _cy, cz, out) => (Math.abs(Math.abs(cx) - (w / 2 + 0.002)) < 1e-3 ? out.set(Math.sign(cx), 0, 0) : out.set(0, 1, Math.sign(cz))));
  return g;
}

/** A small piece placed by its bottom centre. */
type Put = (geo: THREE.BufferGeometry, mat: THREE.Material) => void;
type Mat = (c: string, rough?: number, metal?: number) => THREE.Material;

/** A window box of flowers under a window (front facing +z at z). */
export function flowerBox(put: Put, c: Mat, x: number, y: number, z: number, w: number, seed = 0): void {
  put(new THREE.BoxGeometry(w, 0.1, 0.12).translate(x, y + 0.05, z + 0.06), c(TOY.woodDk, 0.8));
  const cols = [TOY.rose, TOY.butter, TOY.lilac, TOY.pink, "#f08a5a"];
  const n = Math.max(2, Math.round(w / 0.1));
  for (let i = 0; i < n; i++) put(new THREE.IcosahedronGeometry(0.05, 0).translate(x - w / 2 + (i + 0.5) * (w / n), y + 0.13, z + 0.06), c(i % 2 ? TOY.leaf : cols[(i + seed) % cols.length], 0.8));
}

/** A wall lantern beside a door (front facing +z). */
export function wallLamp(put: Put, c: Mat, bulb: THREE.Material, x: number, y: number, z: number): void {
  put(new THREE.BoxGeometry(0.04, 0.12, 0.08).translate(x, y, z + 0.04), c(TOY.ink, 0.5));
  put(new THREE.BoxGeometry(0.09, 0.12, 0.09).translate(x, y + 0.08, z + 0.1), bulb);
  put(new THREE.ConeGeometry(0.08, 0.06, 4).rotateY(Math.PI / 4).translate(x, y + 0.17, z + 0.1), c(TOY.ink, 0.5));
}

/** What stands on a flat roof, by its owner's character: "ac" (air-con units and a vent),
 *  "tank" (a wooden water tower on legs), "solar" (tilted panels), "garden" (planters and a
 *  little tree), "pergola" (a timber frame over a deck). (cx, y, cz) is the roof's middle;
 *  w × d its size. */
export type RoofKind = "ac" | "tank" | "solar" | "garden" | "pergola";
export function roofDetail(put: Put, c: Mat, kind: RoofKind, cx: number, y: number, cz: number, w: number, d: number): void {
  const hx = Math.max(0.2, w / 2 - 0.35), hz = Math.max(0.2, d / 2 - 0.35);
  switch (kind) {
    case "ac":
      for (const [ax, az] of [[-hx * 0.6, -hz * 0.5], [hx * 0.4, -hz * 0.6]]) {
        put(chamferBox(0.36, 0.22, 0.28, 0.03).translate(cx + ax, y, cz + az), c("#d8cfc2", 0.6));
        put(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).translate(cx + ax, y + 0.23, cz + az), c(TOY.metalDk, 0.5));
      }
      put(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8).translate(cx + hx * 0.7, y + 0.15, cz + hz * 0.5), c(TOY.metal, 0.5));
      put(new THREE.ConeGeometry(0.09, 0.07, 8).translate(cx + hx * 0.7, y + 0.33, cz + hz * 0.5), c(TOY.metal, 0.5));
      break;
    case "tank": {
      const tx = cx + hx * 0.5, tz = cz - hz * 0.4;
      for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) put(new THREE.BoxGeometry(0.04, 0.3, 0.04).translate(tx + lx, y + 0.15, tz + lz), c(TOY.woodDk, 0.8));
      put(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12).translate(tx, y + 0.48, tz), c(TOY.wood, 0.85));
      for (const by of [0.36, 0.58]) put(new THREE.CylinderGeometry(0.225, 0.225, 0.025, 12).translate(tx, y + by, tz), c(TOY.metalDk, 0.5));
      put(new THREE.ConeGeometry(0.25, 0.18, 12).translate(tx, y + 0.75, tz), c(TOY.terraDk, 0.75));
      break;
    }
    case "solar":
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const px = cx + (i - 0.5) * Math.min(0.62, hx * 1.1), pz = cz + (j - 0.5) * Math.min(0.5, hz * 1.1);
        put(new THREE.BoxGeometry(0.5, 0.025, 0.36).rotateX(-0.45).translate(px, y + 0.14, pz), c("#3d5a78", 0.25));
        put(new THREE.BoxGeometry(0.04, 0.12, 0.04).translate(px, y + 0.06, pz - 0.08), c(TOY.metal, 0.5));
      }
      break;
    case "garden":
      put(new THREE.BoxGeometry(w - 0.3, 0.03, d - 0.3).translate(cx, y + 0.015, cz), c(TOY.sage, 0.95));
      for (const sx of [-1, 1]) {
        put(new THREE.BoxGeometry(0.22, 0.14, Math.max(0.3, d - 0.6)).translate(cx + sx * hx, y + 0.07, cz), c(TOY.wood, 0.8));
        put(new THREE.IcosahedronGeometry(0.12, 0).scale(1, 0.8, 2.2).translate(cx + sx * hx, y + 0.2, cz), c(TOY.leaf, 0.9));
      }
      put(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 6).translate(cx, y + 0.15, cz - hz * 0.3), c(TOY.woodDk, 0.8));
      put(new THREE.IcosahedronGeometry(0.22, 0).translate(cx, y + 0.42, cz - hz * 0.3), c(TOY.leafDk, 0.9));
      break;
    case "pergola":
      put(new THREE.BoxGeometry(w - 0.3, 0.03, d - 0.3).translate(cx, y + 0.015, cz), c(TOY.wood, 0.85));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new THREE.BoxGeometry(0.05, 0.45, 0.05).translate(cx + sx * hx * 0.8, y + 0.225, cz + sz * hz * 0.8), c(TOY.woodDk, 0.8));
      for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.04, 0.04, hz * 1.8).translate(cx - hx * 0.8 + i * (hx * 1.6 / 4), y + 0.47, cz), c(TOY.woodDk, 0.8));
      put(new THREE.IcosahedronGeometry(0.14, 0).scale(1.6, 0.6, 1).translate(cx - hx * 0.6, y + 0.52, cz), c(TOY.leaf, 0.9));
      break;
  }
}

/** Like `tone`, but one value per triangle (from its middle), for crisp stripes and ribs on a
 *  plain (unindexed) geometry. */
export function toneFaces(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const p = g.attributes.position, t = new Float32Array(p.count);
  for (let i = 0; i + 2 < p.count; i += 3) {
    const v = f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3);
    t[i] = t[i + 1] = t[i + 2] = v;
  }
  g.setAttribute("tone", new THREE.BufferAttribute(t, 1));
  return g;
}

/** A hipped roof (four slopes up to a ridge along x) over a w × d block from y = 0, eaves out
 *  by `ov`, in courses of tiles (light and dark bands baked into its colour). Centred. */
export function tiledHip(w: number, d: number, rise: number, ov = 0.14, courses = 4): THREE.BufferGeometry {
  const hw = w / 2 + ov, hd = d / 2 + ov, ridge = Math.max(0, (w - d) / 2);
  const pos: number[] = [], tn: number[] = [];
  const at = (t: number) => [hw * (1 - t) + ridge * t, hd * (1 - t)];
  for (let i = 0; i < courses; i++) {
    const t0 = i / courses, t1 = (i + 1) / courses, [x0, z0] = at(t0), [x1, z1] = at(t1), y0 = rise * t0 - (i ? 0 : 0.02), y1 = rise * t1;
    const k = i % 2 ? 0.88 : 1;
    const quad = (a: number[], b: number[], c: number[], e: number[]) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); tn.push(0.84, 0.84, k, 0.84, k, k); };
    quad([-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1]);
    quad([x0, y0, -z0], [-x0, y0, -z0], [-x1, y1, -z1], [x1, y1, -z1]);
    quad([x0, y0, z0], [x0, y0, -z0], [x1, y1, -z1], [x1, y1, z1]);
    quad([-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, z1], [-x1, y1, -z1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("tone", new THREE.Float32BufferAttribute(tn, 1));
  // (The end slopes face out along x, the long ones along z; all of them up.)
  const side = (cx: number, cz: number) => Math.abs(cx) - ridge > Math.abs(cz) * ((hw - ridge) / hd);
  orient(g, (cx, _cy, cz, out) => (side(cx, cz) ? out.set(Math.sign(cx), 0.6, 0) : out.set(0, 0.6, Math.sign(cz))));
  return g;
}
