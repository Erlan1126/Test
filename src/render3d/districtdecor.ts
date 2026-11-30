// What each quarter of the city grid (citydistricts.ts) puts on its blocks' sidewalks, in place
// of the plain street trees and lamps: palms, white globe lamps and bright striped awnings on
// the Seafront; tall twin-headed streetlights, granite planters and bollards in Midtown; and
// picket fences, garden trees and flower beds in Maple Grove; string lights, painted murals,
// bright bollards and a sculpture now and then in the Arts Quarter. Plain shapes in shared materials:
// world.ts mergeStatic folds them into the block's meshes by surface (colour is free), so a
// quarter costs triangles but no extra draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { treeGeo, type TreeKind } from "./trees";
import type { CityDistrict } from "./citydistricts";

export interface DistrictKit {
  /** A shared material of this colour (roughness, metalness). */
  c: (color: string, rough?: number, metal?: number) => THREE.Material;
  /** The material every tree shares (trees.ts). */
  natureM: THREE.Material;
  /** The street lamps' glowing heads (lit at night). */
  lamp: THREE.Material;
}

/** Each quarter's sidewalk paving colour (over the town's concrete texture). */
export const DISTRICT_WALK: Record<CityDistrict, string> = { seafront: "#f6dfae", midtown: "#7a7f89", grove: "#e8cfa6", arts: "#e3a587" };

const AWNINGS = ["#ff6b5a", "#22c1c3", "#ffc23a", "#ff7eb6", "#3fa9ff"];
const FLOWERS = ["#ff5a7a", "#ffd23a", "#b48cff", "#ff8a3b", "#ffffff"];
const BULBS = ["#ff5f6d", "#ffd23a", "#3fd1ff", "#7dff8a", "#ff8ae0", "#ffa84a"];
const MURAL = ["#ff4f8b", "#ffb13b", "#2ec4a0", "#3f7bff", "#9a5cff", "#ffe04a"];

/** Dresses a city block of quarter `d` (lot-local: front toward +z, the lot 4.4 across, its
 *  sidewalk out to about 2.5). `level` is what's built on it (0: nothing yet). */
