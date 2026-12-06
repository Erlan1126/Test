// Every business has its own building for each of its five stages, so the district reads
// like a real town: a coffee cart grows into a café, a coffee house and finally a tower
// with a giant cup on top; a flower kiosk becomes a greenhouse, a glass botanical dome and
// a terraced garden tower; a launch pad becomes a space center and a galaxy gate.
// Buildings face local +z, stand on y = 0 and fit a lot of about 4.4 × 4.4.
import * as THREE from "three";
import { gfxLow, lowSeg } from "./quality";
import { TOY, chamferBox, flowerBox, roofDetail, soften, tiledGable, tiledHip, toneFaces, wallLamp, warm, type RoofKind } from "./toykit";

export interface ModelMats {
  /** A plain colored surface (cached per color). */
  c(color: string | THREE.Color, rough?: number, metal?: number): THREE.MeshStandardMaterial;
  /** Windows and glass (they light up at night). */
  win: THREE.MeshStandardMaterial;
  /** A sign in this color that glows at night. */
  sign(color: string | THREE.Color): THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  /** Little light bulbs (marquees, casinos). */
  bulb: THREE.MeshStandardMaterial;
}

type G = THREE.Group;
const PI = Math.PI;

/** The same materials, painting with the toy palette: the older models' cold greys, navies and
 *  pure whites come out as warm creams, cocoa and warm slate (see toykit.ts). */
const warmCache = new WeakMap<ModelMats, ModelMats>();
export function warmMats(m: ModelMats): ModelMats {
  if ((m as ModelMats & { warm?: boolean }).warm) return m;
  let w = warmCache.get(m);
  if (!w) {
    w = { ...m, c: (c, r, mt) => m.c(warm(c), r, mt), sign: c => m.sign(warm(c)) };
    (w as ModelMats & { warm?: boolean }).warm = true;
    warmCache.set(m, w);
  }
  return w;
}
/** What a business keeps on its flat roofs (set while it's being built). */
let roofKind: RoofKind = "ac";
const ROOF_KIND: Record<string, RoofKind> = { coffee: "pergola", flowers: "garden", bakery: "tank", pizza: "tank", cinema: "ac", hotel: "pergola", mall: "solar", airport: "solar", casino: "ac", spaceport: "solar" };

