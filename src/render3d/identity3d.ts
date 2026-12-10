// The town's identity, as the town shows it (logic/identity.ts): flags in the town's colours
// round the City Hall square, a welcome arch with bunting over its front walk, a landmark of
// its own on the square (a Ferris wheel for a Tourist Town, a windmill for a Cozy Village, a
// glass spire for a Tech City), pennants on the lots' street corners, and the shops' colours.
// A few boxes and cylinders in shared materials, merged with the rest: cheap.
import * as THREE from "three";
import type { IdentityId, IdentityLook } from "../logic/identity";

type Add = (geo: THREE.BufferGeometry, m: THREE.Material) => void;
type Mat = (color: string, rough?: number, metal?: number) => THREE.Material;

/** The other direction's colours, for a specialty that mixes one in. */
const MIX_COLORS: Record<IdentityId, [string, string]> = { tourist: ["#ff6b5a", "#ffc83a"], cozy: ["#3fae5a", "#ffd25a"], tech: ["#2f7bff", "#35d6c8"] };

/** A flag pole with its flag (x, z on the ground at y0). */
function flag(add: Add, c: Mat, x: number, y0: number, z: number, h: number, color: string, turn = 0): void {
  add(new THREE.CylinderGeometry(0.03, 0.04, h, 6).translate(x, y0 + h / 2, z), c("#e8eaf0", 0.4, 0.4));
  add(new THREE.SphereGeometry(0.06, 6, 4).translate(x, y0 + h + 0.03, z), c("#ffd23a", 0.4, 0.5));
  const f = new THREE.BoxGeometry(0.55, 0.34, 0.025).translate(0.3, 0, 0).rotateY(turn).translate(x, y0 + h - 0.22, z);
  add(f, c(color, 0.75));
}

/** The square's own landmark, standing on the ground at (x, z). Returns its height. */
function landmark(add: Add, c: Mat, id: IdentityId, x: number, y0: number, z: number, col: [string, string, string]): number {
  const [a, b] = col;
  if (id === "tourist") {
    // A little Ferris wheel: legs, a rim, spokes, cabins.
    const r = 0.95, cy = y0 + r + 0.35, white = c("#ffffff", 0.5);
    for (const sx of [-1, 1]) for (const sz of [-0.18, 0.18]) add(new THREE.CylinderGeometry(0.035, 0.05, cy - y0, 6).rotateZ(sx * 0.35).translate(x + sx * 0.2, y0 + (cy - y0) / 2, z + sz), white);
    add(new THREE.TorusGeometry(r, 0.045, 6, 28).translate(x, cy, z + 0.1), c(a, 0.5));
    add(new THREE.TorusGeometry(r, 0.045, 6, 28).translate(x, cy, z - 0.1), c(a, 0.5));
    for (let k = 0; k < 8; k++) {
      const an = (k / 8) * Math.PI * 2, px = x + Math.cos(an) * r, py = cy + Math.sin(an) * r;
      add(new THREE.BoxGeometry(r, 0.03, 0.03).rotateZ(an).translate(x + Math.cos(an) * r / 2, cy + Math.sin(an) * r / 2, z), white);
      add(new THREE.BoxGeometry(0.2, 0.18, 0.24).translate(px, py - 0.12, z), c(k % 2 ? b : a, 0.6));
    }
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 8).rotateX(Math.PI / 2).translate(x, cy, z), c(b, 0.5));
    return cy + r + 0.1 - y0;
  }
  if (id === "cozy") {
    // A windmill: a white tower, a roof in the town's green, four sails.
    add(new THREE.CylinderGeometry(0.32, 0.5, 1.6, 10).translate(x, y0 + 0.8, z), c("#fbf6ea", 0.8));
    add(new THREE.ConeGeometry(0.42, 0.5, 10).translate(x, y0 + 1.85, z), c(a, 0.7));
    add(new THREE.BoxGeometry(0.22, 0.32, 0.05).translate(x, y0 + 0.16, z + 0.48), c("#8a5a3a", 0.7));
    const hub = new THREE.Vector3(x, y0 + 1.45, z + 0.42);
    for (let k = 0; k < 4; k++) {
      const an = (k / 4) * Math.PI * 2 + 0.4;
      add(new THREE.BoxGeometry(0.16, 0.85, 0.02).translate(0, 0.48, 0).rotateZ(an).translate(hub.x, hub.y, hub.z), c(k % 2 ? b : "#ffffff", 0.7));
    }
    add(new THREE.SphereGeometry(0.07, 8, 6).translate(hub.x, hub.y, hub.z + 0.02), c(b, 0.5));
    // Flower beds at its foot.
    for (let k = 0; k < 7; k++) { const an = (k / 7) * Math.PI * 2; add(new THREE.SphereGeometry(0.08, 6, 4).translate(x + Math.cos(an) * 0.62, y0 + 0.08, z + Math.sin(an) * 0.62), c(k % 2 ? b : "#ff7aa8", 0.8)); }
    return 2.3;
  }
  // A glass spire with a glowing ring and an antenna.
  add(new THREE.CylinderGeometry(0.55, 0.62, 0.16, 8).translate(x, y0 + 0.08, z), c("#cfd8e6", 0.5, 0.2));
  add(new THREE.CylinderGeometry(0.12, 0.36, 2.4, 4).rotateY(Math.PI / 4).translate(x, y0 + 1.36, z), c("#9fd4ff", 0.08, 0.6));
  add(new THREE.TorusGeometry(0.3, 0.05, 6, 20).rotateX(Math.PI / 2).translate(x, y0 + 1.1, z), c(b, 0.3, 0.2));
  add(new THREE.TorusGeometry(0.22, 0.04, 6, 20).rotateX(Math.PI / 2).translate(x, y0 + 1.8, z), c(a, 0.4, 0.3));
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4).translate(x, y0 + 2.85, z), c("#e8eaf0", 0.4, 0.5));
  add(new THREE.SphereGeometry(0.06, 6, 4).translate(x, y0 + 3.18, z), c(b, 0.4));
  return 3.2;
}

