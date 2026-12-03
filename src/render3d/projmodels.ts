// The district projects (logic/dprojects.ts), drawn in code on one of the quarter's parks
// (a 4 × 4 block, front facing +z): a tram stop, a market square and a school, each a little
// bigger at every level. Up to three stand on one park, round a paved square.
import * as THREE from "three";
import type { PlaceKit } from "./placemodels";

/** Where each of 1, 2 or 3 projects stands on the block (x, z). */
const SLOTS: [number, number][][] = [
  [[0, 0]],
  [[-1.0, 0.1], [1.0, 0.1]],
  [[-1.0, 0.9], [1.0, 0.9], [0, -1.0]],
];

/** Builds the projects on this park (`list`: "tram:2", "market:1", ...). Returns how tall it stands. */
export function buildProjects(G: THREE.Group, list: string[], k: PlaceKit, seed: number): number {
  G.add(new THREE.Mesh(k.slab(), k.grass));
  // A paved square in the middle, with a path in from the street.
  G.add(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 28).translate(0, 0.08, 0), k.pave));
  G.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 1.2).translate(0, 0.08, 1.45), k.pave));
  // Trees in the corners the projects leave free.
  const n = Math.min(3, list.length), slots = SLOTS[Math.max(0, n - 1)];
  for (const [tx, tz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]] as [number, number][]) {
    if (slots.some(([sx, sz]) => Math.hypot(sx - tx, sz - tz) < 1.3)) continue;
    G.add(k.tree(tx, tz, 0.7, seed + Math.round(tx * 3 + tz * 7)));
  }
  let top = 0.8;
  list.slice(0, 3).forEach((p, i) => {
    const [kind, l] = p.split(":"), lv = Math.max(1, Math.min(3, Number(l) || 1)), g = new THREE.Group();
    const h = kind === "tram" ? tramStop(g, k, lv) : kind === "market" ? market(g, k, lv, seed + i) : school(g, k, lv);
    g.position.set(slots[i][0], 0, slots[i][1]);
    // (One on its own stands a little bigger in the middle of the square.)
    g.scale.setScalar(n === 1 ? 1.35 : 0.85);
    G.add(g);
    top = Math.max(top, h * (n === 1 ? 1.35 : 0.85));
  });
  return top;
}

const box = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), m));

/** A tram stop: a platform with a shelter and a sign; a tram waiting from level 2, a second shelter and the wires at 3. */
function tramStop(g: THREE.Group, k: PlaceKit, lv: number): number {
  const rail = k.c("#7d8794", 0.4, 0.7), roof = k.c("#2fae8f", 0.6), post = k.c("#3a3f4a", 0.5, 0.5), glass = k.c("#cfeeff", 0.1, 0.1);
  box(g, 1.7, 0.12, 0.55, 0, 0.1, -0.1, k.stone);
  // The rails, along the front.
  for (const z of [0.42, 0.66]) box(g, 1.9, 0.04, 0.05, 0, 0.1, z, rail);
  const shelter = (x: number) => {
    for (const sx of [-0.32, 0.32]) box(g, 0.05, 0.62, 0.05, x + sx, 0.22, -0.22, post);
    box(g, 0.78, 0.05, 0.46, x, 0.84, -0.14, roof);
    box(g, 0.7, 0.42, 0.03, x, 0.3, -0.34, glass);
    box(g, 0.5, 0.05, 0.14, x, 0.36, -0.24, k.wood);
  };
  shelter(-0.35);
  if (lv >= 3) shelter(0.5);
  // The stop's sign: a pole with a yellow disc.
  box(g, 0.04, 0.85, 0.04, lv >= 3 ? 0.05 : 0.55, 0.22, 0.1, post);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16).rotateX(Math.PI / 2).translate(lv >= 3 ? 0.05 : 0.55, 1.1, 0.1), k.c("#ffd23a", 0.5)));
  if (lv >= 2) {
    // A little tram on the rails: red and cream, with windows.
    const body = k.c("#e0533a", 0.5), cream = k.c("#fff3df", 0.6), win = k.c("#9fd8ff", 0.15, 0.1);
    box(g, 1.3, 0.16, 0.34, 0, 0.14, 0.54, cream);
    box(g, 1.3, 0.34, 0.34, 0, 0.3, 0.54, body);
    box(g, 1.34, 0.05, 0.36, 0, 0.64, 0.54, cream);
    for (let i = 0; i < 4; i++) box(g, 0.2, 0.14, 0.35, -0.45 + i * 0.3, 0.42, 0.54, win);
    box(g, 0.03, 0.22, 0.03, 0, 0.69, 0.54, post);
  }
  if (lv >= 3) for (const x of [-0.9, 0.9]) { box(g, 0.05, 1.15, 0.05, x, 0.1, 0.85, post); box(g, 0.05, 0.03, 0.5, x, 1.2, 0.62, post); }
  return lv >= 3 ? 1.35 : 1.2;
}

