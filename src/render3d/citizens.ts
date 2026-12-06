// The town's citizens: little toy people on the sidewalks, residents walking home from the
// shops to their own lot, and people out in the parks (strolling, chatting, kids running
// round). They join the people the town already has (bizcity.ts: the outer-street walkers,
// the strollers, the shoppers and the queues) and follow the town's size: more as the
// population and the City Hall level grow.
//
// Cheap by design: four kinds of person (a few body shapes, painted in vertex colours), each
// one InstancedMesh, so the whole crowd is four draws however many there are. Each person's
// shirt colour is its instance colour (only the shirt takes it: a "tint" mask in the
// geometry), and the legs and arms swing in the vertex shader from a per-instance phase, so
// walking costs nothing on the CPU beyond one matrix each.
//
// Less motion: everyone stands still where they are (no walking, no swinging). Low graphics:
// about a third as many, and no kids running in the parks.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** A walker on the town's sidewalks (bizcity.ts drives it along the streets). */
export interface FootState { i: number; j: number; d: [number, number]; seg: unknown; turn: boolean; u: number; lane: number }
export interface FootWays {
  /** A walker starting on a street, the one nearest `near` when given (else street k). */
  spawn(k: number, near?: { x: number; z: number }): FootState;
  /** Moves a walker `ds` along its sidewalk, turning toward `goal` at the crossings when
   *  given; writes where it is now and which way it faces. */
  step(w: FootState, ds: number, goal: { x: number; z: number } | null, pos: THREE.Vector3, dir: THREE.Vector3): void;
}
export interface CitizenSetup {
  parent: THREE.Object3D;
  /** The sidewalks, or null when the town has no streets yet. */
  foot: FootWays | null;
  /** The town's own built homes (lot centres), for residents walking home. */
  homes: () => { x: number; z: number }[];
  /** Parks and squares where people spend time: centre and how far out they wander. */
  parks: () => { x: number; z: number; r: number }[];
  /** Business doors (where residents come from on their way home). */
  doors: () => { x: number; z: number }[];
  /** City Hall level and how full the town is (0-1). */
  hall: number;
  /** How many street ends the town has (its size). */
  streets?: number;
  busy: number;
  low: boolean;
}

/** How many of each kind of citizen a town gets (exported for the tests). */
export function citizenCounts(hall: number, busy: number, low: boolean, homes: number, parks: number, streets = 0): { walk: number; home: number; park: number } {
  const f = low ? 0.35 : 1, h = Math.max(1, hall);
  // A calm start: a handful at City Hall 1, then more with each level, every home built and
  // every street the town grows (a big grid needs more people to look lived in).
  const walk = Math.round(Math.min(52, 3 + busy * 12 + (h - 1) * 2 + streets * 0.09) * f);
  const home = h < 2 ? 0 : Math.round(Math.min(homes, 2 + h, 10) * f);
  const park = Math.round(Math.min(parks * 4, 6 + h * 2.5, 28) * f);
  return { walk, home, park };
}
/** Hard cap on the whole crowd (instances per kind of person). */
export const CITIZEN_CAP = 96;

const SHIRTS = ["#e8604c", "#3f8fd8", "#f2b23a", "#5cb87a", "#e77fa6", "#8d6fd8", "#f08a4b", "#3ab0a8", "#d9c3a0", "#c65a7a"];
const SKIN = ["#f2c39a", "#d9a074", "#a86b45", "#7a4a2e", "#ffd9b8", "#e8b48a"];
const HAIR = ["#3a2a20", "#7a4a20", "#e0b868", "#2a2228", "#b8562a", "#cfc8d6"];
const PANTS = ["#3a4566", "#5a4a40", "#2f5c78", "#e8ddc8", "#4a5a3a"];