export function districtLot(P: (geo: THREE.BufferGeometry, m: THREE.Material) => void, d: CityDistrict, h: number, level: number, k: DistrictKit): void {
  const cyl = (rt: number, rb: number, ht: number, x: number, y: number, z: number, m: THREE.Material, seg = 6) => P(new THREE.CylinderGeometry(rt, rb, ht, seg).translate(x, y + ht / 2, z), m);
  const box = (w: number, ht: number, dd: number, x: number, y: number, z: number, m: THREE.Material) => P(new THREE.BoxGeometry(w, ht, dd).translate(x, y + ht / 2, z), m);
  const tree = (kind: TreeKind, x: number, z: number, s: number, seed: number) => P(treeGeo(kind, x, 0.06, z, s, seed), k.natureM);
  if (d === "seafront") {
    // Palms on two corners, leaning out over the street.
    tree("palm", 2.33, 1.2, 0.62, h);
    tree("palm", -2.33, -1.2, 0.58, h + 1);
    // White lamp posts with globe lamps.
    const white = k.c("#f6f4ee", 0.5);
    for (const [sx, sz] of [[1, -1], [-1, 1]]) { cyl(0.03, 0.04, 1.25, sx * 2.32, 0.06, sz * 2.32, white); P(new THREE.SphereGeometry(0.12, 8, 6).translate(sx * 2.32, 1.4, sz * 2.32), k.lamp); }
    // A bright striped awning over the front walk (a built block's shops and cafés), or a
    // beach umbrella and a deck chair on the walk of an empty one.
    const a = AWNINGS[h % AWNINGS.length], b = AWNINGS[(h + 2) % AWNINGS.length];
    if (level >= 1) {
      for (const px of [-1.5, 1.5]) cyl(0.025, 0.025, 0.95, px, 0.06, 2.02, white);
      for (let i = 0; i < 6; i++) P(new THREE.BoxGeometry(0.5, 0.05, 0.8).rotateX(0.28).translate(-1.25 + i * 0.5, 1.0, 1.66), k.c(i % 2 ? "#ffffff" : a, 0.6));
      box(3.04, 0.08, 0.04, 0, 0.86, 2.04, k.c(a, 0.6));
    } else {
      cyl(0.02, 0.02, 1.0, 1.4, 0.06, 2.3, white);
      P(new THREE.ConeGeometry(0.5, 0.22, 8).translate(1.4, 1.12, 2.3), k.c(a, 0.6));
      P(new THREE.ConeGeometry(0.51, 0.225, 8, 1, true, 0, Math.PI / 4).translate(1.4, 1.12, 2.3), k.c("#ffffff", 0.6));
      P(new THREE.BoxGeometry(0.28, 0.04, 0.55).rotateX(-0.35).translate(0.75, 0.22, 2.3), k.c(b, 0.6));
    }
    return;
  }
  if (d === "arts") {
    // String lights across the front walk, between two black poles, the bulbs in every colour
    // (a few of them glow at night).
    const black = k.c("#2a2830", 0.5, 0.3);
    for (const sx of [-1, 1]) cyl(0.03, 0.04, 1.55, sx * 2.3, 0.06, 2.3, black);
    for (let i = 0; i <= 10; i++) {
      const f = i / 10, x = -2.3 + f * 4.6, y = 1.55 - Math.sin(Math.PI * f) * 0.32;
      P(new THREE.SphereGeometry(0.065, 6, 4).translate(x, y, 2.3), i % 3 === 0 ? k.lamp : k.c(BULBS[(i + h) % BULBS.length], 0.4));
    }
    for (let i = 0; i < 10; i++) {
      const f0 = i / 10, f1 = (i + 1) / 10, y0 = 1.6 - Math.sin(Math.PI * f0) * 0.32, y1 = 1.6 - Math.sin(Math.PI * f1) * 0.32;
      const seg = new THREE.CylinderGeometry(0.008, 0.008, Math.hypot(0.46, y1 - y0), 3).rotateZ(Math.PI / 2 - Math.atan2(y1 - y0, 0.46));
      P(seg.translate(-2.3 + (f0 + f1) * 2.3, (y0 + y1) / 2, 2.3), black);
    }
    // Painted bollards along the front, each its own colour.
    for (let i = 0; i < 4; i++) cyl(0.07, 0.07, 0.36, -1.5 + i * 1.0, 0.06, 2.45, k.c(BULBS[(h + i * 2) % BULBS.length], 0.6), 8);
    // A mural along the side walk: a low wall with bands of colour and a big painted circle.
    const wallX = h % 2 ? 2.3 : -2.3, sgn = h % 2 ? 1 : -1;
    box(0.12, 0.9, 2.6, wallX, 0.06, -0.6, k.c("#f4ece0", 0.8));
    for (let j = 0; j < 5; j++) box(0.03, 0.9, 0.5, wallX + sgn * 0.075, 0.06, -1.6 + j * 0.5, k.c(MURAL[(h + j) % MURAL.length], 0.7));
    P(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16).rotateZ(Math.PI / 2).translate(wallX + sgn * 0.1, 0.52, -0.6), k.c(MURAL[(h + 3) % MURAL.length], 0.6));
    // Now and then a sculpture on the corner: a bright ring on a plinth.
    if (h % 3 === 0) {
      box(0.36, 0.3, 0.36, -wallX, 0.06, -2.1, k.c("#ece6dc", 0.7));
      P(new THREE.TorusGeometry(0.26, 0.07, 8, 20).translate(-wallX, 0.66, -2.1), k.c(MURAL[h % MURAL.length], 0.35, 0.3));
    } else {
      // (Or a painted planter with a small tree.)
      box(0.4, 0.28, 0.4, -wallX, 0.06, -2.1, k.c(MURAL[(h + 1) % MURAL.length], 0.7));
      tree("cherry", -wallX, -2.1, 0.5, h);
    }
    return;
  }
  if (d === "midtown") {
    // Tall streetlights on all four corners, two heads each, over dark granite.
    const steel = k.c("#30343c", 0.45, 0.6), granite = k.c("#5a5f68", 0.7);
    for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const px = sx * 2.34, pz = sz * 2.34;
      cyl(0.04, 0.06, 2.1, px, 0.06, pz, steel);
      box(0.06, 0.05, 0.9, px, 2.1, pz, steel);
      for (const o of [-0.42, 0.42]) box(0.14, 0.06, 0.2, px, 2.04, pz + o, k.lamp);
    }
    // Square granite planters with a clipped tree, and bollards along the front walk.
    for (const [px, pz] of [[2.33, 0.9], [-2.33, -0.9]]) { box(0.42, 0.3, 0.42, px, 0.06, pz, granite); P(new THREE.SphereGeometry(0.28, 8, 6).translate(px, 0.78, pz), k.c("#3f8a4a", 0.85)); cyl(0.03, 0.03, 0.3, px, 0.36, pz, k.c("#5a3a24", 0.8)); }
    for (const px of [-1.8, -0.6, 0.6, 1.8]) cyl(0.05, 0.05, 0.32, px, 0.06, 2.42, steel, 8);
    return;
  }
  // Maple Grove: garden trees, an old lantern on the corner, and on a built block a white
  // picket fence along the front with a gate, flowers along it.
  const kinds: TreeKind[] = ["maple", "cherry", "oak", "apple"];
  tree(kinds[h % 4], 2.33, 1.25, 0.66, h);
  tree(kinds[(h + 1) % 4], -2.33, -1.25, 0.7, h + 3);
  tree(kinds[(h + 2) % 4], 2.33, -1.4, 0.6, h + 5);
  const green = k.c("#2f5a3f", 0.6);
  cyl(0.035, 0.045, 1.2, -2.32, 0.06, 2.32, green);
  box(0.16, 0.2, 0.16, -2.32, 1.24, 2.32, k.lamp);
  P(new THREE.ConeGeometry(0.14, 0.12, 4).rotateY(Math.PI / 4).translate(-2.32, 1.5, 2.32), green);
  if (level < 1) return;
  const white = k.c("#ffffff", 0.6);
  for (const s of [-1, 1]) {
    // (Two runs either side of the gate, x 0.4 to 2.1.)
    box(1.7, 0.04, 0.035, s * 1.25, 0.32, 2.08, white);
    box(1.7, 0.04, 0.035, s * 1.25, 0.18, 2.08, white);
    for (let i = 0; i < 7; i++) box(0.06, 0.38, 0.035, s * (0.45 + i * 0.27), 0.06, 2.08, white);
    for (let i = 0; i < 4; i++) P(new THREE.SphereGeometry(0.075, 6, 4).translate(s * (0.65 + i * 0.4), 0.14, 1.9), k.c(FLOWERS[(h + i + (s > 0 ? 2 : 0)) % FLOWERS.length], 0.8));
  }
}

