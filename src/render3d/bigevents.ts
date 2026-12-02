// The big town events in the 3D town (logic/bigevents.ts): what each one puts in the streets.
// - The food festival: striped stalls with awnings and food along the hall's square, bunting
//   strung between them and a few people browsing.
// - The celebrity: a long black limo at the kerb, a red carpet with gold posts to the door of
//   a business, two photographers whose flashes pop, and the star walking up it under a
//   spinning gold star.
// - The storm: leaves blowing about in the wind (the rain is the town's own weather), then
//   broken roof planks and a fallen sign on a few properties until each is fixed.
// - The tourist bus: a coach drives along the streets and parks, and its tourists walk off to
//   the shops they visit.
// The rare visitors (from City Hall level 7):
// - The hot-air balloon: a big striped balloon drifting slowly across the town, a gift box in
//   its basket and sandbags swinging.
// - The travelling circus: a red and white big top on the hall's square, flags on its poles,
//   a ticket booth and a juggler.
// - The UFO: a flying saucer hovering over a business, lights chasing round its rim and a
//   beam of light down to the roof.
// Each one is a single group built when the event starts and thrown away when it ends; most
// of it is one merged, vertex-coloured mesh, and the people come from the model kit.
// gfxLow() leaves out the extras (browsers, photographers, half the leaves).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BigKind } from "../logic/bigevents";
import { kitPlaceH } from "./kitmodels";
import { gfxLow } from "./quality";
import { hallSpot } from "./townplan";

/** Where things are, in town space. */
export interface BigPlace {
  /** The businesses involved (the celebrity's one, the tourists' shops): where each stands,
   *  which way its front faces (x, z), how tall it is and how high its island floats. */
  biz: { x: number; z: number; fx: number; fz: number; top: number; y: number }[];
  /** The properties whose roofs the storm damaged. */
  roofs: { x: number; z: number; top: number; y: number }[];
  /** The bus's way in along the streets (empty: it just parks by the first shop). */
  route: THREE.Vector3[];
}

export interface BigScene {
  readonly group: THREE.Group;
  /** Moves things on; false once it has gone (after leave()). */
  update(dt: number, t: number): boolean;
  /** Where target k's tap bubble goes (town space); false when there's nothing to show. */
  anchor(k: number, out: THREE.Vector3): boolean;
  /** Where the camera should look to see it (town space); false when there's nothing to see. */
  focus(out: THREE.Vector3): boolean;
  /** Target k was tapped (a roof fixed, the star's photo taken, the bus's bonus paid). */
  done(k: number): void;
  /** The event is over: things pack up and go. */
  leave(): void;
  dispose(): void;
}

/** Vertex-coloured parts merged into one mesh. */
class Parts {
  private readonly list: THREE.BufferGeometry[] = [];
  private readonly c = new THREE.Color();
  add(geo: THREE.BufferGeometry, color: string): void {
    const g2 = geo.index ? geo.toNonIndexed() : geo;
    if (g2 !== geo) geo.dispose();
    if (g2.attributes.uv) g2.deleteAttribute("uv");
    const n = g2.attributes.position.count, arr = new Float32Array(n * 3), c = this.c.set(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g2.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    this.list.push(g2);
  }
  mesh(m: THREE.Material): THREE.Mesh | null {
    if (!this.list.length) return null;
    const geo = mergeGeometries(this.list);
    this.list.forEach(q => q.dispose());
    this.list.length = 0;
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.dynamic = true;
    mesh.castShadow = true;
    return mesh;
  }
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z);

/** The ground a little above the lots and the square. */
const GROUND = 0.27;
const PEOPLE = ["mini_female_a", "mini_male_b", "mini_female_c", "mini_male_d", "mini_female_e", "mini_male_f", "mini_male_a", "mini_female_b", "mini_male_c", "mini_female_d"];

/** A person from the model kit (or a simple stand-in before the kit has loaded). */
function person(k: number, shirt: string, own: (m: THREE.Material) => THREE.Material): THREE.Object3D {
  const kp = kitPlaceH(PEOPLE[k % PEOPLE.length], 0.66)?.obj;
  if (kp) return kp;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.26, 3, 8).translate(0, 0.25, 0), own(new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.7 }))));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8).translate(0, 0.53, 0), own(new THREE.MeshStandardMaterial({ color: "#f1c9a0", roughness: 0.7 }))));
  return g;
}