/** A market square: stalls with striped awnings round a little fountain-less square; one more stall a level. */
function market(g: THREE.Group, k: PlaceKit, lv: number, seed: number): number {
  const cols = [["#ff5f8f", "#ffffff"], ["#2f7bff", "#ffffff"], ["#ffb020", "#ffffff"], ["#3fae5a", "#fff3df"]];
  const fruit = ["#ff4d4d", "#ffd23a", "#ff8a3c", "#7bd14a", "#b48cff"];
  box(g, 1.8, 0.04, 1.4, 0, 0.1, 0, k.c("#e9d9b8", 0.9));
  const stalls = Math.min(4, lv + 1), at: [number, number, number][] = [[-0.5, -0.35, 0], [0.5, -0.35, 0], [-0.5, 0.45, Math.PI], [0.5, 0.45, Math.PI]];
  for (let i = 0; i < stalls; i++) {
    const [x, z, r] = at[i], s = new THREE.Group(), [a, b] = cols[(i + seed) % cols.length];
    box(s, 0.7, 0.32, 0.36, 0, 0.12, 0, k.wood);
    for (const px of [-0.32, 0.32]) for (const pz of [-0.16, 0.16]) box(s, 0.035, 0.66, 0.035, px, 0.12, pz, k.c("#5a3a2a", 0.8));
    // The striped awning: alternating colors, tipped toward the front.
    for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.46), k.c(j % 2 ? b : a, 0.6)); m.position.set(-0.3 + j * 0.15, 0.8, 0.02); m.rotation.x = 0.2; s.add(m); }
    for (let f = 0; f < 6; f++) s.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4).translate(-0.24 + (f % 3) * 0.24, 0.49, -0.07 + Math.floor(f / 3) * 0.14), k.c(fruit[(f + i + seed) % fruit.length], 0.7)));
    s.position.set(x, 0, z);
    s.rotation.y = r;
    g.add(s);
  }
  // A lamp in the middle of the market.
  box(g, 0.05, 0.9, 0.05, 0, 0.12, 0.05, k.c("#3a3f4a", 0.5, 0.5));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 1.07, 0.05), k.c("#fff1b0", 0.3)));
  return 1.1;
}

/** A school: a cream building with a red roof and a flag; a wing at level 2, a bell tower at 3. */
function school(g: THREE.Group, k: PlaceKit, lv: number): number {
  const wall = k.c("#fff3df", 0.8), roofM = k.c("#d9553f", 0.6), win = k.c("#9fd8ff", 0.15, 0.1), door = k.c("#5a3a2a", 0.8);
  const hall = (w: number, h: number, d: number, x: number, z: number) => {
    box(g, w, h, d, x, 0.1, z, wall);
    const roof = new THREE.CylinderGeometry(d * 0.62, d * 0.62, w + 0.06, 3).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(x, 0.1 + h + d * 0.17, z);
    g.add(new THREE.Mesh(roof, roofM));
    for (let i = 0; i < Math.round(w / 0.32); i++) box(g, 0.16, 0.16, 0.02, x - w / 2 + 0.2 + i * 0.32, 0.1 + h * 0.5, z + d / 2 + 0.005, win);
  };
  hall(1.2, 0.55, 0.6, 0, -0.2);
  box(g, 0.22, 0.3, 0.03, 0, 0.1, 0.11, door);
  if (lv >= 2) hall(0.55, 0.42, 0.5, -0.82, 0.25);
  if (lv >= 3) {
    box(g, 0.3, 0.55, 0.3, 0, 0.75, -0.2, wall);
    g.add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.35, 4).rotateY(Math.PI / 4).translate(0, 1.48, -0.2), roofM));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).translate(0, 1.05, -0.04), k.c("#ffd23a", 0.3, 0.6)));
  }
  // The flag by the door, and a hopscotch in the yard.
  box(g, 0.03, 1.1, 0.03, 0.72, 0.1, 0.35, k.c("#c9ccd4", 0.4, 0.6));
  box(g, 0.3, 0.18, 0.02, 0.88, 0.98, 0.35, k.c("#2f7bff", 0.6));
  for (let i = 0; i < 4; i++) box(g, 0.14, 0.01, 0.14, 0.35, 0.1, 0.75 - i * 0.16, k.c(i % 2 ? "#ffffff" : "#ffd23a", 0.9));
  return lv >= 3 ? 1.6 : 1.2;
}
