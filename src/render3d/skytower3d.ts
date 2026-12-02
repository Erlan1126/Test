// The Rainbow Tower on its block in the Arts Quarter (logic/skytower.ts): a glass tower that
// goes up a floor at a time over each stage (about a day), every stage a setback with a
// coloured band; while it's going up, the top floor is bare steel with scaffolding, and a
// tower crane beside it swings its jib and lifts a load. Finished: a crown, a spire and a
// blinking beacon. Lot-local (front toward +z, the lot 4.4 across).
import * as THREE from "three";

export interface TowerKit {
  /** A shared material of this colour (roughness, metalness). */
  c: (color: string, rough?: number, metal?: number) => THREE.Material;
  /** The town's lit windows (they glow at night). */
  glass: THREE.Material;
  /** A glowing lamp (lit at night). */
  lamp: THREE.Material;
}

/** The pretend town rank the camera visits the tower by (bizcity landmarks; renderer3d visitLandmark). */
export const TOWER_LANDMARK = 60;
/** How tall one floor stands. */
export const TOWER_FLOOR_H = 0.42;
/** The bands between the stages, in order. */
const BANDS = ["#ff7eb6", "#3fd1ff", "#ffc23a", "#7dff8a"];

/** Builds the tower into `G`: `floors` built so far, `building` (a stage going up now: the
 *  crane and scaffolding), `done` (all finished: the crown and spire). `perStage`: the floors
 *  in a stage. Returns how tall it stands and a function moving the crane (null when none). */