/** Dresses the City Hall square (in the hall's own space: its front faces +z, the square
 *  reaches about `half` from its middle; `D`: the building's depth). */
export function identitySquare(H: THREE.Group, look: IdentityLook, c: Mat, D: number, half = 4.0, y0 = 0.08): void {
  const add: Add = (geo, m) => { H.add(new THREE.Mesh(geo, m)); };
  const [a, b] = look.colors;
  const mix = look.mix ? MIX_COLORS[look.mix] : null;
  // Flags round the square: its corners and its front, the town's colours in turn (and the
  // mixed-in style's on the back corners).
  const spots: [number, number, string][] = [
    [-half, half, a], [half, half, b], [-1.7, half, b], [1.7, half, a], [-half, -half, mix ? mix[0] : a], [half, -half, mix ? mix[1] : b],
  ];
  for (const [x, z, col] of spots) flag(add, c, x, y0, z, 1.7, col, x < 0 ? Math.PI : 0);
  // A welcome arch over the front walk, with bunting.
  const az = Math.max(D / 2 + 0.9, half - 0.15), aw = 0.9;
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.06, 0.07, 1.55, 8).translate(sx * aw, y0 + 0.78, az), c(b, 0.6));
  add(new THREE.BoxGeometry(aw * 2 + 0.3, 0.26, 0.1).translate(0, y0 + 1.6, az), c(a, 0.6));
  for (let k = 0; k < 7; k++) {
    const x = -aw + 0.12 + k * ((aw * 2 - 0.24) / 6);
    add(new THREE.ConeGeometry(0.07, 0.16, 3).rotateX(Math.PI).translate(x, y0 + 1.36, az), c(k % 2 ? b : a, 0.7));
  }
  // The square's own landmark, on a back corner beside the hall (clear of the steps, the
  // season's piece and the night market, and in view from the town's camera).
  landmark(add, c, look.id, half - 1.5, y0, -(half - 1.5), look.colors);
}

/** A lot's street-corner pennant in the town's colours (in the lot's own space). */
export function identityLotFlag(add: Add, c: Mat, look: IdentityLook, h: number): void {
  const col = h % 2 ? look.colors[0] : look.colors[1];
  add(new THREE.CylinderGeometry(0.025, 0.035, 1.5, 5).translate(-2.3, 0.75, 2.3), c("#e8eaf0", 0.4, 0.4));
  add(new THREE.BoxGeometry(0.03, 0.42, 0.26).translate(-2.3, 1.25, 2.13), c(col, 0.75));
}

/** The shops' colours on the lots (main, darker), by the town's identity; null for the usual. */
export function identityShopColors(look: IdentityLook | null | undefined, h: number): [string, string] | null {
  if (!look) return null;
  const [a, b] = look.colors;
  const dark = (hex: string) => `#${new THREE.Color(hex).multiplyScalar(0.78).getHexString()}`;
  return h % 2 ? [a, dark(a)] : [b, dark(b)];
}