/** The building kit: simple shapes placed by their bottom center. */
function kit(m0: ModelMats, plainSigns = false) {
  const m = warmMats(m0), low = gfxLow();
  // (A glowing sign is a material of its own, one more draw each: the many lot shops paint
  // theirs plain, so a street of them still merges into a few draws.)
  const signM = (c: string | THREE.Color) => (plainSigns ? m.c(c, 0.45) : m.sign(c));
  const add = (g: G, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const K = {
    box: (g: G, mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) => {
      // (Big blocks are chunky, with chamfered edges that catch a line of light, like a
      // painted wooden model; small pieces and low graphics keep plain boxes.)
      const chunky = !low && w >= 0.9 && h >= 0.9 && d >= 0.9 && mat !== m.win;
      const me = add(g, chunky ? chamferBox(w, h, d, Math.min(0.07, Math.min(w, h, d) * 0.06)) : new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mat, x, y, z, ry);
      me.userData.box = { w, h, d };
      return me;
    },
    cyl: (g: G, mat: THREE.Material, rt: number, rb: number, h: number, x = 0, y = 0, z = 0, seg = 16) => add(g, new THREE.CylinderGeometry(rt, rb, h, lowSeg(seg)).translate(0, h / 2, 0), mat, x, y, z),
    cone: (g: G, mat: THREE.Material, r: number, h: number, x = 0, y = 0, z = 0, seg = 12, ry = 0) => add(g, new THREE.ConeGeometry(r, h, lowSeg(seg)).translate(0, h / 2, 0), mat, x, y, z, ry),
    sph: (g: G, mat: THREE.Material, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => add(g, new THREE.SphereGeometry(r, lowSeg(14), lowSeg(10)).scale(sx, sy, sz), mat, x, y, z),
    dome: (g: G, mat: THREE.Material, r: number, x = 0, y = 0, z = 0, sy = 1) => add(g, new THREE.SphereGeometry(r, lowSeg(20), lowSeg(10), 0, PI * 2, 0, PI / 2).scale(1, sy, 1), mat, x, y, z),
    /** A pitched roof running along x. */
    gable: (g: G, mat: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) => {
      // Tiled courses (light and dark bands baked into the colour), eaves that overhang the
      // walls, and a ridge cap. (Glass roofs and low graphics: a plain prism.)
      if (low || mat === m.win || (mat as THREE.MeshStandardMaterial).roughness < 0.3) {
        const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
        const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(PI / 2);
        return add(g, geo, mat, x, y, z, ry);
      }
      const me = add(g, tiledGable(w - 0.24, d - 0.24, h, 0.14, Math.max(3, Math.round(h / 0.2))), mat, x, y, z, ry);
      const cap = add(g, new THREE.BoxGeometry(w + 0.06, 0.07, 0.12).translate(0, h - 0.04, 0), m.c(TOY.ivory, 0.6), x, y, z, ry);
      cap.castShadow = false;
      return me;
    },
    /** A half-cylinder roof (hangars, sound stages) running along z. */
    arch: (g: G, mat: THREE.Material, r: number, len: number, x = 0, y = 0, z = 0, ry = 0) =>
      // (Corrugated: light and dark ribs baked into its colour, like a real hangar's roof.)
      add(g, toneFaces(new THREE.CylinderGeometry(r, r, len, 16, 1, false, 0, PI).toNonIndexed(), (cx, cy, cz) => (Math.abs(cy) > len / 2 - 0.01 ? 0.95 : Math.floor(((Math.atan2(cx, cz) + PI * 2) % (PI * 2)) / (PI / 16)) % 2 ? 0.86 : 1)).rotateZ(PI / 2).rotateY(PI / 2), mat, x, y, z, ry + PI / 2),
    torus: (g: G, mat: THREE.Material, r: number, tube: number, x = 0, y = 0, z = 0, arc = PI * 2, rx = 0, ry = 0) => {
      const mesh = add(g, new THREE.TorusGeometry(r, tube, 8, 28, arc), mat, x, y, z, ry);
      mesh.rotation.x = rx;
      return mesh;
    },
    /** A block with windows on the front and both sides (floors about 1.1 apart). */
    tower: (g: G, mat: THREE.Material, w: number, h: number, d: number, x = 0, z = 0, y0 = 0, opts: { ground?: boolean; cols?: number; fh?: number } = {}) => {
      K.box(g, mat, w, h, d, x, y0, z).userData.decorated = true;
      const fh = opts.fh ?? 1.1, cols = opts.cols ?? Math.max(1, Math.round(w / 0.75)), sc = Math.max(1, Math.round(d / 0.75));
      // Detail that reads at a glance: a white frame round every window, a thin ledge at each
      // floor and a cornice along the top (all merged into the town's few meshes).
      const frame = m.c("#fbf8ff", 0.6), ledge = m.c("#ffffff", 0.7);
      const isGlass = mat === m.win;
      // (Low graphics: the windows without their frames, two boxes fewer per window.)
      const framed = !isGlass && !gfxLow();
      let floorN = 0;
      for (let y = y0 + (opts.ground === false ? 0.45 : 1.15); y + 0.6 < y0 + h; y += fh) {
        for (let k = 0; k < cols; k++) {
          const wx = x - w / 2 + (k + 0.5) * (w / cols), ww = (w / cols) * 0.55;
          K.box(g, m.win, ww, 0.55, 0.04, wx, y, z + d / 2 + 0.01);
          if (framed) { K.box(g, frame, ww + 0.1, 0.65, 0.025, wx, y - 0.05, z + d / 2 + 0.005); K.box(g, frame, ww + 0.16, 0.05, 0.08, wx, y - 0.06, z + d / 2 + 0.03); }
        }
        for (const sd of [-1, 1]) for (let k = 0; k < sc; k++) {
          const wz = z - d / 2 + (k + 0.5) * (d / sc), wd = (d / sc) * 0.55;
          K.box(g, m.win, 0.04, 0.55, wd, x + sd * (w / 2 + 0.01), y, wz);
          if (framed) K.box(g, frame, 0.025, 0.65, wd + 0.1, x + sd * (w / 2 + 0.005), y - 0.05, wz);
        }
        if (!isGlass && floorN > 0) K.box(g, ledge, w + 0.06, 0.05, d + 0.06, x, y - 0.24, z);
        floorN++;
      }
      if (!isGlass && h > 1.5) {
        // A chunky cornice and a parapet with a coping round the roof.
        K.box(g, ledge, w + 0.16, 0.12, d + 0.16, x, y0 + h - 0.1, z);
        if (!low) for (const [pw, pd, px, pz] of [[w + 0.1, 0.08, 0, d / 2 + 0.01], [w + 0.1, 0.08, 0, -d / 2 - 0.01], [0.08, d, w / 2 + 0.01, 0], [0.08, d, -w / 2 - 0.01, 0]] as const) K.box(g, ledge, pw, 0.14, pd, x + px, y0 + h, z + pz);
      }
      // Rooftop life by the business's character (air-con, a water tower, solar panels, a roof
      // garden or a pergola), at the back of the roof.
      if (!isGlass && !low && w >= 1.8 && d >= 1.8 && h >= 2) {
        const put = (geo: THREE.BufferGeometry, mt: THREE.Material) => { const me = new THREE.Mesh(geo, mt); me.castShadow = true; g.add(me); };
        roofDetail(put, (c, r, mt) => m.c(c, r, mt), roofKind, x, y0 + h, z - d * 0.12, w * 0.9, d * 0.7);
      }
    },
    /** A shop front: big window and a door. */
    front: (g: G, w: number, x = 0, z = 0, y = 0) => {
      // A shop window with a frame, a sill and glazing bars, a panelled door with a frame, a
      // handle and a step, and a kick plate under the window.
      const fr = m.c("#fbf8ff", 0.6), dk = m.c("#3a2f5a"), ww = w * 0.62, wx = x - w * 0.12, dx = x + w * 0.33;
      K.box(g, m.win, ww, 0.95, 0.05, wx, y + 0.2, z);
      K.box(g, fr, ww + 0.1, 0.06, 0.09, wx, y + 1.13, z + 0.01);
      K.box(g, fr, ww + 0.14, 0.07, 0.14, wx, y + 0.15, z + 0.03);
      K.box(g, m.c("#d9d2e6", 0.7), ww, 0.15, 0.06, wx, y, z + 0.005);
      for (let k = 1; k < 3; k++) K.box(g, fr, 0.04, 0.95, 0.07, wx - ww / 2 + (k * ww) / 3, y + 0.2, z + 0.01);
      for (const sx of [-1, 1]) K.box(g, fr, 0.05, 0.98, 0.08, wx + sx * (ww / 2 + 0.02), y + 0.17, z + 0.01);
      K.box(g, fr, 0.52, 1.05, 0.05, dx, y, z - 0.005);
      K.box(g, dk, 0.42, 0.95, 0.06, dx, y, z);
      K.box(g, m.win, 0.26, 0.36, 0.065, dx, y + 0.48, z);
      K.sph(g, m.gold, 0.03, dx + 0.14, y + 0.45, z + 0.05);
      // Two stone steps up to the door, a window box of flowers and a lantern by the door.
      K.box(g, m.c(TOY.stone, 0.8), 0.66, 0.06, 0.3, dx, y, z + 0.13);
      K.box(g, m.c(TOY.sand, 0.8), 0.58, 0.06, 0.18, dx, y + 0.06, z + 0.08);
      if (!low) {
        const put = (geo: THREE.BufferGeometry, mt: THREE.Material) => { g.add(new THREE.Mesh(geo, mt)); };
        flowerBox(put, (c, r, mt) => m.c(c, r, mt), wx, y + 0.18, z + 0.08, Math.min(ww, 1.4), Math.round(wx * 10));
        wallLamp(put, (c, r, mt) => m.c(c, r, mt), m.bulb, dx + 0.36, y + 0.78, z);
      }
    },
    /** A striped awning over a shop front. */
    awning: (g: G, w: number, x: number, y: number, z: number, c1: string | THREE.Color, c2: string | THREE.Color = "#ffffff", depth = 0.7) => {
      const n = Math.max(3, Math.round(w / 0.3)) | 1;
      for (let k = 0; k < n; k++) {
        const b = K.box(g, m.c(k % 2 ? c2 : c1, 0.8), w / n, 0.06, depth, x - w / 2 + (k + 0.5) * (w / n), y, z + depth / 2 - 0.05);
        b.rotation.x = 0.35;
      }
      for (let k = 0; k < n; k++) K.cone(g, m.c(k % 2 ? c2 : c1, 0.8), w / n / 2, 0.16, x - w / 2 + (k + 0.5) * (w / n), y - 0.36, z + depth * 0.95, 3, PI);
    },
    umbrella: (g: G, x: number, z: number, c: string | THREE.Color, h = 1.25, r = 0.6) => {
      K.cyl(g, m.c("#e6e1f2"), 0.025, 0.025, h, x, 0, z, 6);
      for (let k = 0; k < 8; k++) {
        const seg = add(g, new THREE.ConeGeometry(r, r * 0.45, 8, 1, true, (k / 8) * PI * 2, PI / 4).translate(0, r * 0.22, 0), m.c(k % 2 ? "#ffffff" : c, 0.8), x, h - 0.05, z);
        (seg.material as THREE.Material).side = THREE.DoubleSide;
      }
    },
    table: (g: G, x: number, z: number, c: string | THREE.Color = "#ffffff") => {
      K.cyl(g, m.c(c), 0.28, 0.28, 0.05, x, 0.42, z, 12);
      K.cyl(g, m.c("#4a4f7a"), 0.03, 0.05, 0.42, x, 0, z, 6);
      for (const s of [-1, 1]) K.box(g, m.c(c), 0.18, 0.28, 0.18, x + s * 0.42, 0, z);
    },
    tree: (g: G, x: number, z: number, s = 1) => {
      K.cyl(g, m.trunk, 0.06 * s, 0.09 * s, 0.6 * s, x, 0, z, 6);
      add(g, new THREE.IcosahedronGeometry(0.45 * s, 0), m.leaf, x, 0.85 * s, z);
    },
    palm: (g: G, x: number, z: number, s = 1) => {
      K.cyl(g, m.trunk, 0.05 * s, 0.09 * s, 1.5 * s, x, 0, z, 6);
      for (let k = 0; k < 5; k++) { const l = K.box(g, m.leaf, 0.9 * s, 0.05, 0.22 * s, x, 1.5 * s, z, (k / 5) * PI * 2); l.geometry.translate(0.4 * s, 0, 0); l.rotation.z = -0.35; }
    },
    bush: (g: G, x: number, z: number, s = 1, c?: string) => add(g, new THREE.IcosahedronGeometry(0.28 * s, 0), c ? m.c(c, 0.9) : m.leaf, x, 0.2 * s, z),
    flowers: (g: G, x: number, z: number, w: number, colors = ["#ff6fa0", "#ffe27a", "#b48cff", "#ff8a5c"], y = 0) => {
      K.box(g, m.c("#8a5a3a"), w, 0.22, 0.32, x, y, z);
      const n = Math.max(2, Math.round(w / 0.22));
      for (let k = 0; k < n; k++) K.sph(g, m.c(colors[k % colors.length], 0.8), 0.1, x - w / 2 + (k + 0.5) * (w / n), y + 0.28, z);
    },
    /** A glowing sign board. */
    board: (g: G, c: string | THREE.Color, w: number, h: number, x: number, y: number, z: number) => K.box(g, signM(c), w, h, 0.08, x, y, z),
    /** A blade sign: a tall board standing out from the wall (facing the street sideways,
     *  so it reads from down the street), with a row of bulbs and a finial on top. */
    blade: (g: G, c: string | THREE.Color, h: number, x: number, y: number, z: number) => {
      K.box(g, m.c(TOY.ink, 0.5), 0.05, 0.05, 0.36, x, y + h * 0.85, z + 0.18);
      K.box(g, signM(c), 0.08, h, 0.42, x, y, z + 0.3);
      K.box(g, m.c(TOY.trim, 0.6), 0.1, 0.06, 0.46, x, y + h, z + 0.3);
      K.box(g, m.c(TOY.trim, 0.6), 0.1, 0.06, 0.46, x, y - 0.06, z + 0.3);
      if (!low) for (let k = 0; k < Math.round(h / 0.2); k++) K.sph(g, m.bulb, 0.035, x, y + 0.1 + k * 0.2, z + 0.53);
      K.sph(g, m.gold, 0.07, x, y + h + 0.12, z + 0.3);
    },
    /** A row of little bulbs (marquees). */
    bulbs: (g: G, w: number, x: number, y: number, z: number) => { const n = Math.round(w / 0.22); for (let k = 0; k < n; k++) K.sph(g, m.bulb, 0.055, x - w / 2 + (k + 0.5) * (w / n), y, z); },
    flag: (g: G, x: number, y: number, z: number, c: string | THREE.Color) => { K.cyl(g, m.c("#e6e1f2"), 0.025, 0.025, 1.0, x, y, z, 6); K.box(g, m.c(c, 0.8), 0.5, 0.3, 0.03, x + 0.27, y + 0.65, z); },
    rocket: (g: G, x: number, z: number, h: number, c: string | THREE.Color, y = 0) => {
      const r = h * 0.11;
      K.cyl(g, m.c("#ffffff", 0.4), r, r, h * 0.7, x, y + h * 0.08, z);
      K.cone(g, m.c(c, 0.4), r, h * 0.22, x, y + h * 0.78, z, 16);
      K.cyl(g, m.c(c, 0.4), r * 1.02, r * 1.02, h * 0.08, x, y + h * 0.45, z);
      for (let k = 0; k < 4; k++) { const f = K.box(g, m.c(c, 0.4), 0.04, h * 0.2, r * 1.4, x, y, z); f.geometry.translate(0, 0, r * 1.1); f.rotation.y = (k / 4) * PI * 2 + PI / 4; }
      K.cone(g, m.c("#3a3f6a"), r * 0.8, h * 0.08, x, y, z, 12);
    },
    blimp: (g: G, x: number, y: number, z: number, len: number, c: string | THREE.Color) => {
      K.sph(g, m.c(c, 0.5), len / 2, x, y, z, 1, 0.38, 0.38);
      K.box(g, m.c("#4a4f7a"), len * 0.25, len * 0.1, len * 0.12, x, y - len * 0.25, z);
      for (const s of [-1, 1]) K.box(g, m.c(c, 0.5), len * 0.14, len * 0.22, 0.04, x - len * 0.44, y - len * 0.05 + s * 0.02, z, s > 0 ? 0 : PI / 2);
    },
    /** A podium the bigger buildings stand on. */
    podium: (g: G, w: number, d: number, h = 0.25) => K.box(g, m.c("#e9e4f5", 0.6), w, h, d),
  };
  return K;
}

/** Builds business `id` at stage `s` (0-4) into `g`. Returns parts that spin (giant props). */
export function buildModel(g: G, id: string, s: number, c1: string, c2: string, m: ModelMats, prop: () => THREE.Group): void {
  m = warmMats(m);
  roofKind = ROOF_KIND[id] ?? "ac";
  const K = kit(m);
  // (Its colours lean a little toward the palette's cream, lighter toward cream and darker
  // toward warm cocoa, never toward white or navy.)
  c1 = soften(c1, 0.12); c2 = soften(c2, 0.12);
  const light = (c: string, k: number) => new THREE.Color(c).lerp(new THREE.Color(TOY.cream), k);
  const dark = (c: string, k: number) => new THREE.Color(c).lerp(new THREE.Color(TOY.ink), k);
  const wall = m.c(light(c1, 0.55)), wall2 = m.c(light(c1, 0.25)), trim = m.c(c2, 0.5), cream = m.c("#fff6e8");
  const crown = (y: number, scale: number, x = 0, z = 0) => { const p = prop(); p.position.set(x, y, z); p.scale.setScalar(scale); p.userData.dynamic = true; p.userData.spin = true; g.add(p); };
  const cart = (z = 0.3) => {
    K.box(g, wall, 1.3, 0.65, 0.75, 0, 0.22, z);
    K.box(g, trim, 1.36, 0.08, 0.8, 0, 0.87, z);
    for (const x of [-0.45, 0.45]) { const w = K.cyl(g, m.c("#3a2f5a"), 0.2, 0.2, 0.08, x, 0.2, z + 0.4, 12); w.rotation.x = PI / 2; }
  };
  switch (id) {
    case "coffee":
      // (No stools in front: customers queue there, and two folded chairs lean on the cart.)
      if (s === 0) { cart(); K.umbrella(g, 0, 0.3, c2, 1.9, 0.9); crown(0.95, 0.6, -0.3, 0.3); }
      else if (s === 1) {
        K.box(g, cream, 3, 2.2, 2.4, 0, 0, -0.5); K.box(g, trim, 3.1, 0.2, 2.5, 0, 2.2, -0.5);
        K.front(g, 3, 0, 0.71); K.awning(g, 3, 0, 1.45, 0.72, c2);
        K.table(g, -0.9, 1.6); K.table(g, 0.9, 1.6); crown(2.4, 1.1, 0.6, -0.5); K.board(g, c2, 1.4, 0.35, -0.4, 1.7, 0.72);
      } else if (s === 2) {
        K.tower(g, wall2, 3.4, 3.4, 2.6, -0.2, -0.6, 0); K.cyl(g, wall2, 0.9, 0.9, 3.4, 1.4, 0, 0.5, 16); K.dome(g, trim, 0.95, 1.4, 3.4, 0.5, 0.6);
        K.front(g, 2.4, -0.6, 0.71); K.awning(g, 2.4, -0.6, 1.45, 0.72, c2);
        K.box(g, m.c("#ffffff"), 3.0, 0.08, 0.5, -0.4, 2.1, 0.9); for (let k = 0; k < 7; k++) K.box(g, m.c("#ffffff"), 0.04, 0.35, 0.04, -1.8 + k * 0.45, 2.15, 1.12);
        K.umbrella(g, -1.2, 1.7, c2); K.umbrella(g, 0.6, 1.8, c2); crown(4.1, 1.3, 1.4, 0.5);
      } else if (s === 3) {
        K.tower(g, m.c(dark(c2, 0.35)), 4, 4.4, 2.8, 0, -0.5, 0); K.gable(g, m.c("#4a3a5a"), 4.1, 1.1, 2.9, 0, 4.4, -0.5);
        K.box(g, m.c("#8a4a3a"), 0.5, 1.6, 0.5, -1.3, 4.4, -1.0);
        for (const [y, sc] of [[6.2, 0.35], [6.6, 0.45], [7.1, 0.3]] as const) K.sph(g, m.c("#ffffff", 1), sc, -1.3 + (y - 6) * 0.3, y, -1.0);
        K.front(g, 3.2, 0, 0.91); K.awning(g, 3.6, 0, 1.45, 0.92, c2, "#fff6e8");
        K.table(g, -1.3, 1.8); K.table(g, 0, 1.9); K.table(g, 1.3, 1.8); crown(5.6, 1.7, 0.9, -0.5); K.board(g, c2, 2.2, 0.5, 0, 2.3, 0.92);
      } else {
        K.podium(g, 4.4, 4.2); K.tower(g, m.win, 4.0, 1.8, 3.4, 0, 0, 0.25, { ground: false });
        K.tower(g, wall2, 2.6, 7.2, 2.6, 0, -0.3, 2.05); for (const y of [2.05, 5.6, 9.2]) K.box(g, m.gold, 2.72, 0.14, 2.72, 0, y, -0.3);
        K.cyl(g, m.gold, 1.1, 1.3, 0.35, 0, 9.25, -0.3, 16); crown(9.6, 2.6, 0, -0.3); K.awning(g, 4, 0, 1.6, 1.45, c2);
        K.umbrella(g, -1.5, 1.9, c2, 1.1, 0.5); K.umbrella(g, 1.5, 1.9, c2, 1.1, 0.5);
      }
      break;
    case "flowers":
      if (s === 0) {
        K.box(g, wall, 1.2, 1.3, 1, 0, 0, -0.2); K.cone(g, m.c("#3fbf6a"), 1.0, 0.7, 0, 1.3, -0.2, 4, PI / 4);
        for (let k = 0; k < 4; k++) { K.cyl(g, m.c("#c0c4dd"), 0.16, 0.13, 0.3, -0.75 + k * 0.5, 0, 0.75); K.sph(g, m.c(["#ff6fa0", "#ffe27a", "#b48cff", "#ff8a5c"][k]), 0.2, -0.75 + k * 0.5, 0.45, 0.75); }
      } else if (s === 1) {
        K.box(g, m.c("#ffffff"), 3, 2.3, 2.4, 0, 0, -0.5); K.box(g, trim, 3.1, 0.2, 2.5, 0, 2.3, -0.5);
        K.front(g, 3, 0, 0.71); K.awning(g, 3, 0, 1.45, 0.72, c2, "#ffffff"); K.flowers(g, 0, 1.0, 2.6);
        for (const x of [-1.2, 1.2]) { K.cyl(g, m.c("#c0c4dd"), 0.22, 0.17, 0.35, x, 0, 1.6); K.bush(g, x, 1.6, 1.1, "#ff6fa0"); }
        crown(2.5, 1.0, 0, -0.6);
      } else if (s === 2) {
        const glass = m.c("#d9f4ff", 0.1, 0.2);
        K.box(g, glass, 3.6, 1.7, 2.6, 0, 0, -0.5); K.gable(g, glass, 3.6, 1.1, 2.6, 0, 1.7, -0.5);
        for (let k = -2; k <= 2; k++) K.box(g, m.c("#ffffff"), 0.06, 1.7, 2.62, k * 0.88, 0, -0.5);
        for (let k = -1; k <= 1; k++) K.bush(g, k * 1.0, -0.5, 1.4);
        K.flowers(g, -1, 1.3, 1.6); K.flowers(g, 1.1, 1.3, 1.4, ["#ffffff", "#ff6fa0"]); K.tree(g, 1.7, 1.8, 0.8); crown(3.0, 1.0, 0, -0.5);
      } else if (s === 3) {
        K.cyl(g, m.c("#efe7d8"), 2.0, 2.1, 1.0, 0, 0, -0.3, 24); K.dome(g, m.c("#cfeeff", 0.08, 0.3), 1.95, 0, 1.0, -0.3, 1.1);
        for (let k = 0; k < 6; k++) { const r = K.torus(g, m.c("#ffffff"), 1.97, 0.04, 0, 1.0, -0.3, PI, 0, (k / 6) * PI); r.rotation.order = "YXZ"; }
        K.tree(g, -0.6, -0.5, 1.4); K.palm(g, 0.6, -0.1, 1.2);
        K.box(g, m.c("#ffffff"), 1.2, 1.4, 0.4, 0, 0, 1.75); K.box(g, m.win, 0.6, 1.0, 0.05, 0, 0, 1.96);
        K.flowers(g, -1.5, 1.9, 1.0); K.flowers(g, 1.5, 1.9, 1.0); crown(3.3, 1.4, 0, -0.3);
      } else {
        const tiers = [[4.2, 1.6], [3.4, 1.8], [2.6, 1.8], [1.8, 1.6]];
        let y = 0;
        tiers.forEach(([w, h], k) => {
          K.tower(g, k % 2 ? wall2 : m.c("#ffffff"), w, h, w, 0, -0.2, y, { ground: k > 0 });
          K.box(g, m.leaf, w + 0.2, 0.3, w + 0.2, 0, y + h, -0.2);
          for (let j = 0; j < 4; j++) K.bush(g, -w / 2 + 0.3 + j * (w - 0.6) / 3, w / 2 - 0.1, 0.8, ["#ff6fa0", "#ffe27a", "#b48cff", "#ffffff"][(j + k) % 4]);
          y += h + 0.3;
        });
        crown(y + 0.1, 2.4, 0, -0.2);
      }
      break;
    case "bakery":
      if (s === 0) { cart(); K.awning(g, 1.5, 0, 1.6, -0.1, c2, "#ffffff", 0.9); K.cyl(g, m.c("#e6e1f2"), 0.03, 0.03, 1.5, -0.7, 0, 0.6, 6); K.cyl(g, m.c("#e6e1f2"), 0.03, 0.03, 1.5, 0.7, 0, 0.6, 6); crown(0.95, 0.7); }
      else if (s === 1) {
        K.box(g, cream, 2.8, 1.8, 2.2, 0, 0, -0.5); K.gable(g, m.c(dark(c2, 0.15)), 3.0, 1.1, 2.5, 0, 1.8, -0.5);
        K.box(g, m.c("#a86a4a"), 0.4, 1.2, 0.4, 0.9, 2.1, -0.9); K.front(g, 2.8, 0, 0.61); K.flowers(g, -0.4, 0.85, 1.5);
        K.cyl(g, m.sign(c2), 0.4, 0.4, 0.08, 0, 1.6, 0.68).rotation.x = PI / 2; crown(1.4, 0.6, 0, 1.0);
      } else if (s === 2) {
        K.tower(g, m.c(light("#ff9ac8", 0.5)), 3.2, 2.8, 2.6, 0, -0.5, 0); K.cone(g, m.c("#4a3a6a"), 2.3, 1.1, 0, 2.8, -0.5, 4, PI / 4);
        K.front(g, 3.0, 0, 0.81); K.awning(g, 3.2, 0, 1.45, 0.82, "#ff9ac8", "#ffffff");
        for (let k = 0; k < 3; k++) { K.cyl(g, m.c("#ffffff"), 0.15, 0.15, 0.2, -0.9 + k * 0.4, 0.5, 0.6); K.cyl(g, m.c(["#ff9ac8", "#ffe27a", "#b48cff"][k]), 0.13, 0.13, 0.12, -0.9 + k * 0.4, 0.7, 0.6); }
        K.table(g, 1.0, 1.7, "#ff9ac8"); crown(4.0, 1.1, 0, -0.5);
      } else if (s === 3) {
        K.tower(g, m.c("#c86a4a"), 3.2, 3.0, 2.8, -0.5, -0.4, 0);
        for (let k = 0; k < 3; k++) K.gable(g, m.c("#e6e1f2"), 0.9, 0.6, 2.8, -1.6 + k * 1.05, 3.0, -0.4, PI / 2);
        for (const x of [1.4, 2.0]) { K.cyl(g, m.c("#e6e1f2", 0.4, 0.4), 0.32, 0.32, 3.6, x, 0, -0.9); K.cone(g, m.c(c2), 0.36, 0.5, x, 3.6, -0.9); }
        K.cyl(g, m.c("#8a4a3a"), 0.22, 0.3, 2.2, -1.7, 3.0, -1.3); K.sph(g, m.c("#e6e1f2", 1), 0.35, -1.6, 5.5, -1.3); K.sph(g, m.c("#e6e1f2", 1), 0.45, -1.3, 6.0, -1.3);
        K.front(g, 2.6, -0.5, 1.01); K.awning(g, 2.6, -0.5, 1.45, 1.02, c2);
        K.box(g, m.c("#ffffff"), 0.6, 0.6, 1.1, 1.6, 0, 1.4); K.box(g, m.c(c2), 0.6, 0.45, 0.4, 1.6, 0, 2.0); crown(3.7, 1.3, -0.4, -0.4);
      } else {
        K.podium(g, 4.4, 4.2); K.tower(g, cream, 3.0, 6.0, 3.0, 0, -0.2, 0.25); K.awning(g, 3.0, 0, 1.6, 1.32, c2);
        const layers: [number, number, string][] = [[1.7, 0.9, "#ff9ac8"], [1.3, 0.8, "#ffffff"], [0.9, 0.7, "#ffe27a"]];
        let y = 6.25;
        for (const [r, h, c] of layers) { K.cyl(g, m.c(c, 0.6), r, r, h, 0, y, -0.2, 24); K.torus(g, m.c("#ffffff"), r, 0.08, 0, y + h, -0.2, PI * 2, PI / 2); y += h; }
        K.sph(g, m.c("#e8334f", 0.3), 0.3, 0, y + 0.25, -0.2); K.cyl(g, m.gold, 0.05, 0.05, 0.6, 0.6, y, -0.2, 6);
      }
      break;
    case "pizza":
      if (s === 0) { cart(); K.dome(g, m.c("#c8603a"), 0.45, 0.2, 0.87, 0.3); K.cyl(g, m.c("#4a4f7a"), 0.08, 0.08, 0.8, 0.5, 1.1, 0.2, 8); K.umbrella(g, -0.9, 0.9, c2, 1.5, 0.6); crown(1.05, 0.5, -0.45, 0.3); }
      else if (s === 1) {
        K.box(g, m.c("#fff6e8"), 3, 2.2, 2.4, 0, 0, -0.5); K.box(g, m.c("#3fbf6a", 0.6), 3.1, 0.2, 2.5, 0, 2.2, -0.5);
        K.front(g, 3, 0, 0.71); K.awning(g, 3, 0, 1.45, 0.72, c2, "#ffffff");
        K.box(g, m.c("#b8583a"), 0.6, 1.4, 0.6, -1.0, 2.2, -1.1); K.table(g, 0.8, 1.6, "#e8334f"); crown(2.5, 1.0, 0.5, -0.5);
      } else if (s === 2) {
        K.tower(g, m.c("#f2b38a"), 3.4, 2.8, 2.6, 0, -0.6, 0); K.gable(g, m.c("#c8503a"), 3.6, 1.0, 2.9, 0, 2.8, -0.6);
        K.front(g, 3.0, 0, 0.71);
        for (const x of [-1.5, 0, 1.5]) K.box(g, m.c("#8a5a3a"), 0.1, 1.5, 0.1, x, 0, 2.0);
        K.box(g, m.c("#8a5a3a"), 3.2, 0.08, 1.4, 0, 1.5, 1.35); for (let k = 0; k < 5; k++) K.bush(g, -1.4 + k * 0.7, 1.35, 0.8).position.y = 1.62;
        K.table(g, -0.8, 1.4, "#e8334f"); K.table(g, 0.8, 1.4, "#e8334f"); crown(4.0, 1.1, 0, -0.6);
      } else if (s === 3) {
        K.tower(g, m.c("#fff1e0"), 4.2, 2.8, 2.6, 0, -0.6, 0); K.box(g, trim, 4.3, 0.25, 2.7, 0, 2.8, -0.6);
        for (let k = 0; k < 6; k++) K.cyl(g, m.c("#ffffff"), 0.13, 0.15, 2.8, -1.8 + k * 0.72, 0, 0.9, 10);
        K.box(g, m.c("#ffffff"), 4.3, 0.25, 0.5, 0, 2.8, 0.85); K.cyl(g, wall2, 1.1, 1.1, 0.6, 0, 3.05, -0.6, 20); K.dome(g, trim, 1.15, 0, 3.65, -0.6);
        K.flag(g, -1.8, 3.05, -1.5, "#3fbf6a"); K.flag(g, 1.8, 3.05, -1.5, "#e8334f"); crown(4.95, 1.4, 0, -0.6);
      } else {
        K.podium(g, 4.4, 4.2); K.box(g, m.c("#fff1e0"), 4.0, 1.6, 3.2, 0, 0.25, -0.2); K.awning(g, 4.0, 0, 1.6, 1.42, c2, "#3fbf6a");
        K.cyl(g, wall2, 1.5, 1.5, 7.0, 0, 1.85, -0.3, 20);
        for (let y = 2.5; y < 8.6; y += 1.0) K.cyl(g, m.win, 1.53, 1.53, 0.45, 0, y, -0.3, 20);
        K.cyl(g, m.gold, 1.6, 1.6, 0.2, 0, 8.85, -0.3, 20); crown(9.2, 2.6, 0, -0.3);
      }
      break;
    case "cinema":
      if (s === 0) {
        // A drive-in: a big glowing screen on a frame, rows of red seats, a projector booth and a popcorn stand.
        K.box(g, m.c("#3a2f5a"), 3.2, 0.25, 0.25, 0, 2.55, -1.55);
        for (const x of [-1.5, 1.5]) K.box(g, m.c("#3a2f5a"), 0.18, 2.8, 0.18, x, 0, -1.55);
        K.box(g, m.sign("#cfe6ff"), 2.8, 1.6, 0.06, 0, 0.9, -1.5);
        K.box(g, m.c("#3a2f5a"), 2.9, 0.1, 0.08, 0, 0.85, -1.5);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) {
          const x = -1.1 + k * 0.55, z = -0.2 + r * 0.7;
          K.box(g, m.c("#e8334f", 0.6), 0.38, 0.2, 0.34, x, 0.1, z);
          K.box(g, m.c("#e8334f", 0.6), 0.38, 0.35, 0.08, x, 0.25, z + 0.15);
        }
        K.box(g, m.c("#ffffff"), 0.7, 0.8, 0.6, 1.4, 0, 1.4); K.box(g, m.c(c2), 0.75, 0.12, 0.65, 1.4, 0.8, 1.4);
        K.cyl(g, m.c("#4a4f7a"), 0.12, 0.12, 0.25, 1.4, 0.92, 1.25, 10).rotation.x = Math.PI / 2;
        K.box(g, m.c("#ffffff"), 0.6, 0.6, 0.4, -1.3, 0, 1.5); K.awning(g, 0.7, -1.3, 0.85, 1.55, "#e8334f", "#ffffff", 0.35);
        K.cyl(g, m.c("#ffe27a"), 0.18, 0.14, 0.3, -1.3, 0.6, 1.5, 10);
      } else if (s === 1) {
        // A picture house: red walls, an art-deco stepped front over the marquee, a blade sign.
        K.box(g, m.c("#c0584a"), 3.2, 2.8, 2.6, 0, 0, -0.5); K.box(g, m.c("#ffffff"), 3.0, 0.5, 0.6, 0, 1.6, 1.0); K.bulbs(g, 3.0, 0, 2.15, 1.31);
        for (const [w, h] of [[2.0, 0.35], [1.3, 0.7], [0.6, 1.05]] as const) K.box(g, m.c(TOY.cream), w, h, 0.3, 0, 2.8, 0.65);
        K.blade(g, c1, 1.3, 1.62, 1.6, 0.6); for (const x of [-1.25, 1.25]) K.board(g, x < 0 ? c1 : TOY.teal, 0.36, 0.5, x, 0.35, 0.82);
        K.board(g, "#ffe27a", 2.6, 0.32, 0, 1.68, 1.31); K.board(g, c1, 0.4, 1.6, 1.2, 2.2, 0.85); K.front(g, 2.6, 0, 0.81); crown(3.0, 1.0, -0.6, -0.5);
      } else if (s === 2) {
        K.tower(g, m.c("#b04e48"), 4.2, 3.4, 3.0, 0, -0.5, 0, { ground: false, cols: 3 }); K.blade(g, c1, 1.6, 2.15, 1.7, 1.0);
        for (let k = 0; k < 3; k++) K.board(g, ["#ff4f8b", "#4f8bff", "#ffc93c"][k], 1.0, 1.4, -1.3 + k * 1.3, 1.6, 1.02);
        K.box(g, m.c("#ffffff"), 4.0, 0.4, 0.6, 0, 1.0, 1.3); K.bulbs(g, 4.0, 0, 1.42, 1.61); K.front(g, 3.2, 0, 1.01); crown(3.6, 1.2, 0, -0.5);
      } else if (s === 3) {
        K.box(g, m.c("#8a5a74"), 4.2, 3.6, 2.2, 0, 0, -1.0); K.cyl(g, m.c(c1), 2.0, 2.0, 3.6, 0, 0, 0.0, 24); for (const y of [0.9, 3.0]) K.cyl(g, m.c(TOY.cream), 2.04, 2.04, 0.14, 0, y, 0.0, 24); K.cyl(g, m.win, 2.03, 2.03, 0.5, 0, 2.2, 0.0, 24);
        K.bulbs(g, 3.6, 0, 3.5, 2.0); K.box(g, m.c("#e8334f"), 0.9, 0.02, 1.3, 0, 0, 1.5);
        K.board(g, "#ffe27a", 0.5, 2.6, 0, 3.6, 0.8); K.cyl(g, m.gold, 0.3, 0.3, 0.1, 0, 6.3, 0.8);
        for (const x of [-0.75, 0.75]) { K.cyl(g, m.c("#4a4f7a"), 0.12, 0.15, 0.4, x, 0, 2.15); }
        crown(3.8, 1.3, 0, -1.0);
      } else {
        for (const [x, z, l] of [[-1.2, -0.6, 2.8], [1.2, -0.2, 2.2]] as const) { K.box(g, m.c("#efe7d8"), 1.9, 1.6, l, x, 0, z); K.arch(g, m.c("#efe7d8"), 0.95, l, x, 1.6, z); }
        K.cyl(g, m.c("#c8a070"), 0.5, 0.5, 0.9, 1.4, 3.0, -1.5); for (const dx of [-0.35, 0.35]) K.box(g, m.c("#4a4f7a"), 0.06, 3.0, 0.06, 1.4 + dx, 0, -1.5);
        K.tower(g, m.c("#8a5a74"), 1.6, 7.0, 1.6, -1.4, 1.4, 0); crown(7.4, 1.6, -1.4, 1.4); K.board(g, c1, 1.4, 0.4, 1.2, 1.0, 0.92);
      }
      break;
    case "hotel":
      if (s === 0) { K.tower(g, cream, 2.6, 2.2, 2.0, 0, -0.5, 0, { cols: 3 }); K.gable(g, trim, 2.8, 1.0, 2.3, 0, 2.2, -0.5); K.front(g, 2.2, 0, 0.51); K.board(g, c2, 1.2, 0.3, 0, 1.3, 0.52); K.tree(g, 1.6, 1.2, 0.8); }
      else if (s === 1) {
        K.tower(g, cream, 3.0, 3.6, 2.4, 0, -0.5, 0, { cols: 3 });
        for (const y of [1.25, 2.35]) { K.box(g, m.c("#ffffff"), 3.0, 0.08, 0.5, 0, y, 0.95); K.flowers(g, 0, 0.98, 2.6, undefined, y + 0.08); }
        K.box(g, trim, 3.1, 0.2, 2.5, 0, 3.6, -0.5); K.front(g, 2.6, 0, 0.71); K.board(g, c2, 1.6, 0.3, 0, 1.0, 0.73); K.flag(g, 1.2, 3.8, -0.5, c2);
      } else if (s === 2) {
        K.tower(g, wall, 3.6, 6.0, 2.8, 0, -0.5, 0, { cols: 4 }); K.box(g, trim, 3.7, 0.3, 2.9, 0, 6.0, -0.5);
        K.box(g, m.c(c2), 1.6, 0.12, 1.2, 0, 1.25, 1.4); for (const x of [-0.7, 0.7]) K.cyl(g, m.gold, 0.04, 0.04, 1.25, x, 0, 1.9, 6);
        K.front(g, 2.8, 0, 0.91); K.board(g, "#ffe27a", 2.0, 0.4, 0, 5.5, 0.92); for (const x of [-1.3, 0, 1.3]) K.flag(g, x, 6.3, -0.5, c2);
      } else if (s === 3) {
        K.tower(g, wall, 2.4, 6.6, 2.4, -0.9, -0.8, 0, { cols: 3 }); K.tower(g, cream, 3.6, 2.4, 1.6, 0.2, -1.2, 0);
        K.box(g, m.c("#cfe9ff"), 2.2, 0.15, 1.3, 0.9, 0, 1.2); K.box(g, m.c("#4fc3ff", 0.1, 0.2), 2.0, 0.17, 1.1, 0.9, 0, 1.2);
        K.umbrella(g, -0.9, 1.6, c2, 1.1, 0.5); K.palm(g, 2.0, 0.4, 0.9); K.palm(g, -1.9, 1.8, 0.8); K.board(g, c2, 1.6, 0.4, -0.9, 6.0, 0.42);
      } else {
        K.podium(g, 4.4, 4.2); K.box(g, m.c("#4fc3ff", 0.1, 0.2), 1.6, 0.3, 1.6, 1.3, 0.25, 1.3);
        K.tower(g, wall, 2.6, 9.6, 2.6, -0.4, -0.4, 0.25, { cols: 3 }); K.dome(g, m.win, 1.3, -0.4, 9.85, -0.4, 0.6);
        K.cyl(g, m.c("#4a4f7a"), 1.1, 1.1, 0.1, -0.4, 10.6, -0.4, 20); K.box(g, m.c("#ffffff"), 0.5, 0.02, 0.12, -0.4, 10.71, -0.4);
        K.board(g, "#ffe27a", 1.8, 0.4, -0.4, 8.9, 0.92); crown(1.3, 0.8, 1.3, 1.3);
      }
      break;
    case "mall":
      if (s === 0) { for (const [x, c] of [[-1.1, "#ff6fa0"], [0, "#ffe27a"], [1.1, "#4f8bff"]] as const) { K.box(g, m.c("#ffffff"), 0.9, 0.7, 0.6, x, 0, 0); K.awning(g, 1.0, x, 1.25, -0.2, c, "#ffffff", 0.8); for (const dx of [-0.42, 0.42]) K.box(g, m.c("#e6e1f2"), 0.05, 1.3, 0.05, x + dx, 0, 0.5); } }
      else if (s === 1) {
        K.box(g, m.c("#ffffff"), 4.2, 2.0, 2.4, 0, 0, -0.8); K.box(g, m.win, 4.0, 0.9, 0.05, 0, 0.3, 0.41); K.box(g, trim, 4.3, 0.4, 2.5, 0, 2.0, -0.8);
        K.board(g, c2, 2.0, 0.5, 0, 1.4, 0.43);
        // Market stalls out front, each under its own striped awning, with crates of goods.
        for (const [x, c] of [[-1.3, "#ef6f8a"], [0, "#6a9ad8"], [1.3, TOY.butter]] as const) {
          K.box(g, m.c(TOY.wood, 0.8), 0.9, 0.42, 0.5, x, 0, 1.55);
          for (const dx of [-0.42, 0.42]) K.box(g, m.c(TOY.woodDk, 0.8), 0.05, 1.0, 0.05, x + dx, 0, 1.75);
          K.awning(g, 1.0, x, 1.05, 1.32, c, TOY.ivory, 0.6);
          if (!gfxLow()) for (let i = 0; i < 3; i++) K.sph(g, m.c([TOY.rose, TOY.butter, TOY.leaf][i], 0.7), 0.08, x - 0.25 + i * 0.25, 0.5, 1.55);
        }
      } else if (s === 2) {
        K.tower(g, wall, 4.4, 3.0, 3.0, 0, -0.5, 0, { cols: 4 }); K.box(g, m.win, 1.6, 4.2, 1.6, 0, 0, 0.3); K.cone(g, m.win, 1.15, 0.9, 0, 4.2, 0.3, 4, PI / 4);
        K.board(g, c2, 1.4, 0.4, -1.4, 2.4, 1.02); crown(3.1, 1.2, 1.4, -0.6);
      } else if (s === 3) {
        K.tower(g, wall, 1.8, 4.5, 3.4, -1.3, -0.4, 0, { cols: 2 }); K.tower(g, wall2, 1.8, 3.6, 3.4, 1.3, -0.4, 0, { cols: 2 });
        K.box(g, m.win, 1.0, 0.7, 0.9, 0, 2.6, 0.4); K.box(g, m.c("#ffffff"), 1.0, 0.1, 0.9, 0, 2.5, 0.4);
        K.cyl(g, m.c("#e6e1f2"), 0.7, 0.75, 0.3, 0, 0, 1.6, 20); K.cyl(g, m.c("#6fc6ff", 0.1, 0.2), 0.6, 0.6, 0.32, 0, 0, 1.6, 20);
        K.board(g, c2, 1.4, 0.4, -1.3, 3.8, 1.32); crown(3.7, 1.0, 1.3, -0.4);
      } else {
        const blocks: [number, number, number, number, number, string][] = [[4.0, 2.0, 3.2, 0, 0, "#ffffff"], [3.0, 2.2, 2.6, 0.4, -0.4, c1], [3.2, 2.0, 2.4, -0.3, -0.2, "#ffffff"], [2.4, 2.2, 2.2, 0.3, -0.5, c1]];
        let y = 0;
        for (const [w, h, d, x, z, c] of blocks) { K.tower(g, m.c(light(c, 0.3)), w, h, d, x, z, y, { ground: y === 0 }); y += h; }
        K.cyl(g, m.gold, 0.6, 0.6, 0.2, 0.3, y, -0.5); crown(y + 0.25, 1.8, 0.3, -0.5);
      }
      break;
    case "airport":
      if (s === 0) { K.cyl(g, m.c("#c0c4dd", 0.4, 0.5), 0.08, 0.12, 2.6, -0.8, 0, -0.5, 8); K.torus(g, m.c(c2), 0.25, 0.05, -0.8, 2.6, -0.5, PI * 2, PI / 2); K.blimp(g, 0.4, 2.4, -0.5, 1.8, c1); K.box(g, m.c("#e6e1f2"), 1.2, 0.5, 0.8, 0.8, 0, 1.0); }
      else if (s === 1) {
        K.box(g, m.c("#e6e1f2"), 2.6, 0.9, 3.0, -0.6, 0, -0.5); K.arch(g, m.c("#c0c4dd", 0.4, 0.4), 1.3, 3.0, -0.6, 0.9, -0.5);
        K.box(g, m.c("#3a3f6a"), 1.6, 1.5, 0.04, -0.6, 0, 1.01); K.cyl(g, m.c("#c0c4dd"), 0.05, 0.05, 1.8, 1.6, 0, 1.4, 6); K.cone(g, m.c("#ff8a3b"), 0.18, 0.6, 1.85, 1.6, 1.4, 8).rotation.z = PI / 2;
        K.blimp(g, 1.3, 3.0, -0.8, 1.6, c1);
      } else if (s === 2) {
        K.box(g, m.win, 4.0, 1.4, 2.0, 0, 0, -0.2); K.box(g, m.c("#ffffff"), 4.2, 0.2, 2.4, 0, 1.4, -0.2);
        K.cyl(g, m.c("#ffffff"), 0.35, 0.45, 3.6, 1.5, 0, -1.4, 12); K.cyl(g, m.win, 0.75, 0.6, 0.6, 1.5, 3.6, -1.4, 12); K.cyl(g, m.c(c2), 0.8, 0.8, 0.12, 1.5, 4.2, -1.4, 12);
        K.board(g, c2, 1.6, 0.35, -0.8, 1.0, 0.82); crown(1.6, 0.9, -1.2, -0.6);
      } else if (s === 3) {
        K.box(g, m.win, 4.2, 1.6, 1.8, 0, 0, 0.2); K.arch(g, m.c("#ffffff"), 0.9, 4.2, 0, 1.6, 0.2, PI / 2);
        for (const x of [-1.6, 1.6]) { K.cyl(g, m.c("#c0c4dd", 0.4, 0.5), 0.08, 0.12, 4.2, x, 0, -1.5, 8); K.blimp(g, x + (x < 0 ? 0.9 : -0.9), 4.0, -1.5, 1.9, x < 0 ? c1 : c2); }
        K.board(g, c2, 1.8, 0.35, 0, 1.1, 1.12);
      } else {
        K.podium(g, 4.4, 4.2); K.torus(g, m.c("#ffffff", 0.4), 2.0, 0.22, 0, 0.25, 0.4, PI, 0, 0); K.box(g, m.win, 3.6, 1.6, 1.4, 0, 0.25, 0.4);
        K.cyl(g, m.c("#ffffff"), 0.4, 0.55, 7.5, -1.3, 0.25, -1.3, 12); K.cyl(g, m.win, 0.85, 0.7, 0.7, -1.3, 7.75, -1.3, 12); K.cyl(g, m.c(c2), 0.9, 0.9, 0.15, -1.3, 8.45, -1.3, 12);
        K.cyl(g, m.c("#c0c4dd", 0.4, 0.5), 0.08, 0.12, 5.6, 1.4, 0.25, -1.2, 8); K.blimp(g, 0.6, 5.6, -1.2, 2.8, c1); crown(8.6, 1.2, -1.3, -1.3);
      }
      break;
    case "casino":
      if (s === 0) { K.box(g, m.c(dark(c2, 0.2)), 1.6, 1.6, 1.2, 0, 0, -0.2); K.board(g, c1, 1.6, 0.4, 0, 1.6, 0.41); K.bulbs(g, 1.6, 0, 2.05, 0.42); K.bulbs(g, 1.6, 0, 1.55, 0.42); crown(2.1, 0.7, 0, -0.2); }
      else if (s === 1) {
        K.box(g, m.c("#8a4a68"), 3.2, 2.4, 2.4, 0, 0, -0.5);
        for (const y of [0.05, 2.35]) K.box(g, m.sign(c2), 3.24, 0.08, 0.06, 0, y, 0.72); for (const x of [-1.6, 1.6]) K.box(g, m.sign(c2), 0.06, 2.4, 0.06, x, 0, 0.72);
        K.board(g, c1, 2.4, 0.5, 0, 1.6, 0.73); K.front(g, 2.6, 0, 0.71); crown(2.6, 1.0, 0, -0.5);
      } else if (s === 2) {
        K.tower(g, m.c("#fff1d0"), 4.2, 2.8, 2.8, 0, -0.5, 0); for (let k = 0; k < 6; k++) K.cyl(g, m.gold, 0.12, 0.14, 2.8, -1.8 + k * 0.72, 0, 1.1, 10);
        K.box(g, m.gold, 4.3, 0.25, 0.4, 0, 2.8, 1.05); K.cyl(g, m.c("#fff1d0"), 1.1, 1.1, 0.6, 0, 2.8, -0.5, 20); K.dome(g, m.gold, 1.15, 0, 3.4, -0.5);
        K.bulbs(g, 4.0, 0, 3.15, 1.3); crown(4.6, 1.2, 0, -0.5);
      } else if (s === 3) {
        K.box(g, m.c("#fff1d0"), 4.2, 1.8, 3.4, 0, 0, -0.2); K.bulbs(g, 4.2, 0, 1.85, 1.5);
        K.cyl(g, m.win, 1.3, 1.3, 7.0, 0, 1.8, -0.6, 20); for (let y = 2.6; y < 8.8; y += 1.2) K.cyl(g, m.gold, 1.33, 1.33, 0.1, 0, y, -0.6, 20);
        K.dome(g, m.gold, 1.3, 0, 8.8, -0.6, 0.5); K.cyl(g, m.c("#e6e1f2"), 0.6, 0.65, 0.3, 1.4, 0, 1.8, 16); crown(9.4, 1.3, 0, -0.6);
      } else {
        K.podium(g, 4.4, 4.2); K.box(g, m.c("#fff1d0"), 4.0, 1.8, 3.2, 0, 0.25, -0.2); K.bulbs(g, 4.0, 0, 2.1, 1.42);
        const goldGlass = m.c("#ffd23f", 0.15, 0.85);
        K.box(g, goldGlass, 2.6, 8.5, 2.6, 0, 2.05, -0.4); for (let y = 2.8; y < 10.5; y += 0.9) K.box(g, m.win, 2.64, 0.35, 2.64, 0, y, -0.4);
        K.cone(g, m.gold, 1.4, 1.6, 0, 10.55, -0.4, 4, PI / 4); crown(12.0, 2.2, 0, -0.4);
      }
      break;
    default: // spaceport
      if (s === 0) { K.cyl(g, m.c("#c0c4dd", 0.5), 1.2, 1.3, 0.2, 0, 0, -0.2, 20); K.rocket(g, 0, -0.2, 2.2, c2, 0.2); K.box(g, m.c("#ffffff"), 0.8, 0.6, 0.6, 1.4, 0, 1.2); }
      else if (s === 1) {
        K.cyl(g, m.c("#c0c4dd", 0.5), 1.5, 1.6, 0.25, 0, 0, -0.3, 20); K.rocket(g, -0.3, -0.3, 3.4, c2, 0.25);
        for (const dx of [0, 0.5]) for (const dz of [0, 0.5]) K.box(g, m.c("#ff8a3b"), 0.06, 3.6, 0.06, 0.8 + dx, 0, -0.9 + dz);
        for (let y = 0.6; y < 3.6; y += 0.6) K.box(g, m.c("#ff8a3b"), 0.56, 0.05, 0.56, 1.05, y, -0.65);
      } else if (s === 2) {
        K.tower(g, m.c("#ffffff"), 3.0, 2.2, 2.4, -0.5, 0.2, 0); K.cyl(g, m.c("#c0c4dd"), 0.1, 0.1, 1.0, -0.5, 2.2, 0.2, 8);
        const dish = K.dome(g, m.c("#ffffff", 0.4), 0.9, -0.5, 3.2, 0.2, 0.4); dish.rotation.x = PI * 0.75;
        K.cyl(g, m.c("#c0c4dd", 0.5), 0.8, 0.9, 0.2, 1.4, 0, -1.3, 16); K.rocket(g, 1.4, -1.3, 4.2, c2, 0.2);
      } else if (s === 3) {
        K.cyl(g, m.c("#e6e1f2"), 1.6, 1.7, 1.0, -0.6, 0, 0.3, 24); K.dome(g, m.win, 1.55, -0.6, 1.0, 0.3, 0.7);
        for (const [x, z, h] of [[1.4, -1.3, 5.0], [1.8, 0.8, 3.6]] as const) { K.cyl(g, m.c("#c0c4dd", 0.5), 0.6, 0.7, 0.2, x, 0, z, 16); K.rocket(g, x, z, h, c2, 0.2); }
        crown(2.2, 1.0, -0.6, 0.3);
      } else {
        K.podium(g, 4.4, 4.2); K.torus(g, m.c("#c0c4dd", 0.3, 0.6), 2.0, 0.28, -0.4, 2.6, 0.2, PI * 2, 0, 0);
        const ring = K.torus(g, m.sign(c1), 1.72, 0.08, -0.4, 2.6, 0.2, PI * 2, 0, 0); ring.userData.glow = true;
        for (const x of [-2.1, 1.3]) K.box(g, m.c("#c0c4dd", 0.4, 0.5), 0.4, 0.8, 0.6, x, 0.25, 0.2);
        K.cyl(g, m.c("#c0c4dd", 0.5), 0.8, 0.9, 0.2, 1.4, 0.25, -1.4, 16); K.rocket(g, 1.4, -1.4, 9.0, c2, 0.45);
      }
  }
  // The flagship (stage 4) flies its colours: a tall pennant on each back corner of its podium.
  if (s === 4 && !gfxLow()) for (const [x, c] of [[-1.95, c1], [1.95, c2]] as const) {
    K.cyl(g, m.c(TOY.trim, 0.5), 0.03, 0.04, 2.2, x, 0.25, -1.9, 6); K.sph(g, m.gold, 0.06, x, 2.48, -1.9);
    K.box(g, m.c(c, 0.7), 0.02, 0.36, 0.62, x, 2.0, -1.58);
  }
  dress(g, m);
}

/** Every plain wall gets the details a real building has: framed windows with sills on the
 *  upper floors (front and sides), and a darker stone base. A window only goes where nothing
 *  else is (a sign, an awning, a door, a dome), so nothing ends up on top of anything. */
function dress(g: G, m: ModelMats): void {
  m = warmMats(m);
  const K = kit(m), frame = m.c("#fbf8ff", 0.6);
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const boxes = g.children.map(ch => new THREE.Box3().setFromObject(ch).applyMatrix4(inv));
  const bodies = g.children.filter((ch): ch is THREE.Mesh => {
    const me = ch as THREE.Mesh, p = me.userData.box as { w: number; h: number; d: number } | undefined;
    if (!me.isMesh || !p || me.userData.decorated || me.rotation.y !== 0 || me.rotation.x !== 0 || me.rotation.z !== 0) return false;
    const mat = me.material as THREE.MeshStandardMaterial;
    return mat !== m.win && mat !== m.gold && !mat.userData.dynamic && p.w >= 1.4 && p.h >= 1.6 && p.d >= 1.0;
  });
  const free = (b: THREE.Box3, self: number) => boxes.every((o, i) => i === self || !o.intersectsBox(b));
  const tmp = new THREE.Box3(), low = gfxLow();
  const put = (geo: THREE.BufferGeometry, mt: THREE.Material) => { const me = new THREE.Mesh(geo, mt); me.castShadow = true; g.add(me); };
  const mc = (c: string, r?: number, mt?: number) => m.c(c, r, mt);
  // A coloured slab laid on the roof as its cornice reads as a plastic lid from above: it
  // gets a roof deck (warm, matte) inside a coping, so only its edge shows the colour.
  if (!low) for (const host of g.children.slice()) {
    const hb = host.userData.box as { w: number; h: number; d: number } | undefined, hy = host.position.y;
    if (!hb || hb.h < 1.2 || hb.w < 1.2 || (host as THREE.Mesh).material === m.win) continue;
    for (const ch of g.children.slice()) {
      const lb = ch.userData.box as { w: number; h: number; d: number } | undefined;
      if (!lb || ch === host || lb.h > 0.45 || Math.abs(ch.position.x - host.position.x) > 0.2 || Math.abs(ch.position.z - host.position.z) > 0.2 || Math.abs(ch.position.y - (hy + hb.h)) > 0.06 || lb.w < hb.w - 0.1 || lb.d < hb.d - 0.1 || ch.rotation.y !== 0) continue;
      const ly = ch.position.y + lb.h;
      // (The deck keeps the business's own colour, a touch lighter: its signature reads from
      // above at the town's zoom.)
      const lidC = ((ch as THREE.Mesh).material as THREE.MeshStandardMaterial).color.clone().lerp(new THREE.Color(TOY.cream), 0.1);
      K.box(g, m.c(lidC, 0.85), lb.w - 0.3, 0.02, lb.d - 0.3, ch.position.x, ly, ch.position.z);
      for (const [cw, cd, cx, cz] of [[lb.w, 0.1, 0, lb.d / 2 - 0.05], [lb.w, 0.1, 0, -lb.d / 2 + 0.05], [0.1, lb.d, lb.w / 2 - 0.05, 0], [0.1, lb.d, -lb.w / 2 + 0.05, 0]] as const) K.box(g, m.c(TOY.trim, 0.6), cw, 0.08, cd, ch.position.x + cx, ly, ch.position.z + cz);
    }
  }
  for (const body of bodies) {
    const self = g.children.indexOf(body), p = body.userData.box as { w: number; h: number; d: number }, { x, y: y0, z } = body.position;
    const w = p.w, h = p.h, d = p.d;
    const mat = body.material as THREE.MeshStandardMaterial;
    // The stone base: a plinth a little wider than the walls, so it sits on the ground.
    K.box(g, m.c(mat.color.clone().multiplyScalar(0.72), 0.85), w + 0.08, 0.26, d + 0.08, x, y0, z);
    if (!low && y0 < 0.3) K.box(g, m.c(TOY.stoneDk, 0.9), w + 0.16, 0.08, d + 0.16, x, y0, z);
    // A flat top nobody built on gets a chunky cornice and its rooftop life (unless something
    // already stands there: a roof, a sign, the giant prop).
    {
      const top = y0 + h, inner = new THREE.Box3(new THREE.Vector3(x - w / 2 + 0.12, top - 0.01, z - d / 2 + 0.12), new THREE.Vector3(x + w / 2 - 0.12, top + 1.2, z + d / 2 - 0.12));
      let capTop = top, busy = false;
      boxes.forEach((o, i) => { if (i === self || !o.intersectsBox(inner)) return; if (o.max.y > top + 0.55) busy = true; else capTop = Math.max(capTop, o.max.y); });
      if (!busy && !low) {
        if (capTop === top) { K.box(g, m.c(TOY.trim, 0.6), w + 0.16, 0.12, d + 0.16, x, top - 0.02, z); capTop = top + 0.1; }
        // (A low building gets a tiled hipped roof, so the street's skyline is pitched, not a
        // row of boxes; a taller one keeps its flat roof with life on it.)
        if (h <= 2.6 && capTop - top < 0.15) { put(tiledHip(w - 0.1, d - 0.1, Math.min(0.9, d * 0.32), 0.12, 4).translate(x, capTop - 0.02, z), mc(roofKind === "garden" ? "#7a5a68" : TOY.roofTerra, 0.75)); K.box(g, m.c(TOY.brick, 0.9), 0.24, 0.6, 0.24, x + w * 0.3, capTop, z - d * 0.2); }
        else roofDetail(put, mc, roofKind, x, capTop, z - d * 0.1, w * 0.85, d * 0.7);
      }
    }
    for (let y = y0 + 1.75; y + 0.55 <= y0 + h - 0.15; y += 1.05) {
      const cols = Math.max(1, Math.round(w / 0.85)), sc = Math.max(1, Math.round(d / 0.85));
      for (let k = 0; k < cols; k++) {
        const wx = x - w / 2 + (k + 0.5) * (w / cols);
        tmp.set(new THREE.Vector3(wx - 0.25, y - 0.1, z + d / 2 - 0.02), new THREE.Vector3(wx + 0.25, y + 0.6, z + d / 2 + 0.12));
        if (!free(tmp, self)) continue;
        K.box(g, m.win, 0.38, 0.5, 0.04, wx, y, z + d / 2 + 0.01);
        K.box(g, frame, 0.48, 0.6, 0.025, wx, y - 0.05, z + d / 2 + 0.005);
        K.box(g, frame, 0.54, 0.05, 0.09, wx, y - 0.07, z + d / 2 + 0.035);
        // (The first floor up keeps flowers in its window boxes.)
        if (!low && y === y0 + 1.75) flowerBox(put, mc, wx, y - 0.2, z + d / 2 + 0.02, 0.5, k + self);
      }
      for (const sd of [-1, 1]) for (let k = 0; k < sc; k++) {
        const wz = z - d / 2 + (k + 0.5) * (d / sc);
        tmp.set(new THREE.Vector3(x + sd * (w / 2) - 0.12, y - 0.1, wz - 0.25), new THREE.Vector3(x + sd * (w / 2) + 0.12, y + 0.6, wz + 0.25));
        if (!free(tmp, self)) continue;
        K.box(g, m.win, 0.04, 0.5, 0.38, x + sd * (w / 2 + 0.01), y, wz);
        K.box(g, frame, 0.025, 0.6, 0.48, x + sd * (w / 2 + 0.005), y - 0.05, wz);
      }
    }
  }
}

/** The Coffee Cart's café terrace, in front of whatever stage it's at (local +z is the
 *  street). `state` 1: ready to open (wrapped up, chairs stacked, a sign); 2: open (a
 *  wooden deck under an awning, tables with umbrellas, customers). `lights`: the café
 *  contract is done (string lights, flower boxes, a gold star sign). */
export function buildTerrace(g: G, state: 1 | 2, lights: boolean, m: ModelMats): void {
  m = warmMats(m);
  const K = kit(m);
  const wood = m.c("#c8925a", 0.75), dark = m.c("#3a2f5a"), red = "#e0743a";
  const z0 = 1.5;
  K.box(g, wood, 4.1, 0.08, 1.05, 0, 0.02, z0 + 0.1);
  if (state === 1) {
    // Wrapped up, waiting to open: stacked chairs, a ribbon across, an "opening" sign.
    for (const x of [-1.2, 1.2]) for (let k = 0; k < 3; k++) K.box(g, m.c("#ffffff", 0.6), 0.34, 0.08, 0.34, x, 0.12 + k * 0.1, z0);
    for (const x of [-2.0, 2.0]) K.box(g, dark, 0.06, 0.7, 0.06, x, 0, z0 + 0.5);
    K.box(g, m.sign("#ff4f8b"), 4.0, 0.08, 0.03, 0, 0.55, z0 + 0.5);
    K.box(g, dark, 0.06, 1.0, 0.06, 0, 0, z0 + 0.45);
    K.board(g, "#ffc93c", 1.0, 0.45, 0, 1.0, z0 + 0.5);
    return;
  }
  // Open: an awning on posts across the front, three tables with umbrellas and customers.
  // (The awning covers the two tables on the right; the first table, the neighbor's, stays
  // open to the sky so the camera sees them sit down.)
  for (const x of [-0.6, 1.95]) K.box(g, dark, 0.07, 1.25, 0.07, x, 0, z0 + 0.6);
  K.awning(g, 2.65, 0.67, 1.3, z0 + 0.05, red, "#ffffff", 0.6);
  // Three tables. The first one's seats are the two chairs that stood folded by the cart
  // (they're placed, and unfold, with the people: see block.ts); customers sit on the rest.
  [-1.35, 0, 1.35].forEach((x, i) => {
    if (i === 0) { K.cyl(g, m.c("#ffffff"), 0.28, 0.28, 0.05, x, 0.42, z0 + 0.15, 12); K.cyl(g, m.c("#4a4f7a"), 0.03, 0.05, 0.42, x, 0, z0 + 0.15, 6); }
    else K.table(g, x, z0 + 0.15, "#ffffff");
    if (i === 2) K.umbrella(g, x, z0 + 0.15, "#ff4f8b", 1.15, 0.45);
  });
  if (lights) {
    // The contract's reward: string lights, flower boxes and a gold star over the café.
    for (let k = 0; k < 11; k++) {
      const x = -1.95 + k * 0.39, sag = Math.sin((k / 10) * Math.PI) * 0.12;
      K.sph(g, m.bulb, 0.05, x, 1.42 - sag, z0 + 0.62);
    }
    K.flowers(g, -1.3, z0 + 0.62, 1.1, undefined, 0.02);
    K.flowers(g, 1.3, z0 + 0.62, 1.1, undefined, 0.02);
    K.cone(g, m.gold, 0.22, 0.12, 0, 1.6, z0 + 0.6, 5, Math.PI / 2);
    K.board(g, "#ffc93c", 0.9, 0.3, 0, 1.36, z0 + 0.66);
  }
}

/** The street front of a business's lot, so it looks lived in: flower planters at the front
 *  corners, an A-frame sign in its colors on the sidewalk, a bike rack, little bollards; a
 *  bigger business adds a lantern either side of the door. */
export function buildStreetFront(g: G, c1: string, c2: string, stage: number, m: ModelMats): void {
  m = warmMats(m);
  const K = kit(m);
  const stone = m.c("#d9d2e6", 0.6), metal = m.c("#4a4f7a", 0.5, 0.4);
  // (Everything stays clear of the lot's rounded corners, where the corner plazas are.)
  for (const x of [-1.45, 1.45]) {
    K.box(g, stone, 0.42, 0.24, 0.42, x, 0, 1.72);
    K.bush(g, x, 1.72, 0.9);
    K.sph(g, m.c(x < 0 ? "#ff6fa0" : "#ffe27a", 0.8), 0.07, x - 0.1, 0.42, 1.82);
    K.sph(g, m.c("#b48cff", 0.8), 0.06, x + 0.1, 0.44, 1.77);
  }
  // The A-frame sign (two leaning boards in the business's colors).
  const sign = m.sign(c2);
  K.box(g, sign, 0.34, 0.42, 0.03, -0.8, 0.02, 2.0).rotation.x = 0.22;
  K.box(g, m.c(c1, 0.6), 0.34, 0.42, 0.03, -0.8, 0.02, 1.86).rotation.x = -0.22;
  // A bike rack with one bike, and a bollard by the curb.
  K.box(g, metal, 0.6, 0.04, 0.04, 0.75, 0.28, 2.0);
  for (const x of [0.48, 1.02]) K.box(g, metal, 0.04, 0.3, 0.04, x, 0, 2.0);
  const bike = m.c(c2, 0.5);
  K.torus(g, m.c("#2a2f4a", 0.6), 0.11, 0.02, 0.58, 0.13, 2.08);
  K.torus(g, m.c("#2a2f4a", 0.6), 0.11, 0.02, 0.9, 0.13, 2.08);
  K.box(g, bike, 0.34, 0.03, 0.03, 0.74, 0.22, 2.08);
  if (stage >= 2) for (const x of [-0.75, 0.75]) { K.cyl(g, metal, 0.025, 0.03, 0.9, x, 0, 1.55, 6); K.sph(g, m.bulb, 0.08, x, 0.95, 1.55); }
}

/** Builds business `id` at any stage (0-7): stages 0-4 are its own building; from stage 5
 *  (Skyscraper, Megatower, Sky Wonder) a glass tower in its colors rises behind it, taller at
 *  each stage, with setbacks, a lit crown and, at the last, a golden spire. */
/** Each business's own skyscraper design for its towering stages: a shape, how it steps in,
 *  twists, and what crowns it. */
interface TowerStyle { seg: number; rot?: number; taper: number[]; twist?: number; slab?: number; twin?: boolean; tiers?: "cream" | "leaf" | "gold"; top: "dome" | "spire" | "pod" | "pool" | "point" | "crown" | "flat" }
const TOWER: Record<string, TowerStyle> = {
  coffee: { seg: 24, taper: [1, 0.92, 0.84], tiers: "cream", top: "flat" },
  flowers: { seg: 8, taper: [1, 0.78, 0.56], tiers: "leaf", top: "dome" },
  bakery: { seg: 24, taper: [1, 0.74, 0.5], tiers: "cream", top: "flat" },
  pizza: { seg: 6, taper: [1, 0.9, 0.8], twist: 0.35, top: "point" },
  cinema: { seg: 4, rot: Math.PI / 4, taper: [1, 1, 0.8], twin: true, top: "spire" },
  hotel: { seg: 4, rot: Math.PI / 4, taper: [1, 0.95, 0.9], slab: 0.55, top: "pool" },
  mall: { seg: 8, taper: [1, 0.85, 0.7], top: "dome" },
  airport: { seg: 16, taper: [0.55, 0.45, 0.4], top: "pod" },
  casino: { seg: 4, rot: Math.PI / 4, taper: [1, 0.85, 0.7], twist: 0.6, tiers: "gold", top: "crown" },
  spaceport: { seg: 12, taper: [0.9, 0.7, 0.45], top: "point" },
};
const STYLES = Object.values(TOWER);
export function towerStyle(id: string): TowerStyle {
  if (TOWER[id]) return TOWER[id];
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return STYLES[h % STYLES.length];
}

/** Raises business `id`'s own skyscraper from (cx, y0, cz), at towering stage k (1-3: taller each
 *  time, with a roof garden from 2 and a golden crown and beacon at 3). Returns its top. */
export function skyTower(g: G, id: string, k: number, c1: string, c2: string, m: ModelMats, y0: number, cx: number, cz: number, wB: number): number {
  m = warmMats(m);
  const st = towerStyle(id), H = [0, 4.8, 6.2, 7.8][k];
  const wall = m.c(new THREE.Color(c1).lerp(new THREE.Color("#ffffff"), 0.2), 0.5, 0.08), band = m.c(c2, 0.4, 0.3), trim = m.c(c1, 0.4, 0.2);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const me = new THREE.Mesh(geo, mat); g.add(me); return me; };
  const section = (x: number, z: number, r: number, h: number, y: number, rot: number) => {
    const sz = st.slab ?? 1;
    const mk = (rr: number, hh: number) => new THREE.CylinderGeometry(rr, rr, hh, st.seg).rotateY((st.rot ?? 0) + rot).scale(1, 1, sz);
    add(mk(r, h).translate(x, y + h / 2, z), wall);
    // Window ribbons, a floor each.
    for (let f = 0; f * 0.42 + 0.3 < h; f++) add(mk(r * 1.015, 0.2).translate(x, y + 0.3 + f * 0.42, z), m.win);
    add(mk(r * 1.06, 0.1).translate(x, y + h - 0.05, z), band);
    if (st.tiers === "cream") add(new THREE.TorusGeometry(r * 1.02, 0.07, 6, st.seg * 2).rotateX(Math.PI / 2).scale(1, 1, sz).translate(x, y + h, z), m.c("#fff6e8", 0.5));
    if (st.tiers === "leaf") for (let q = 0; q < st.seg; q++) { const a = (q / st.seg) * Math.PI * 2; add(new THREE.IcosahedronGeometry(0.13, 0).translate(x + Math.cos(a) * r, y + h + 0.08, z + Math.sin(a) * r * sz), m.leaf); }
    if (st.tiers === "gold") add(mk(r * 1.08, 0.08).translate(x, y + h - 0.2, z), m.gold);
  };
  const r0 = wB / 2;
  const fr = [0.46, 0.32, 0.22];
  const build = (x: number, z: number, scaleH: number) => {
    let y = y0;
    st.taper.forEach((tp, i) => { const h = H * fr[i] * scaleH; section(x, z, r0 * tp, h, y, (st.twist ?? 0) * i); y += h; });
    return y;
  };
  let top: number;
  if (st.twin) {
    const ta = build(cx - r0 * 0.55, cz, 1), tb = build(cx + r0 * 0.55, cz, 0.8);
    add(new THREE.BoxGeometry(r0 * 0.6, 0.25, r0 * 0.5).translate(cx, y0 + H * 0.55, cz), band);
    top = Math.max(ta, tb);
    cx -= r0 * 0.55;
  } else top = build(cx, cz, 1);
  const rt = r0 * st.taper[st.taper.length - 1];
  switch (st.top) {
    case "dome": add(new THREE.SphereGeometry(rt * 0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx, top, cz), m.win); top += rt * 0.95; break;
    case "spire": add(new THREE.ConeGeometry(rt * 0.5, 1.4, 8).translate(cx, top + 0.7, cz), trim); top += 1.4; break;
    case "pod": add(new THREE.CylinderGeometry(rt * 2.2, rt * 1.4, 0.45, 20).translate(cx, top + 0.22, cz), band); add(new THREE.CylinderGeometry(rt * 2.25, rt * 2.25, 0.18, 20).translate(cx, top + 0.3, cz), m.win); add(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6).translate(cx, top + 0.95, cz), m.c("#e8ecf4", 0.3, 0.6)); top += 1.45; break;
    case "pool": add(new THREE.BoxGeometry(rt * 1.2, 0.06, rt * 0.6).translate(cx, top + 0.03, cz), m.c("#5fc2ff", 0.1)); top += 0.1; break;
    case "point": add(new THREE.ConeGeometry(rt * 1.05, 1.1, st.seg).rotateY(st.rot ?? 0).translate(cx, top + 0.55, cz), trim); top += 1.1; break;
    case "crown": for (let q = 0; q < 6; q++) { const a = (q / 6) * Math.PI * 2; add(new THREE.ConeGeometry(0.08, 0.35, 6).translate(cx + Math.cos(a) * rt * 0.8, top + 0.17, cz + Math.sin(a) * rt * 0.8), m.gold); } top += 0.35; break;
    default: add(new THREE.BoxGeometry(rt * 1.1, 0.12, rt * 1.1).translate(cx, top + 0.06, cz), trim); top += 0.12;
  }
  // Stage 7: a roof garden or helipad ring; stage 8: a golden crown with a beacon above it.
  if (k >= 2) add(new THREE.TorusGeometry(Math.max(0.25, rt * 0.9), 0.05, 6, 24).rotateX(Math.PI / 2).translate(cx, top - 0.05, cz), k >= 3 ? m.gold : band);
  if (k >= 3) {
    add(new THREE.ConeGeometry(0.12, 1.2, 8).translate(cx, top + 0.6, cz), m.gold);
    add(new THREE.SphereGeometry(0.11, 10, 8).translate(cx, top + 1.25, cz), m.bulb);
    top += 1.3;
  }
  return top;
}