export function buildSkyTower(G: THREE.Group, floors: number, building: boolean, done: boolean, perStage: number, k: TowerKit): { top: number; tick: ((t: number) => void) | null } {
  const T = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(geo, m); G.add(mesh); return mesh; };
  const steel = k.c("#4a5060", 0.45, 0.6), frame = k.c("#e8eef5", 0.4, 0.3), dark = k.c("#2b3040", 0.5, 0.3);
  const yellow = k.c("#ffc21a", 0.5, 0.2), concrete = k.c("#c9c4ba", 0.85);
  // The plaza and the lobby: a stone podium with a glass front.
  T(new THREE.BoxGeometry(4.2, 0.08, 4.2).translate(0, 0.04, 0), concrete);
  T(new THREE.BoxGeometry(3.2, 0.5, 3.2).translate(0, 0.33, 0), k.c("#e9e2d4", 0.7));
  T(new THREE.BoxGeometry(2.2, 0.36, 0.04).translate(0, 0.32, 1.61), k.glass);
  let y = 0.58;
  // The floors: glass with white mullions, set back a little at each stage.
  const widthAt = (f: number) => 2.4 - Math.floor(f / perStage) * 0.28;
  for (let f = 0; f < floors; f++) {
    const w = widthAt(f);
    T(new THREE.BoxGeometry(w, TOWER_FLOOR_H - 0.06, w).translate(0, y + (TOWER_FLOOR_H - 0.06) / 2, 0), k.glass);
    T(new THREE.BoxGeometry(w + 0.06, 0.06, w + 0.06).translate(0, y + TOWER_FLOOR_H - 0.03, 0), (f + 1) % perStage === 0 ? k.c(BANDS[Math.floor(f / perStage) % BANDS.length], 0.5) : frame);
    // (Mullions on the corners.)
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) T(new THREE.BoxGeometry(0.06, TOWER_FLOOR_H, 0.06).translate(sx * w / 2, y + TOWER_FLOOR_H / 2, sz * w / 2), frame);
    y += TOWER_FLOOR_H;
  }
  let tick: ((t: number) => void) | null = null;
  if (building) {
    // The floor going up: bare steel columns and beams, scaffolding boards and a safety net.
    const w = widthAt(floors);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) T(new THREE.BoxGeometry(0.07, TOWER_FLOOR_H, 0.07).translate(sx * w / 2, y + TOWER_FLOOR_H / 2, sz * w / 2), steel);
    for (const sz of [-1, 1]) T(new THREE.BoxGeometry(w, 0.06, 0.06).translate(0, y + TOWER_FLOOR_H, sz * w / 2), steel);
    for (const sx of [-1, 1]) T(new THREE.BoxGeometry(0.06, 0.06, w).translate(sx * w / 2, y + TOWER_FLOOR_H, 0), steel);
    T(new THREE.BoxGeometry(w * 0.96, 0.05, w * 0.96).translate(0, y + 0.02, 0), concrete);
    T(new THREE.BoxGeometry(w + 0.3, TOWER_FLOOR_H * 1.6, 0.03).translate(0, y + TOWER_FLOOR_H * 0.3, w / 2 + 0.16), k.c("#3fa86a", 0.9));
    for (let j = 0; j < 3; j++) T(new THREE.BoxGeometry(w + 0.3, 0.03, 0.25).translate(0, y - 0.3 - j * 0.35, w / 2 + 0.16), k.c("#c8a060", 0.85));
    // The tower crane: a lattice mast beside the tower, up past the top, a jib that turns.
    const mx = 1.75, mz = -1.75, mastH = y + 1.6;
    T(new THREE.BoxGeometry(0.6, 0.1, 0.6).translate(mx, 0.13, mz), concrete);
    T(new THREE.BoxGeometry(0.22, mastH, 0.22).translate(mx, mastH / 2 + 0.1, mz), yellow);
    for (let h = 0.5; h < mastH; h += 0.5) T(new THREE.BoxGeometry(0.26, 0.04, 0.26).translate(mx, h, mz), dark);
    const jib = new THREE.Group();
    jib.position.set(mx, mastH + 0.1, mz);
    jib.userData.dynamic = true;
    G.add(jib);
    const J = (geo: THREE.BufferGeometry, m: THREE.Material) => { jib.add(new THREE.Mesh(geo, m)); };
    J(new THREE.BoxGeometry(0.3, 0.28, 0.34).translate(0, 0.14, 0), k.c("#ffffff", 0.5));
    J(new THREE.BoxGeometry(3.4, 0.12, 0.14).translate(-1.2, 0.34, 0), yellow);
    J(new THREE.BoxGeometry(0.9, 0.12, 0.14).translate(0.75, 0.34, 0), yellow);
    J(new THREE.BoxGeometry(0.36, 0.3, 0.3).translate(1.05, 0.2, 0), concrete);
    J(new THREE.ConeGeometry(0.08, 0.5, 4).translate(0, 0.65, 0), yellow);
    // The hook and its load: a bundle of steel on a cable, going up and down.
    const hook = new THREE.Group();
    hook.position.set(-2.4, 0.3, 0);
    jib.add(hook);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, -0.5, 0), dark);
    hook.add(cable);
    const load = new THREE.Group();
    for (let j = 0; j < 3; j++) load.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.08).translate(0, j * 0.07, (j - 1) * 0.09), k.c(j % 2 ? "#d0573a" : "#b84a30", 0.6, 0.3)));
    hook.add(load);
    // (A red light on the jib's tip, for the night.)
    J(new THREE.SphereGeometry(0.06, 8, 6).translate(-2.85, 0.45, 0), k.lamp);
    const drop0 = 0.6, drop1 = Math.max(0.8, mastH - y - 0.2);
    tick = t => {
      jib.rotation.y = Math.sin(t * 0.18) * 1.1 + 0.6;
      const d = drop0 + (drop1 - drop0) * (0.5 + 0.5 * Math.sin(t * 0.4));
      cable.scale.y = d;
      load.position.y = -d - 0.05;
    };
    return { top: mastH + 0.7, tick };
  }
  if (done) {
    // Topped out: a crown of glass fins, a spire and a beacon that blinks.
    const w = widthAt(Math.max(0, floors - 1));
    T(new THREE.BoxGeometry(w * 0.8, 0.5, w * 0.8).translate(0, y + 0.25, 0), frame);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      T(new THREE.BoxGeometry(0.05, 0.7, 0.28).rotateY(a).translate(Math.cos(a) * w * 0.38, y + 0.85, Math.sin(a) * w * 0.38), k.glass);
    }
    T(new THREE.CylinderGeometry(0.03, 0.12, 2.0, 8).translate(0, y + 1.5, 0), k.c("#d8dde6", 0.3, 0.8));
    T(new THREE.SphereGeometry(0.1, 10, 8).translate(0, y + 2.55, 0), k.c("#8a2030", 0.4));
    // (The light itself: a lamp that blinks on and off.)
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8).translate(0, y + 2.55, 0), k.lamp);
    beacon.userData.dynamic = true;
    G.add(beacon);
    tick = t => { beacon.visible = Math.sin(t * 3) > 0.2; };
    return { top: y + 2.8, tick };
  }
  return { top: y + 0.3, tick: null };
}