/** A market stall: a wooden counter with food on it, four posts and a striped awning. */
function stall(p: Parts, x: number, z: number, rot: number, stripe: [string, string], food: string[]): void {
  const at = (geo: THREE.BufferGeometry) => geo.scale(1.35, 1.35, 1.35).rotateY(rot).translate(x, GROUND, z);
  p.add(at(box(0.8, 0.34, 0.36, 0, 0.17, 0)), "#b07a4a");
  p.add(at(box(0.84, 0.04, 0.4, 0, 0.36, 0)), "#e8c48a");
  food.forEach((c, j) => p.add(at(new THREE.SphereGeometry(0.06, 7, 5).translate(-0.27 + j * 0.135, 0.42, 0.02)), c));
  for (const sx of [-0.38, 0.38]) for (const sz of [-0.16, 0.16]) p.add(at(cyl(0.017, 0.017, 0.78, sx, 0.39, sz, 5)), "#8a8f9e");
  for (let j = 0; j < 7; j++) p.add(at(box(0.125, 0.03, 0.5, -0.375 + j * 0.125, 0.82, 0.04).rotateX(0.28)), stripe[j % 2]);
  // (A scalloped valance along the awning's front.)
  for (let j = 0; j < 7; j++) p.add(at(new THREE.ConeGeometry(0.05, 0.08, 4).rotateX(Math.PI).translate(-0.375 + j * 0.125, 0.71, 0.3)), stripe[j % 2]);
  // A sign on top.
  p.add(at(box(0.5, 0.16, 0.03, 0, 1.0, -0.15)), "#fff4d6");
  p.add(at(box(0.36, 0.05, 0.035, 0, 1.0, -0.15)), stripe[0]);
}

/** Triangle flags on a sagging line from a to b. */
function bunting(p: Parts, a: [number, number], b: [number, number], h: number, n: number, k0 = 0): void {
  const cols = ["#ff5f6d", "#ffd23a", "#2f9bff", "#5ee0a0", "#ff8ac0"];
  const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i <= n; i++) {
    const f = i / n, y = h - Math.sin(Math.PI * f) * 0.18;
    p.add(new THREE.ConeGeometry(0.055, 0.13, 3).rotateX(Math.PI).rotateY(ang).translate(a[0] + (b[0] - a[0]) * f, y - 0.07, a[1] + (b[1] - a[1]) * f), cols[(i + k0) % cols.length]);
  }
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < 6; i++) {
    const f0 = i / 6, f1 = (i + 1) / 6, y0 = h - Math.sin(Math.PI * f0) * 0.18, y1 = h - Math.sin(Math.PI * f1) * 0.18;
    const x0 = a[0] + (b[0] - a[0]) * f0, z0 = a[1] + (b[1] - a[1]) * f0, x1 = a[0] + (b[0] - a[0]) * f1, z1 = a[1] + (b[1] - a[1]) * f1;
    const seg = new THREE.CylinderGeometry(0.008, 0.008, Math.hypot(len / 6, y1 - y0), 3).rotateX(Math.PI / 2);
    seg.lookAt(new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0));
    p.add(seg.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), "#ffffff");
  }
}

/** A long black limousine, built along +z. */
function limo(p: Parts): void {
  p.add(box(0.44, 0.2, 1.9, 0, 0.17, 0), "#16161c");
  p.add(box(0.4, 0.16, 1.3, 0, 0.34, -0.05), "#1c1c24");
  p.add(box(0.41, 0.1, 1.24, 0, 0.35, -0.05), "#3a4a66");
  p.add(box(0.46, 0.03, 1.92, 0, 0.12, 0), "#c8ccd6");
  p.add(box(0.3, 0.06, 0.02, 0, 0.2, 0.955), "#e8eaf0");
  for (const sx of [-1, 1]) p.add(box(0.06, 0.04, 0.02, sx * 0.15, 0.22, 0.958), "#fff6c8");
  for (const z of [-0.7, 0.7]) for (const sx of [-1, 1]) p.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12).rotateZ(Math.PI / 2).translate(sx * 0.22, 0.08, z), "#111");
}

/** A tour coach, built along +z: bright, windows all along, a sign at the front. */
function coach(p: Parts): void {
  p.add(box(0.5, 0.46, 1.7, 0, 0.35, 0), "#2ec4a0");
  p.add(box(0.51, 0.18, 1.6, 0, 0.44, -0.02), "#bfe6ff");
  p.add(box(0.51, 0.08, 1.71, 0, 0.17, 0), "#ffffff");
  p.add(box(0.46, 0.04, 1.62, 0, 0.6, 0), "#ffd23a");
  p.add(box(0.44, 0.22, 0.02, 0, 0.42, 0.855), "#bfe6ff");
  p.add(box(0.32, 0.07, 0.02, 0, 0.56, 0.86), "#ff8a3b");
  // A luggage rack with suitcases.
  for (const [z, c] of [[-0.45, "#ff5f6d"], [-0.15, "#4f8bff"], [0.2, "#ffb13b"]] as [number, string][]) p.add(box(0.2, 0.1, 0.18, 0, 0.67, z), c);
  for (const z of [-0.55, 0.55]) for (const sx of [-1, 1]) p.add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12).rotateZ(Math.PI / 2).translate(sx * 0.25, 0.1, z), "#222");
}

