// Life in the sky around a growing tower: now and then something passes behind the top
// floors. Low down it's a flock of birds, higher up a hot-air balloon, and above the clouds
// a little plane with blinking lights; at twilight a drift of glowing sky lanterns, and up
// among the stars a comet streaking past. It keeps the sky from feeling empty on a tall tower,
// stays behind the tower (never between you and the sliding floor) and costs a few meshes.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FH } from "./geom";

export type SkyKind = "birds" | "balloon" | "plane" | "lanterns" | "comet";

/** What passes by at this height (in floors); r is a random number from 0 to 1. */
export function skyKind(level: number, r: number): SkyKind {
  if (level < 22) return "birds";
  if (level < 55) return r < 0.6 ? "balloon" : "birds";
  // Twilight (from floor 62) and the Starfield (from 90): see data/layers.ts.
  if (level >= 90) return r < 0.6 ? "comet" : r < 0.8 ? "lanterns" : "plane";
  if (level >= 62) return r < 0.5 ? "lanterns" : r < 0.8 ? "plane" : "balloon";
  return r < 0.65 ? "plane" : "balloon";
}

/** Seconds between two passers-by (the first one comes a little sooner). */
export const SKY_GAP: [number, number] = [8, 15];
/** How far behind the tower they pass, in world units (along the view's depth). */
const BEHIND = 5;
/** How far to either side they start and end, in world units along the screen's width. */
const SPAN = 46;
const SPEED: Record<SkyKind, number> = { birds: 6.5, balloon: 2.6, plane: 13, lanterns: 2.2, comet: 30 };
const FLOCK = 7;
const LANTERNS = 9;

// The screen's horizontal direction in the straight isometric view.
const HX = Math.SQRT1_2, HZ = -Math.SQRT1_2;

interface Passer { kind: SkyKind; u: number; dir: 1 | -1; y: number; age: number }