/** One kind of person: geometry with colour, tint (shirt) and limb (swing, pivot) data. */
function personGeo(kind: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const put = (geo: THREE.BufferGeometry, c: string, tint = 0, swing = 0, pivot = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, cc = new THREE.Color(c);
    const col = new Float32Array(n * 3), ti = new Float32Array(n), sw = new Float32Array(n), pv = new Float32Array(n);
    for (let i = 0; i < n; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; ti[i] = tint; sw[i] = swing; pv[i] = pivot; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("tint", new THREE.BufferAttribute(ti, 1));
    g.setAttribute("limb", new THREE.BufferAttribute(sw, 1));
    g.setAttribute("pivot", new THREE.BufferAttribute(pv, 1));
    if (g.attributes.uv) g.deleteAttribute("uv");
    parts.push(g);
  };
  const skin = SKIN[(kind * 2 + 1) % SKIN.length], hair = HAIR[(kind * 5) % HAIR.length], pants = PANTS[kind % PANTS.length];
  const dress = kind === 1;
  // Legs (swing from the hip), a round body in the shirt colour, arms (swing from the
  // shoulder, opposite to the legs), a big round head and hair: chunky toy proportions.
  for (const s of [-1, 1]) put(new THREE.CapsuleGeometry(0.042, dress ? 0.08 : 0.12, 1, 5).translate(s * 0.052, dress ? 0.09 : 0.11, 0), dress ? skin : pants, 0, s * 0.75, 0.21);
  if (dress) put(new THREE.CylinderGeometry(0.07, 0.15, 0.24, 10).translate(0, 0.27, 0), "#ffffff", 1);
  else put(new THREE.CapsuleGeometry(0.098, 0.12, 2, 8).translate(0, 0.31, 0), "#ffffff", 1);
  for (const s of [-1, 1]) put(new THREE.CapsuleGeometry(0.032, 0.14, 1, 5).rotateZ(-s * 0.18).translate(s * 0.125, 0.31, 0), "#ffffff", 1, -s * 0.6, 0.4);
  put(new THREE.SphereGeometry(0.1, 9, 6).translate(0, 0.53, 0), skin);
  put(new THREE.SphereGeometry(0.105, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.92, 1.02).translate(0, 0.545, -0.01), hair);
  if (kind === 1) put(new THREE.SphereGeometry(0.055, 7, 5).translate(0, 0.6, -0.08), hair);
  if (kind === 2) {
    // A sun hat and a shopping bag.
    put(new THREE.CylinderGeometry(0.17, 0.17, 0.014, 14).translate(0, 0.61, 0), "#f4e2b0");
    put(new THREE.CylinderGeometry(0.08, 0.095, 0.07, 10).translate(0, 0.65, 0), "#f4e2b0");
    put(new THREE.SphereGeometry(0.02, 5, 4).translate(0.09, 0.64, 0.05), "#e8604c");
    put(new THREE.BoxGeometry(0.1, 0.12, 0.05).translate(0.17, 0.2, 0.02), "#c98a4a", 0, -0.6, 0.4);
  }
  if (kind === 3) {
    // A cap, peak forward, and a backpack.
    put(new THREE.SphereGeometry(0.108, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(0, 0.56, 0), "#2f5c78");
    put(new THREE.BoxGeometry(0.12, 0.014, 0.09).translate(0, 0.585, 0.1), "#2f5c78");
    put(new THREE.BoxGeometry(0.13, 0.15, 0.07).translate(0, 0.32, -0.11), "#c65a3a");
  }
  const g = mergeGeometries(parts)!;
  parts.forEach(p => p.dispose());
  g.computeBoundingSphere();
  return g;
}

/** The people's material: vertex colours, the instance colour on the shirt only, and the
 *  legs and arms swinging while they walk. */
function personMat(time: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  m.onBeforeCompile = s => {
    s.uniforms.uCzT = time;
    s.vertexShader = s.vertexShader
      .replace("void main() {", "attribute float tint;\nattribute float limb;\nattribute float pivot;\nattribute vec2 iWalk;\nuniform float uCzT;\nvoid main() {")
      .replace("#include <color_vertex>", THREE.ShaderChunk.color_vertex.replace("vColor.rgb *= instanceColor.rgb;", "vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tint);"))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  {
    // Legs and arms swing about the hip and the shoulder while walking.
    float sw = limb * iWalk.y * sin(uCzT * 11.0 + iWalk.x);
    transformed.z -= (transformed.y - pivot) * sw;
  }`);
  };
  m.customProgramCacheKey = () => "citizen";
  return m;
}

type Kind = "walk" | "home" | "park" | "kid" | "chat";
interface Person {
  kind: Kind; v: number; slot: number; scale: number;
  w: FootState | null; goal: { x: number; z: number } | null;
  x: number; z: number; ry: number; sp: number; ph: number;
  /** Park: its centre, radius and angle; "home": entering (0-1) once at the door. */
  cx: number; cz: number; r: number; a: number; enter: number; t: number; walking: number;
}

/** Less motion (the phone's setting or the game's): the town's life stands still. */
const stillMq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
export const lifeStill = (): boolean =>
  !!stillMq?.matches ||
  (typeof document !== "undefined" && document.documentElement.classList.contains("still"));

/** Adds the citizens to the town. Returns the per-frame update and how many there are. */
export function addCitizens(s: CitizenSetup): { tick(t: number, dt: number, night: number): void; count: number } {
  const time = { value: 0 };
  const mat = personMat(time);
  const homes0 = s.homes(), parks0 = s.parks();
  const n = citizenCounts(s.hall, s.busy, s.low, homes0.length, parks0.length, s.streets ?? 0);
  if (!s.foot) { n.walk = 0; n.home = 0; }
  const total = Math.min(CITIZEN_CAP, n.walk + n.home + n.park);
  if (!total) return { tick: () => {}, count: 0 };
  const KINDS = 4;
  const per = Array.from({ length: KINDS }, () => 0);
  const people: Person[] = [];
  const add = (kind: Kind, k: number) => {
    const v = kind === "kid" ? 3 : k % KINDS, slot = per[v]++;
    people.push({ kind, v, slot, scale: kind === "kid" ? 0.75 : 1.02 + ((k * 7) % 5) * 0.03, w: null, goal: null, x: 0, z: 0, ry: 0, sp: 0.3 + ((k * 3) % 5) * 0.04, ph: k * 2.3, cx: 0, cz: 0, r: 0, a: 0, enter: -1, t: 0, walking: 1 });
  };
  let k = 0;
  for (let i = 0; i < n.walk && people.length < total; i++) add("walk", k++);
  for (let i = 0; i < n.home && people.length < total; i++) add("home", k++);
  for (let i = 0; i < n.park && people.length < total; i++) add(!s.low && i % 4 === 3 ? "kid" : i % 3 === 1 ? "chat" : "park", k++);
  const meshes = per.map((cnt, v) => {
    const geo = personGeo(v);
    const walk = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cnt) * 2), 2);
    walk.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("iWalk", walk);
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, cnt));
    im.count = cnt;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false; im.castShadow = !s.low; im.receiveShadow = false;
    im.userData.dynamic = true;
    im.visible = cnt > 0;
    s.parent.add(im);
    return { im, walk };
  });
  const c = new THREE.Color();
  for (const p of people) meshes[p.v].im.setColorAt(p.slot, c.set(SHIRTS[(p.slot * 3 + p.v * 2) % SHIRTS.length]));
  for (const m of meshes) if (m.im.instanceColor) m.im.instanceColor.needsUpdate = true;

  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0), q2 = new THREE.Quaternion();
  let homes = homes0, parks = parks0, doors = s.doors(), seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // Where each one starts.
  let pi = 0;
  const startHome = (p: Person) => {
    // A resident on the way home: from a business door (or anywhere) to their own lot.
    const h = homes[Math.floor(rnd() * homes.length)], d = doors.length ? doors[Math.floor(rnd() * doors.length)] : undefined;
    p.goal = h ?? null; p.enter = -1; p.t = 0;
    p.w = s.foot!.spawn(p.slot, d);
  };
  people.forEach((p, i) => {
    if (p.kind === "walk") p.w = s.foot!.spawn(i * 5 + 3);
    else if (p.kind === "home") { startHome(p); p.w!.u = rnd(); }
    else {
      // (Three or four to a park, so a park looks visited rather than one person in each.)
      const pk = parks[Math.floor(pi++ / 3.5) % Math.max(1, parks.length)];
      if (!pk) { p.scale = 0; return; }
      p.cx = pk.x; p.cz = pk.z; p.r = pk.r * (p.kind === "chat" ? 0.55 : p.kind === "kid" ? 0.45 : 0.6 + rnd() * 0.4); p.a = rnd() * Math.PI * 2;
      p.sp = p.kind === "kid" ? 0.9 : p.kind === "chat" ? 0 : 0.18 + rnd() * 0.1;
      if (rnd() < 0.5 && p.kind === "park") p.sp = -p.sp;
    }
  });

  const place = (p: Person, x: number, y: number, z: number, ry: number, scale: number, walking: number, tilt: number) => {
    q.setFromAxisAngle(up, ry);
    if (tilt) q.multiply(q2.setFromAxisAngle(side, tilt));
    m4.compose(pos.set(x, y, z), q, sc.setScalar(scale));
    const mm = meshes[p.v];
    mm.im.setMatrixAt(p.slot, m4);
    mm.walk.setXY(p.slot, p.ph, walking);
  };

  let first = true, refresh = 0;
  return {
    count: people.length,
    tick(t, dt, night) {
      const calm = lifeStill();
      // (Less motion: everyone stays where they are, standing, after the first placing.)
      if (calm && !first) return;
      if (calm) dt = 0;
      first = false;
      time.value = t;
      // The town's homes and parks can change while it stands (a lot built): look again now and then.
      refresh -= dt;
      if (refresh <= 0) { refresh = 20; homes = s.homes(); parks = s.parks(); doors = s.doors(); }
      // Fewer out late at night: the last ones in the list stay home.
      const out = Math.round(people.length * (1 - night * 0.55));
      people.forEach((p, i) => {
        if (i >= out || p.scale <= 0) { m4.makeScale(0, 0, 0); meshes[p.v].im.setMatrixAt(p.slot, m4); return; }
        const bob = calm ? 0 : Math.abs(Math.sin(t * 11 + p.ph)) * 0.035;
        if (p.kind === "walk" && p.w) {
          s.foot!.step(p.w, p.sp * dt, null, pos, dir);
          place(p, pos.x, 0.2 + bob, pos.z, Math.atan2(dir.x, dir.z), p.scale, calm ? 0 : 1, 0);
        } else if (p.kind === "home" && p.w) {
          p.t += dt;
          let sc2 = p.scale, x: number, z: number, ry: number;
          if (p.enter < 0) {
            s.foot!.step(p.w, p.sp * 1.1 * dt, p.goal, pos, dir);
            x = pos.x; z = pos.z; ry = Math.atan2(dir.x, dir.z);
            // Fade in as they set off.
            sc2 *= Math.min(1, p.t * 2);
            // Near home: off the sidewalk and in at the front door. (Or lost: start again.)
            if (p.goal && Math.hypot(x - p.goal.x, z - p.goal.z) < 2.3) { p.enter = 0; p.x = x; p.z = z; }
            if (p.t > 70) startHome(p);
          } else {
            p.enter += dt / 1.6;
            const e = Math.min(1, p.enter), g = p.goal!;
            x = p.x + (g.x - p.x) * e * 0.55; z = p.z + (g.z - p.z) * e * 0.55;
            ry = Math.atan2(g.x - p.x, g.z - p.z);
            sc2 *= Math.max(0, Math.min(1, (1 - e) * 4));
            if (p.enter >= 1.5) startHome(p);
          }
          place(p, x, 0.2 + bob, z, ry, Math.max(0.001, sc2), calm ? 0 : 1, 0);
        } else {
          // In the park: strolling round slowly, chatting in a little group, kids running.
          p.a += (p.sp / Math.max(0.3, p.r)) * dt;
          const x = p.cx + Math.cos(p.a) * p.r, z = p.cz + Math.sin(p.a) * p.r;
          if (p.kind === "chat") {
            // Facing the middle of the group, nodding now and then.
            const nod = calm ? 0 : Math.max(0, Math.sin(t * 1.7 + p.ph)) * 0.08;
            place(p, x, 0.2, z, Math.atan2(p.cx - x, p.cz - z), p.scale, 0, nod);
          } else {
            const ry = Math.atan2(-Math.sin(p.a), Math.cos(p.a)) + (p.sp < 0 ? Math.PI : 0);
            const hop = p.kind === "kid" && !calm ? Math.abs(Math.sin(t * 8 + p.ph)) * 0.08 : bob;
            place(p, x, 0.2 + hop, z, ry, p.scale, calm ? 0 : p.kind === "kid" ? 1.4 : 0.8, 0);
          }
        }
      });
      for (const m of meshes) { m.im.instanceMatrix.needsUpdate = true; m.walk.needsUpdate = true; }
    },
  };
}