/** Broken roof planks, a hole patch and a sign hanging off at a slant. */
function damage(p: Parts, k: number): void {
  p.add(box(0.5, 0.03, 0.5, 0, 0.02, 0), "#3a2a22");
  for (let j = 0; j < 4; j++) p.add(box(0.5, 0.025, 0.09, (j - 1.5) * 0.04, 0.06 + j * 0.02, (j - 1.5) * 0.13).rotateY(0.5 * (j % 2 ? 1 : -1) + k).rotateZ(0.2 * (j % 2 ? -1 : 1)), j % 2 ? "#b07a4a" : "#8a5a3a");
  p.add(box(0.44, 0.22, 0.03, 0.18, 0.18, 0.28).rotateZ(0.5), "#ff5f6d");
  p.add(box(0.3, 0.06, 0.035, 0.18, 0.18, 0.28).rotateZ(0.5), "#ffffff");
}

export function buildBigScene(kind: BigKind, place: BigPlace): BigScene {
  const g = new THREE.Group();
  const mats: THREE.Material[] = [];
  const own = <M extends THREE.Material>(m: M): M => { mats.push(m); return m; };
  const body = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
  const low = gfxLow();
  const anchors: (THREE.Object3D | null)[] = [];
  const doneSet = new Set<number>();
  let age = 0, leaving = -1;
  // (Things that move each frame, by kind.)
  let tick: (dt: number, t: number) => void = () => {};
  const flashM = own(new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 }));
  flashM.userData.dynamic = true;
  const starM = own(new THREE.MeshStandardMaterial({ color: "#ffcf3a", emissive: 0xffb000, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.4 }));
  starM.userData.dynamic = true;
  const at = (x: number, y: number, z: number) => { const o = new THREE.Object3D(); o.position.set(x, y, z); g.add(o); return o; };

  if (kind === "festival") {
    // Along the front and the sides of the hall's square.
    const h = hallSpot(), p = new Parts();
    const spots: [number, number, number][] = [[-3.5, 3.3, 0], [3.5, 3.3, 0], [-3.6, 0.7, Math.PI / 2], [3.6, 0.7, -Math.PI / 2]];
    const stripes: [string, string][] = [["#ff5f6d", "#ffffff"], ["#2f9bff", "#ffffff"], ["#ffb13b", "#fff4c2"], ["#5ec26a", "#ffffff"]];
    const foods = [["#ffd23a", "#ff8a3b", "#ffd23a", "#ff8a3b", "#ffd23a"], ["#ff4f4f", "#ffe0a0", "#ff4f4f", "#ffe0a0", "#ff4f4f"], ["#8a5a3a", "#ffcf9a", "#8a5a3a", "#ffcf9a", "#8a5a3a"], ["#ff8ac0", "#bfe6ff", "#fff27a", "#ff8ac0", "#bfe6ff"]];
    spots.forEach(([dx, dz, r], k) => {
      stall(p, h.x + dx, h.z + dz, r, stripes[k], foods[k]);
      anchors.push(at(h.x + dx, GROUND + 1.55, h.z + dz));
    });
    // Bunting across the front of the square and down both sides, on tall poles.
    const poles: [number, number][] = [[-4.2, 4.2], [4.2, 4.2], [-4.2, -0.6], [4.2, -0.6]];
    for (const [px, pz] of poles) p.add(cyl(0.03, 0.035, 1.7, h.x + px, GROUND + 0.85, h.z + pz, 6), "#e8eaf0");
    bunting(p, [h.x - 4.2, h.z + 4.2], [h.x + 4.2, h.z + 4.2], GROUND + 1.68, low ? 10 : 18);
    bunting(p, [h.x - 4.2, h.z + 4.2], [h.x - 4.2, h.z - 0.6], GROUND + 1.68, low ? 6 : 10, 2);
    bunting(p, [h.x + 4.2, h.z + 4.2], [h.x + 4.2, h.z - 0.6], GROUND + 1.68, low ? 6 : 10, 4);
    // Balloons tied to the front poles.
    for (const sx of [-1, 1]) ["#ff5f6d", "#ffd23a", "#4f8bff"].forEach((c, j) => p.add(new THREE.SphereGeometry(0.11, 10, 8).scale(1, 1.2, 1).translate(h.x + sx * 4.2 + (j - 1) * 0.14, GROUND + 1.95 + (j % 2) * 0.12, h.z + 4.2), c));
    const m = p.mesh(body);
    if (m) g.add(m);
    // People browsing between the stalls (a gentle stroll back and forth).
    const browsers: { o: THREE.Object3D; x: number; z: number; ph: number; ax: number; az: number }[] = [];
    const n = low ? 3 : 7;
    for (let k = 0; k < n; k++) {
      const o = person(k, ["#ff6b6b", "#4dabf7", "#ffd43b", "#51cf66", "#f783ac"][k % 5], own);
      const side = k % 3, x = side === 0 ? -2.6 + (k / n) * 5.2 : side === 1 ? -2.9 : 2.9, z = side === 0 ? 3.0 : 0.4 + (k % 2) * 1.6;
      o.position.set(h.x + x, GROUND, h.z + z);
      g.add(o);
      browsers.push({ o, x: h.x + x, z: h.z + z, ph: k * 1.7, ax: side === 0 ? 0.5 : 0.08, az: side === 0 ? 0.08 : 0.5 });
    }
    tick = (_dt, t) => {
      for (const b of browsers) {
        const s = Math.sin(t * 0.35 + b.ph), c = Math.cos(t * 0.35 + b.ph);
        b.o.position.set(b.x + s * b.ax, GROUND + Math.abs(Math.sin(t * 6 + b.ph)) * 0.02, b.z + s * b.az);
        b.o.rotation.y = Math.atan2(c * b.ax, c * b.az);
      }
    };
  } else if (kind === "celebrity") {
    const b = place.biz[0] ?? { x: 0, z: 0, fx: 0, fz: 1, top: 1, y: 0 };
    const fx = b.fx, fz = b.fz, sx = fz, sz = -fx, y0 = b.y + GROUND;
    const P = (d: number, s = 0, y = 0) => new THREE.Vector3(b.x + fx * d + sx * s, y0 + y, b.z + fz * d + sz * s);
    const p = new Parts(), rot = Math.atan2(fx, fz);
    // The red carpet from the kerb to the door, with gold posts and a velvet rope.
    const c0 = 1.2, c1 = 3.1, mid = P((c0 + c1) / 2);
    p.add(new THREE.BoxGeometry(0.5, 0.015, c1 - c0).rotateY(rot).translate(mid.x, y0 + 0.01, mid.z), "#c8102e");
    p.add(new THREE.BoxGeometry(0.54, 0.008, c1 - c0 + 0.04).rotateY(rot).translate(mid.x, y0 + 0.004, mid.z), "#ffcf3a");
    for (let d = c0 + 0.1; d <= c1; d += 0.45) for (const s of [-0.34, 0.34]) {
      const q = P(d, s);
      p.add(cyl(0.018, 0.026, 0.26, q.x, y0 + 0.13, q.z, 6), "#ffcf3a");
      p.add(new THREE.SphereGeometry(0.028, 6, 5).translate(q.x, y0 + 0.27, q.z), "#ffcf3a");
    }
    for (const s of [-0.34, 0.34]) { const q = P((c0 + c1) / 2, s); p.add(new THREE.BoxGeometry(0.02, 0.02, c1 - c0 - 0.1).rotateY(rot).translate(q.x, y0 + 0.22, q.z), "#8a0a1e"); }
    // The limo at the kerb, along the street.
    const lp = new Parts();
    limo(lp);
    const lm = lp.mesh(body);
    if (lm) { const lq = P(3.65); lm.position.set(lq.x, y0, lq.z); lm.rotation.y = rot + Math.PI / 2; g.add(lm); }
    const cm = p.mesh(body);
    if (cm) g.add(cm);
    // The star: walking up the carpet, then waving at the door, under a spinning gold star.
    const star = new THREE.Group();
    const who = person(2, "#6a3cff", own);
    star.add(who);
    // (Sunglasses and a gold sash, so they read as the star.)
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.02).translate(0, 0.53, 0.09), own(new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.2 })));
    star.add(shades);
    const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0).scale(1, 1, 0.45), starM);
    halo.position.y = 0.95;
    star.add(halo);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 24).rotateX(-Math.PI / 2), own(new THREE.MeshBasicMaterial({ color: "#ffe27a", transparent: true, opacity: 0.8 })));
    ring.position.y = 0.02;
    star.add(ring);
    star.scale.setScalar(1.15);
    g.add(star);
    anchors.push(halo);
    // Photographers either side of the carpet, flashes popping.
    const flashes: THREE.Mesh[] = [];
    if (!low) for (const s of [-0.75, 0.75]) {
      const ph = person(s < 0 ? 5 : 7, "#2a2f3a", own), q = P(2.0, s);
      ph.position.copy(q);
      ph.rotation.y = Math.atan2(-sx * s, -sz * s);
      g.add(ph);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), flashM);
      f.position.set(q.x - sx * s * 0.15, q.y + 0.55, q.z - sz * s * 0.15);
      g.add(f);
      flashes.push(f);
    }
    const from = P(3.05), to = P(1.35);
    let flashT = 0, cheer = 0;
    tick = (dt, t) => {
      const walk = Math.min(1, age / 6), e = walk * walk * (3 - 2 * walk);
      star.position.lerpVectors(from, to, e);
      star.position.y = y0 + (walk < 1 ? Math.abs(Math.sin(t * 7)) * 0.03 : 0) + (cheer > 0 ? Math.abs(Math.sin(cheer * 10)) * 0.12 : 0);
      // (Walking toward the door, then turning round to wave at the crowd.)
      star.rotation.y = walk < 1 ? Math.atan2(-fx, -fz) : Math.atan2(fx, fz) + Math.sin(t * 2) * 0.4;
      halo.rotation.y = t * 3;
      halo.position.y = 0.95 + Math.sin(t * 3) * 0.04;
      cheer = Math.max(0, cheer - dt);
      flashT -= dt;
      if (flashT <= 0) { flashT = cheer > 0 ? 0.12 : 0.5 + Math.random() * 0.9; flashM.emissiveIntensity = 3; }
      else flashM.emissiveIntensity = Math.max(0, flashM.emissiveIntensity - dt * 18);
      for (const f of flashes) f.visible = flashM.emissiveIntensity > 0.2;
    };
    const baseDone = (): void => { cheer = 1.6; };
    (g.userData as { cheer?: () => void }).cheer = baseDone;
  } else if (kind === "storm") {
    // The damage, one group per roof (it goes when it's fixed).
    place.roofs.forEach((r, k) => {
      const p = new Parts();
      damage(p, k);
      const m = p.mesh(body);
      const dg = new THREE.Group();
      if (m) dg.add(m);
      dg.position.set(r.x, r.y + r.top + 0.02, r.z);
      dg.scale.setScalar(1.7);
      dg.rotation.y = k * 1.3;
      g.add(dg);
      // A fallen sign on the ground beside it.
      const sp = new Parts();
      sp.add(box(0.36, 0.03, 0.2, 0, 0.015, 0).rotateY(0.6), "#ffcf3a");
      sp.add(box(0.03, 0.02, 0.4, 0.1, 0.03, 0).rotateY(0.2), "#8a8f9e");
      const sm = sp.mesh(body);
      if (sm) { sm.position.set(r.x + 1.0, r.y + GROUND, r.z + 1.0); dg.userData.sign = sm; g.add(sm); }
      anchors.push(dg);
    });
    // Leaves tumbling in the wind round the damaged roofs while the storm blows.
    const n = low ? 14 : 30, cx = place.roofs.reduce((a, r) => a + r.x, 0) / Math.max(1, place.roofs.length), cz = place.roofs.reduce((a, r) => a + r.z, 0) / Math.max(1, place.roofs.length);
    const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.08), own(new THREE.MeshStandardMaterial({ color: "#7a9a3a", side: THREE.DoubleSide, roughness: 0.8 })), n);
    leaves.userData.dynamic = true;
    leaves.frustumCulled = false;
    const lc = new THREE.Color(), cols = ["#7a9a3a", "#c8a03a", "#a0c04a", "#d0703a"];
    for (let i = 0; i < n; i++) leaves.setColorAt(i, lc.set(cols[i % cols.length]));
    g.add(leaves);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    tick = (_dt, t) => {
      // (The wind dies down once the rain has passed.)
      const wind = Math.max(0, Math.min(1, (12 - age) / 2));
      leaves.visible = wind > 0;
      if (!leaves.visible) return;
      for (let i = 0; i < n; i++) {
        const u = ((t * 0.35 + i / n) % 1), r = 1.5 + (i % 5) * 0.9;
        pos.set(cx - 6 + u * 12, 0.6 + (i % 4) * 0.5 + Math.sin(t * 3 + i) * 0.3, cz + Math.sin(i * 2.3) * r + Math.cos(t + i) * 0.4);
        e.set(t * 5 + i, t * 3 + i * 0.7, t * 4);
        m4.compose(pos, q.setFromEuler(e), one.setScalar(wind));
        leaves.setMatrixAt(i, m4);
      }
      leaves.instanceMatrix.needsUpdate = true;
    };
  } else if (kind === "balloon") {
    // Drifting across the town, high over the rooftops, from the left to the right.
    const h = hallSpot(), p = new Parts(), bal = new THREE.Group();
    const cols = ["#ff5f6d", "#ffd23a", "#3fa9ff", "#5ee0a0", "#ff8ac0", "#ffffff"];
    // The envelope: twelve gores in turn, a little taller than wide, and a skirt under it.
    for (let i = 0; i < 12; i++) p.add(new THREE.SphereGeometry(1.0, 3, 14, (i / 12) * Math.PI * 2, (Math.PI * 2) / 12 + 0.01, 0, Math.PI * 0.78).scale(1, 1.18, 1).translate(0, 2.2, 0), cols[i % cols.length]);
    p.add(new THREE.CylinderGeometry(0.62, 0.34, 0.5, 12, 1, true).translate(0, 1.18, 0), "#ff5f6d");
    // Ropes and the wicker basket, with a gift box in it and sandbags on its sides.
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.add(cyl(0.01, 0.01, 0.75, sx * 0.24, 0.62, sz * 0.24, 3).rotateX(sz * -0.1).rotateZ(sx * 0.1), "#6a4a2a");
    p.add(box(0.5, 0.3, 0.5, 0, 0.1, 0), "#b07a4a");
    p.add(box(0.54, 0.05, 0.54, 0, 0.27, 0), "#8a5a3a");
    p.add(box(0.24, 0.2, 0.24, 0.06, 0.36, 0.02), "#ff4f8b");
    p.add(box(0.26, 0.05, 0.06, 0.06, 0.47, 0.02), "#ffd23a");
    p.add(box(0.06, 0.05, 0.26, 0.06, 0.47, 0.02), "#ffd23a");
    for (const sx of [-1, 1]) p.add(new THREE.SphereGeometry(0.07, 6, 5).scale(1, 1.3, 1).translate(sx * 0.3, 0.05, 0.1), "#c8a878");
    const m = p.mesh(body);
    if (m) bal.add(m);
    bal.scale.setScalar(1.3);
    g.add(bal);
    // (Its bubble over the top of the balloon, not over the basket: the balloon stays in view.)
    const tip = new THREE.Object3D();
    tip.position.set(0, 3.7, 0);
    bal.add(tip);
    anchors.push(tip);
    const from = new THREE.Vector3(h.x - 13, 5.2, h.z + 9), to = new THREE.Vector3(h.x + 9, 5.8, h.z - 7);
    tick = (_dt, t) => {
      const f = Math.min(1, age / 75);
      bal.position.lerpVectors(from, to, f);
      bal.position.y += Math.sin(t * 0.7) * 0.18;
      bal.rotation.y = t * 0.08;
      bal.rotation.z = Math.sin(t * 0.5) * 0.04;
    };
  } else if (kind === "circus") {
    // The big top on the hall's square, in front of the hall.
    const h = hallSpot(), p = new Parts(), cx = h.x, cz = h.z + 2.4, R = 1.9;
    // Striped walls, the cone roof (striped too), a pole on top with a flag.
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2, c = i % 2 ? "#ffffff" : "#e8344a";
      p.add(new THREE.CylinderGeometry(R, R, 0.9, 2, 1, true, a0, (Math.PI * 2) / 16 + 0.01).translate(cx, GROUND + 0.45, cz), c);
      p.add(new THREE.ConeGeometry(R + 0.12, 1.5, 2, 1, true, a0, (Math.PI * 2) / 16 + 0.01).translate(cx, GROUND + 1.65, cz), c);
    }
    p.add(new THREE.CylinderGeometry(R + 0.13, R + 0.13, 0.1, 32).translate(cx, GROUND + 0.92, cz), "#ffd23a");
    p.add(cyl(0.035, 0.035, 0.8, cx, GROUND + 2.6, cz, 6), "#e8eaf0");
    p.add(box(0.36, 0.2, 0.02, cx + 0.18, GROUND + 2.9, cz), "#3fa9ff");
    // The doorway, with its flaps tied back, toward the street.
    p.add(box(0.7, 0.75, 0.05, cx, GROUND + 0.38, cz + R - 0.02), "#2a1a3a");
    for (const sx of [-1, 1]) p.add(box(0.2, 0.8, 0.06, cx + sx * 0.45, GROUND + 0.4, cz + R + 0.02).rotateY(0), "#e8344a");
    // Little poles with pennants round it, and the ticket booth.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, px = cx + Math.cos(a) * (R + 0.7), pz = cz + Math.sin(a) * (R + 0.7);
      p.add(cyl(0.02, 0.02, 1.3, px, GROUND + 0.65, pz, 5), "#e8eaf0");
      p.add(new THREE.ConeGeometry(0.08, 0.26, 3).rotateZ(Math.PI / 2).translate(px + 0.13, GROUND + 1.22, pz), ["#ffd23a", "#3fa9ff", "#5ee0a0"][i % 3]);
    }
    const bx = cx + 2.6, bz = cz + 1.4;
    p.add(box(0.55, 0.6, 0.45, bx, GROUND + 0.3, bz), "#ffd23a");
    p.add(box(0.4, 0.25, 0.02, bx, GROUND + 0.42, bz + 0.23), "#2a1a3a");
    for (let j = 0; j < 4; j++) p.add(box(0.15, 0.04, 0.6, bx - 0.21 + j * 0.14, GROUND + 0.72, bz + 0.05).rotateX(0), j % 2 ? "#ffffff" : "#e8344a");
    const m = p.mesh(body);
    if (m) g.add(m);
    anchors.push(at(cx, GROUND + 3.2, cz));
    // A juggler in front of the door, three balls going round.
    const jug = person(4, "#7a5cff", own);
    jug.position.set(cx + 0.9, GROUND, cz + R + 0.6);
    g.add(jug);
    const balls: THREE.Mesh[] = [];
    if (!low) for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), own(new THREE.MeshStandardMaterial({ color: ["#ff5f6d", "#ffd23a", "#3fa9ff"][i], roughness: 0.4 }))); g.add(b); balls.push(b); }
    tick = (_dt, t) => {
      jug.position.y = GROUND + Math.abs(Math.sin(t * 4)) * 0.03;
      balls.forEach((b, i) => {
        const a = t * 4 + (i / 3) * Math.PI * 2;
        b.position.set(jug.position.x + Math.cos(a) * 0.16, GROUND + 0.85 + Math.sin(a) * 0.22, jug.position.z + 0.12);
      });
    };
  } else if (kind === "ufo") {
    // Over the business: hovering, wobbling, its rim lights chasing round, a beam to the roof.
    const b = place.biz[0] ?? { x: hallSpot().x, z: hallSpot().z, fx: 0, fz: 1, top: 2, y: 0 };
    const p = new Parts(), ufo = new THREE.Group();
    p.add(new THREE.SphereGeometry(1.0, 24, 8).scale(1, 0.22, 1), "#c8d0e4");
    p.add(new THREE.CylinderGeometry(1.02, 1.02, 0.06, 24).translate(0, 0, 0), "#8a96b8");
    p.add(new THREE.CylinderGeometry(0.4, 0.55, 0.12, 16).translate(0, -0.2, 0), "#7a86a8");
    const m = p.mesh(body);
    if (m) ufo.add(m);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), own(new THREE.MeshStandardMaterial({ color: "#9fe6ff", transparent: true, opacity: 0.65, roughness: 0.1, metalness: 0.2 })));
    dome.position.y = 0.12;
    ufo.add(dome);
    // (A little green pilot under the dome, waving.)
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), own(new THREE.MeshStandardMaterial({ color: "#7dff8a", roughness: 0.6 })));
    pilot.position.y = 0.26;
    ufo.add(pilot);
    const lightM = own(new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: 0xffe27a, emissiveIntensity: 1.5, roughness: 0.3 }));
    const lights: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), lightM);
      l.position.set(Math.cos(a) * 0.98, 0.02, Math.sin(a) * 0.98);
      ufo.add(l);
      lights.push(l);
    }
    const hoverY = b.y + b.top + 2.4;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, 1, 20, 1, true).translate(0, -0.5, 0), own(new THREE.MeshBasicMaterial({ color: "#bfffb0", transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })));
    beam.userData.dynamic = true;
    g.add(beam);
    ufo.scale.setScalar(1.1);
    g.add(ufo);
    anchors.push(ufo);
    tick = (_dt, t) => {
      // (It swoops in from high up, then hovers.)
      const f = Math.min(1, age / 3), e = 1 - (1 - f) * (1 - f);
      ufo.position.set(b.x + (1 - e) * 6, hoverY + (1 - e) * 8 + Math.sin(t * 1.6) * 0.12, b.z - (1 - e) * 6);
      ufo.rotation.y = t * 1.2;
      ufo.rotation.z = Math.sin(t * 1.1) * 0.06;
      lights.forEach((l, i) => { l.visible = (Math.floor(t * 8) + i) % 3 !== 0; });
      pilot.position.y = 0.26 + Math.abs(Math.sin(t * 3)) * 0.04;
      const bh = Math.max(0.1, ufo.position.y - (b.y + b.top + GROUND));
      beam.visible = f >= 1 && !doneSet.size;
      beam.position.set(b.x, ufo.position.y - 0.2, b.z);
      beam.scale.set(1, bh, 1);
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(t * 5) * 0.06;
    };
  } else {
    // The tour bus: in along the streets, then parked; its tourists walk off to the shops.
    const p = new Parts();
    coach(p);
    const bus = new THREE.Group();
    bus.scale.setScalar(1.25);
    const bm = p.mesh(body);
    if (bm) bus.add(bm);
    g.add(bus);
    const top = at(0, 0, 0);
    anchors.push(top);
    const route = place.route.length > 1 ? place.route : (() => {
      const b = place.biz[0] ?? { x: 0, z: 0, fx: 0, fz: 1, y: 0 };
      const s = new THREE.Vector3(b.x + b.fx * 3.6 - b.fz * 4, b.y + GROUND - 0.06, b.z + b.fz * 3.6 + b.fx * 4);
      return [s, new THREE.Vector3(b.x + b.fx * 3.6, b.y + GROUND - 0.06, b.z + b.fz * 3.6)];
    })();
    const lens = [0];
    for (let i = 1; i < route.length; i++) lens.push(lens[i - 1] + route[i].distanceTo(route[i - 1]));
    const total = lens[lens.length - 1] || 1;
    const along = (d: number, out: THREE.Vector3, dir: THREE.Vector3) => {
      let i = 1;
      while (i < route.length - 1 && lens[i] < d) i++;
      const a = route[i - 1], b = route[i], f = Math.max(0, Math.min(1, (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1])));
      out.lerpVectors(a, b, f);
      dir.subVectors(b, a).normalize();
    };
    const stop = route[route.length - 1].clone(), dir = new THREE.Vector3(), endDir = new THREE.Vector3();
    along(total, stop, endDir);
    // Tourists: two to each shop, with sun hats and cameras.
    const tourists: { o: THREE.Object3D; to: THREE.Vector3; ph: number }[] = [];
    const per = low ? 1 : 2;
    place.biz.forEach((b, s) => {
      for (let j = 0; j < per; j++) {
        const o = person(s * 2 + j + 3, ["#ff8a3b", "#3ad0e8", "#ffd23a"][s % 3], own);
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12).translate(0, 0.63, 0), own(new THREE.MeshStandardMaterial({ color: ["#fff4c2", "#ff8ac0", "#bfe6ff"][j % 3], roughness: 0.8 })));
        o.add(hat);
        o.visible = false;
        g.add(o);
        tourists.push({ o, to: new THREE.Vector3(b.x + b.fx * (1.3 + j * 0.25) + b.fz * (j - 0.5) * 0.3, b.y + GROUND, b.z + b.fz * (1.3 + j * 0.25) - b.fx * (j - 0.5) * 0.3), ph: s + j * 0.4 });
      }
    });
    const DRIVE = 7, WALK0 = 7.6, WALK = 9;
    const busPos = new THREE.Vector3();
    tick = (dt, t) => {
      if (leaving < 0) {
        const f = Math.min(1, age / DRIVE), e = 1 - (1 - f) * (1 - f);
        along(e * total, busPos, dir);
      } else {
        // (Driving off along the street it came in on.)
        busPos.copy(stop).addScaledVector(endDir, (leaving * leaving) * 1.6);
        dir.copy(endDir);
      }
      bus.position.copy(busPos);
      bus.position.y += Math.abs(Math.sin(t * 9)) * 0.008;
      bus.rotation.y = Math.atan2(dir.x, dir.z);
      top.position.set(busPos.x, busPos.y + 0.95, busPos.z);
      for (const tr of tourists) {
        const w = (age - WALK0 - tr.ph * 0.4) / WALK;
        tr.o.visible = w > 0 && w < 1;
        if (!tr.o.visible) continue;
        tr.o.position.lerpVectors(stop, tr.to, w);
        tr.o.position.y = tr.to.y + Math.abs(Math.sin(t * 7 + tr.ph)) * 0.025;
        tr.o.rotation.y = Math.atan2(tr.to.x - stop.x, tr.to.z - stop.z);
      }
      void dt;
    };
  }

  return {
    group: g,
    update(dt, t) {
      age += dt;
      tick(dt, t);
      if (leaving >= 0) {
        leaving += dt;
        // (The bus drives off, the balloon and the UFO fly away up, everything else packs away
        // into the ground.)
        if (kind === "balloon" || kind === "ufo") g.position.y = leaving * leaving * (kind === "ufo" ? 14 : 4);
        else if (kind !== "bus") g.position.y = -leaving * leaving * 2.2;
        return leaving < (kind === "bus" || kind === "balloon" ? 3 : kind === "ufo" ? 1.6 : 1.0);
      }
      return true;
    },
    anchor(k, out) {
      const o = anchors[k];
      if (!o || doneSet.has(k) || leaving >= 0) return false;
      o.getWorldPosition(out);
      // (World space includes the town's own place: the caller wants town space.)
      if (g.parent) g.parent.worldToLocal(out);
      return true;
    },
    focus(out) {
      if (leaving >= 0) return false;
      if (kind === "festival") { const h = hallSpot(); out.set(h.x, GROUND, h.z + 2.0); return true; }
      if (kind === "circus") { const h = hallSpot(); out.set(h.x, GROUND, h.z + 3.0); return true; }
      const live = anchors.filter((o, k): o is THREE.Object3D => !!o && (kind !== "storm" || !doneSet.has(k)));
      if (!live.length) return false;
      const v = new THREE.Vector3();
      out.set(0, 0, 0);
      for (const o of live) { o.getWorldPosition(v); if (g.parent) g.parent.worldToLocal(v); out.add(v); }
      out.multiplyScalar(1 / live.length);
      return true;
    },
    done(k) {
      if (doneSet.has(k)) return;
      doneSet.add(k);
      if (kind === "storm") { const dg = anchors[k]; if (dg) { dg.visible = false; const s = dg.userData.sign as THREE.Object3D | undefined; if (s) s.visible = false; } }
      if (kind === "celebrity") (g.userData as { cheer?: () => void }).cheer?.();
      // (The rare visitors leave once their gift is taken: the caller ends the event.)
    },
    leave() { if (leaving < 0) leaving = 0; },
    dispose() {
      g.traverse(o => {
        const m = o as THREE.Mesh;
        // (Kit people share their geometry and materials with the model cache: left alone.)
        if (m.isMesh && (m.material === body || mats.includes(m.material as THREE.Material) || m.material === flashM)) m.geometry?.dispose();
      });
      mats.forEach(m => m.dispose());
      g.removeFromParent();
    },
  };
}