export class SkyLife {
  readonly group = new THREE.Group();
  private wait = 5;
  private now: Passer | null = null;
  private readonly birds: THREE.InstancedMesh;
  private readonly balloon = new THREE.Group();
  private readonly balloonMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  private readonly plane = new THREE.Group();
  private readonly lights: { m: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
  private readonly lanterns: THREE.InstancedMesh;
  private readonly lanternMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });
  private readonly comet = new THREE.Group();
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();

  constructor(private readonly random: () => number = Math.random) {
    // Birds: two wings in a shallow V, flapped by squashing them up and down.
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute([-0.9, 0.2, -0.25, 0, 0, 0.18, 0, 0, -0.18, 0.9, 0.2, -0.25, 0, 0, -0.18, 0, 0, 0.18], 3));
    wing.computeVertexNormals();
    // Gulls: white wings with dark tips, so they stand out against the island's grass and
    // trees on the first floors as well as against the sky higher up.
    const tip = [0.16, 0.17, 0.22], mid = [1, 1, 1];
    wing.setAttribute("color", new THREE.Float32BufferAttribute([...tip, ...mid, ...mid, ...tip, ...mid, ...mid], 3));
    this.birds = new THREE.InstancedMesh(wing, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, emissive: 0x30343c }), FLOCK);
    this.birds.frustumCulled = false;

    // A striped hot-air balloon with its basket.
    const env = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12).scale(1, 1.18, 1), this.balloonMat);
    const band = new THREE.Mesh(new THREE.SphereGeometry(2.13, 16, 4, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16).scale(1, 1.18, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }));
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8).translate(0, -3.4, 0), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 }));
    const ropes = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 1.2, 4, 1, true).translate(0, -2.6, 0), new THREE.MeshStandardMaterial({ color: 0x5c4a3a, wireframe: true }));
    this.balloon.add(env, band, basket, ropes);

    // A small propeller plane, built along +x, with a red and a green light on its wings.
    const white = new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.4, metalness: 0.2 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.4 });
    this.plane.add(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 3.2, 4, 10).rotateZ(Math.PI / 2), white),
      new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 5.2).translate(0.3, 0, 0), trim),
      new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.9).translate(-1.9, 0.1, 0), trim),
      new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.1).translate(-1.95, 0.5, 0), trim),
    );
    for (const [z, color] of [[2.6, 0xff4d4d], [-2.6, 0x51ff7a]] as const) {
      const m = new THREE.MeshBasicMaterial({ color });
      this.lights.push({ m, base: new THREE.Color(color) });
      this.plane.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4).translate(0.3, 0, z), m));
    }

    // Sky lanterns: little glowing paper lanterns, a warm orange that brightens at dusk.
    this.lanterns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.26, 0.62, 8), this.lanternMat, LANTERNS);
    this.lanterns.frustumCulled = false;

    // A comet: a bright head and a long fading tail pointing back along its path (+x ahead).
    const tail = new THREE.ConeGeometry(0.55, 9, 12, 1, true).rotateZ(Math.PI / 2).translate(-4.5, 0, 0);
    this.comet.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })),
      new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })),
      new THREE.Mesh(tail, new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    );

    for (const o of [this.birds, this.balloon, this.plane, this.lanterns, this.comet]) { o.visible = false; this.group.add(o); }
  }

  /** The current passer-by, if any (for tests and the debug panel). */
  get passing(): SkyKind | null { return this.now?.kind ?? null; }

  /** Something passes soon: a landmark was just passed and the sky celebrates. */
  soon(): void { if (!this.now) this.wait = Math.min(this.wait, 0.4); }

  /** Moves things along. `level` is the tower's height in floors; nothing new comes while
   *  `active` is false (not building, or the smooth graphics mode). */
  update(dt: number, time: number, level: number, active: boolean, night: number): void {
    if (!this.now) {
      this.birds.visible = this.balloon.visible = this.plane.visible = this.lanterns.visible = this.comet.visible = false;
      if (!active || level < 3) return;
      this.wait -= dt;
      if (this.wait > 0) return;
      this.wait = SKY_GAP[0] + this.random() * (SKY_GAP[1] - SKY_GAP[0]);
      const dir = this.random() < 0.5 ? 1 : -1;
      // Just above the top floor; being behind the tower lifts it a few more floors on screen.
      this.now = { kind: skyKind(level, this.random()), u: -dir * SPAN, dir, y: (level + 1.5 + this.random() * 2) * FH, age: 0 };
    }
    const n = this.now;
    n.age += dt;
    n.u += n.dir * SPEED[n.kind] * dt;
    // Once it's off the other side (or you stopped building and it's had its moment), it's gone.
    if (Math.abs(n.u) > SPAN || (!active && n.age > 30)) { this.now = null; this.update(0, time, level, false, night); return; }
    // Behind the tower along the view's depth (which also lifts it a few floors on screen,
    // clear of the sliding floor). Not lowered to match: low down that would sink it into
    // the island behind the tower.
    const x = n.u * HX - BEHIND, z = n.u * HZ - BEHIND, y = n.y;
    const face = n.dir > 0 ? Math.PI / 4 : Math.PI / 4 + Math.PI;
    this.birds.visible = n.kind === "birds";
    this.plane.visible = n.kind === "plane";
    this.lanterns.visible = n.kind === "lanterns";
    this.comet.visible = n.kind === "comet";
    if (n.kind !== "balloon") this.balloon.visible = false;
    if (n.kind === "birds") {
      for (let i = 0; i < FLOCK; i++) {
        // A loose V on screen: the leader in front, the others trailing above and below.
        const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        const back = -row * 1.5 * n.dir, out = row * 1.2 * side;
        const flap = Math.sin(time * 11 + i * 0.9);
        this.q.setFromAxisAngle(this.p.set(0, 1, 0), face - Math.PI / 2);
        this.m4.compose(
          this.p.set(x + back * HX, y + out * 0.55 + Math.sin(time * 1.3 + i) * 0.3 + flap * 0.08, z + back * HZ),
          this.q, this.sc.set(1.35, flap * 1.35, 1.35),
        );
        this.birds.setMatrixAt(i, this.m4);
      }
      this.birds.instanceMatrix.needsUpdate = true;
    } else if (n.kind === "balloon") {
      if (!this.balloon.visible) this.balloonMat.color.setHSL(this.random(), 0.75, 0.6);
      this.balloon.visible = true;
      this.balloon.position.set(x, y + Math.sin(time * 0.7) * 0.6, z);
    } else if (n.kind === "lanterns") {
      // A loose drift, each lantern rising and swaying on its own, flickering softly.
      for (let i = 0; i < LANTERNS; i++) {
        const back = (i - LANTERNS / 2) * 1.6 * n.dir, up = ((i * 7) % 5) * 0.9 + Math.sin(time * 0.6 + i * 1.7) * 0.5 + n.age * 0.12;
        this.p.set(x + back * HX + Math.sin(time * 0.8 + i) * 0.3, y + up - 1.5, z + back * HZ);
        this.m4.compose(this.p, this.q.identity(), this.sc.setScalar(1.5 + ((i * 5) % 3) * 0.25));
        this.lanterns.setMatrixAt(i, this.m4);
      }
      this.lanterns.instanceMatrix.needsUpdate = true;
      this.lanternMat.color.setRGB(1, 0.62 + Math.sin(time * 9) * 0.04, 0.3).multiplyScalar(0.85 + night * 0.25);
    } else if (n.kind === "comet") {
      // Streaking across and a little downwards, tail trailing behind.
      this.comet.position.set(x, y + 4 - (n.u * n.dir + SPAN) * 0.06, z);
      this.comet.rotation.set(0, face, -0.06);
    } else {
      this.plane.position.set(x, y + Math.sin(time * 1.1) * 0.25, z);
      this.plane.rotation.set(Math.sin(time * 0.9) * 0.08, face, 0);
      // The wing lights blink, brighter in the dark.
      const on = Math.sin(time * 6) > 0.4 ? 1 : 0.2 + night * 0.15;
      for (const l of this.lights) l.m.color.copy(l.base).multiplyScalar(on);
    }
  }
}