/** Builds business `id` at any stage (0-7): stages 0-4 are its own building; from stage 5 its
 *  own skyscraper rises from its roof, taller at each stage. */
export function buildModelStaged(g: G, id: string, s: number, c1: string, c2: string, m: ModelMats, prop: () => THREE.Group): void {
  if (s < 5) { buildModel(g, id, s, c1, c2, m, prop); return; }
  // Its own skyscraper from the ground up, on a podium with an entrance canopy, crowned with
  // the business's spinning sign.
  const K = kit(m);
  K.podium(g, 3.6, 3.6, 0.3);
  K.box(g, m.c(c1, 0.5), 1.6, 0.08, 0.6, 0, 0.9, 1.5);
  for (const x of [-0.7, 0.7]) K.box(g, m.c("#e8ecf4", 0.3, 0.6), 0.06, 0.6, 0.06, x, 0.3, 1.75);
  const top = skyTower(g, id, Math.min(3, s - 4), c1, c2, m, 0.3, 0, -0.1, 2.7);
  const p = prop(); p.position.set(0.95, top + 0.1, -0.1); p.scale.setScalar(0.8); p.userData.dynamic = true; p.userData.spin = true; g.add(p);
}

/** The building kit and the window dressing, for the other code-drawn buildings that share
 *  the businesses' look (shopmodels.ts). `roof` picks what stands on their flat roofs. */
export function toyKit(m: ModelMats, roof: RoofKind = "ac"): ReturnType<typeof kit> { roofKind = roof; return kit(m, true); }
export function toyDress(g: G, m: ModelMats, roof: RoofKind = "ac"): void { roofKind = roof; dress(g, m); }