/** A model from the kit (kitmodels.ts: a mesh and a material for every part) folded into one
 *  mesh per distinct surface, so a landmark costs a few draws instead of one per part. In
 *  place; left as it was if its parts can't be merged. */
export function mergeKitModel(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const toLocal = root.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
  const groups = new Map<string, { mat: THREE.MeshStandardMaterial; geos: THREE.BufferGeometry[] }>();
  const meshes: THREE.Mesh[] = [];
  root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) meshes.push(m); });
  if (meshes.length < 2) return;
  for (const m of meshes) {
    const mat = m.material as THREE.MeshStandardMaterial, vc = !!mat.vertexColors && !!m.geometry.attributes.color;
    const key = [mat.color?.getHexString(), mat.emissive?.getHexString(), mat.emissiveIntensity, vc, vc ? m.geometry.attributes.color.itemSize : 0, mat.roughness, mat.metalness, mat.map?.uuid ?? ""].join("|");
    let geo = m.geometry.clone().applyMatrix4(rel.multiplyMatrices(toLocal, m.matrixWorld));
    if (geo.index) geo = geo.toNonIndexed();
    const keep = ["position", "normal", ...(vc ? ["color"] : []), ...(mat.map ? ["uv"] : [])];
    for (const name of Object.keys(geo.attributes)) if (!keep.includes(name)) geo.deleteAttribute(name);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    let gr = groups.get(key);
    if (!gr) { gr = { mat, geos: [] }; groups.set(key, gr); }
    gr.geos.push(geo);
  }
  const merged: THREE.Mesh[] = [];
  for (const { mat, geos } of groups.values()) {
    const g2 = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    if (!g2) return;
    const mesh = new THREE.Mesh(g2, mat);
    mesh.receiveShadow = true;
    merged.push(mesh);
  }
  for (const c of [...root.children]) root.remove(c);
  for (const m of merged) root.add(m);
}