// ---- Over the town: hot-air balloons drifting slowly across (from City Hall 4) ----

/** How many balloons drift over a town at this City Hall level (none in low graphics). */
export function townBalloons(hall: number, low: boolean): number {
  if (low) return 0;
  return hall >= 7 ? 2 : hall >= 4 ? 1 : 0;
}

const BALLOON_COLS: [string, string][] = [["#e8604c", "#f6e7c8"], ["#5cb87a", "#f2b23a"], ["#8d6fd8", "#f6e7c8"]];

/** Adds the town's balloons (each one mesh, painted in vertex colours: one draw each).
 *  `cx`, `cz` and `r` are the town's middle and size. Returns the per-frame update. */
export function addTownBalloons(parent: THREE.Object3D, cx: number, cz: number, r: number, n: number): (t: number, still: boolean) => void {
  if (n <= 0) return () => {};
  const paint = (geo: THREE.BufferGeometry, c: string) => {
    const g = geo.index ? geo.toNonIndexed() : geo, cnt = g.attributes.position.count, cc = new THREE.Color(c), arr = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { arr[i * 3] = cc.r; arr[i * 3 + 1] = cc.g; arr[i * 3 + 2] = cc.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    if (g.attributes.uv) g.deleteAttribute("uv");
    return g;
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const list = Array.from({ length: n }, (_, k) => {
    const [a, b] = BALLOON_COLS[k % BALLOON_COLS.length];
    // Gores in two colours (an envelope cut into wedges), a skirt, ropes and a wicker basket.
    const parts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 8; s++) parts.push(paint(new THREE.SphereGeometry(0.9, 3, 10, (s / 8) * Math.PI * 2, Math.PI / 4).scale(1, 1.15, 1).translate(0, 1.1, 0), s % 2 ? a : b));
    parts.push(paint(new THREE.CylinderGeometry(0.42, 0.24, 0.42, 8, 1, true).translate(0, 0.08, 0), a));
    for (const [x, z] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 3).translate(x, -0.3, z), "#5c4a3a"));
    parts.push(paint(new THREE.BoxGeometry(0.3, 0.22, 0.3).translate(0, -0.6, 0), "#a8784a"));
    const geo = mergeGeometries(parts)!;
    parts.forEach(p => p.dispose());
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.userData.dynamic = true;
    parent.add(m);
    return { m, k, ang: 0.6 + k * 2.4, h: 6.5 + k * 1.6 };
  });
  let first = true;
  return (t, still) => {
    if (still && !first) return;
    first = false;
    for (const b of list) {
      // A long slow loop round the town, bobbing a little and turning slowly.
      const a = b.ang + (still ? 0 : t * 0.012 * (b.k % 2 ? -1 : 1));
      const rad = r * (0.85 + 0.25 * Math.sin(a * 2 + b.k));
      b.m.position.set(cx + Math.cos(a) * rad, b.h + (still ? 0 : Math.sin(t * 0.4 + b.k) * 0.25), cz + Math.sin(a) * rad * 0.7);
      b.m.rotation.y = still ? 0 : t * 0.05;
    }
  };
}
