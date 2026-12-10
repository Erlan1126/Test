// More designs for a lot the player made a park (logic/lotroles.ts), so a street of parks
// doesn't repeat: at every level (1 pocket park ... 5 grand park) the lot picks one of three
// designs from its key. Design 0 is the original (placemodels.ts / lotfill.ts: the caller
// builds it when this returns null); designs 1 and 2 are drawn here, on the same 4.4 lot,
// front facing +z, in the toy palette.
import * as THREE from "three";
import type { PlaceKit } from "./placemodels";
import { TOY, chamferBox } from "./toykit";
import { gfxLow, lowSeg } from "./quality";

/** Which of a park level's three designs a lot shows (0 = the original). */
export const parkDesign = (seed: number, level: number): number => ((Math.imul((seed >>> 0) ^ (level * 2654435761), 0x9e3779b1) >>> 0) >>> 13) % 3;

/** Builds design 1 or 2 of park level `level` into G and returns its height, or null when
 *  the lot shows the original design (the caller builds that). */
export function buildPark(G: THREE.Group, level: number, k: PlaceKit, seed: number): number | null {
  const v = parkDesign(seed, level);
  if (v === 0 || level < 1 || level > 5) return null;
  const low = gfxLow();
  const T = (geo: THREE.BufferGeometry, m: THREE.Material) => { const me = new THREE.Mesh(geo, m); G.add(me); return me; };
  const C = (c: string, r = 0.8, m = 0) => k.c(c, r, m);
  const FL = [TOY.rose, TOY.butter, TOY.lilac, TOY.pink, "#f08a5a", TOY.ivory];
  const bed = (x: number, z: number, w: number, d: number, n: number, round = false) => {
    if (round) T(new THREE.CylinderGeometry(w / 2, w / 2 + 0.04, 0.14, lowSeg(18)).translate(x, 0.1, z), C(TOY.stone, 0.85));
    else T(chamferBox(w, 0.14, d, 0.03).translate(x, 0.04, z), C(TOY.stone, 0.85));
    T((round ? new THREE.CylinderGeometry(w / 2 - 0.06, w / 2 - 0.06, 0.04, lowSeg(18)) : new THREE.BoxGeometry(w - 0.1, 0.04, d - 0.1)).translate(x, 0.17, z), C("#7a5a3a", 0.95));
    if (low) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / n);
      const fx = round ? x + Math.cos(a) * rr * (w / 2 - 0.12) : x - w / 2 + 0.1 + ((i * 0.37) % (w - 0.2)), fz = round ? z + Math.sin(a) * rr * (w / 2 - 0.12) : z - d / 2 + 0.1 + ((i * 0.61) % (d - 0.2));
      T(new THREE.IcosahedronGeometry(0.07, 0).translate(fx, 0.24, fz), C(i % 3 === 2 ? TOY.leaf : FL[(i + seed) % FL.length], 0.8));
    }
  };
  const bench = (x: number, z: number, ry = 0) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.24).translate(0, 0.3, 0), k.wood));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.04).translate(0, 0.45, -0.11), k.wood));
    for (const sx of [-0.33, 0.33]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.22).translate(sx, 0.15, 0), C(TOY.ink, 0.5)));
    g.position.set(x, 0.06, z); g.rotation.y = ry; G.add(g);
  };
  const lamp = (x: number, z: number) => {
    T(new THREE.CylinderGeometry(0.03, 0.045, 1.1, 6).translate(x, 0.6, z), C(TOY.ink, 0.5));
    T(new THREE.SphereGeometry(0.09, 8, 6).translate(x, 1.2, z), C(TOY.bulb, 0.3));
  };
  const path = (w: number, d: number, x = 0, z = 0) => T(new THREE.BoxGeometry(w, 0.03, d).translate(x, 0.075, z), k.pave);
  const hedge = (x: number, z: number, w: number, d: number) => T(chamferBox(w, 0.34, d, 0.08).translate(x, 0.06, z), C(TOY.leafDk, 0.95));
  T(k.slab(), k.grass);

  switch (level) {
    case 1:
      if (v === 1) {
        // A picnic lawn: a round flower bed, a picnic table under a tree, a kite stuck in it.
        path(0.6, 4.0, 0.9, 0);
        G.add(k.tree(-1.2, -1.0, 1.1, seed), k.tree(1.6, -1.5, 0.8, seed + 2));
        bed(-0.6, 0.9, 1.1, 1.1, 14, true);
        T(new THREE.BoxGeometry(0.9, 0.05, 0.5).translate(-1.0, 0.45, -0.1), k.wood);
        for (const sz of [-0.42, 0.42]) T(new THREE.BoxGeometry(0.9, 0.04, 0.18).translate(-1.0, 0.27, -0.1 + sz), k.wood);
        for (const sx of [-0.35, 0.35]) T(new THREE.BoxGeometry(0.05, 0.42, 0.9).translate(-1.0 + sx, 0.24, -0.1), C(TOY.woodDk));
        T(new THREE.BoxGeometry(0.5, 0.02, 0.36).translate(1.5, 0.08, 0.9), C(TOY.rose, 0.9));
        T(new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.3, 0.15).translate(-0.9, 1.9, -0.9), C(TOY.butter, 0.6));
        return 2.1;
      }
      // A community garden: raised beds of vegetables, a little shed, sunflowers.
      for (let i = 0; i < 3; i++) {
        T(chamferBox(0.6, 0.22, 1.5, 0.03).translate(-1.3 + i * 0.85, 0.06, -0.6), k.wood);
        T(new THREE.BoxGeometry(0.5, 0.04, 1.4).translate(-1.3 + i * 0.85, 0.28, -0.6), C("#6a4a30", 0.95));
        for (let j = 0; j < 4; j++) T(new THREE.IcosahedronGeometry(0.1, 0).translate(-1.3 + i * 0.85, 0.36, -1.15 + j * 0.37), C(i === 1 ? "#e8703a" : TOY.leaf, 0.85));
      }
      T(chamferBox(0.9, 0.8, 0.8, 0.04).translate(1.3, 0.06, -1.1), C(TOY.sage, 0.8));
      T(new THREE.ConeGeometry(0.75, 0.45, 4).rotateY(Math.PI / 4).translate(1.3, 1.08, -1.1), C(TOY.terraDk, 0.8));
      T(new THREE.BoxGeometry(0.3, 0.55, 0.03).translate(1.3, 0.34, -0.69), C(TOY.cocoa, 0.7));
      for (let i = 0; i < 4; i++) {
        T(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4).translate(0.5 + i * 0.3, 0.5, 1.4), C(TOY.leafDk));
        T(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8).rotateX(1.2).translate(0.5 + i * 0.3, 0.98, 1.43), C(TOY.butter, 0.7));
      }
      path(4.0, 0.5, 0, 0.6);
      G.add(k.tree(-1.5, 1.5, 0.75, seed + 4));
      return 1.6;
    case 2:
      if (v === 1) {
        // A rose garden: a round bed in the middle, an arbour arch over the path, hedges.
        path(0.7, 4.0);
        bed(0, 0, 1.4, 1.4, 22, true);
        for (const sx of [-1, 1]) { hedge(sx * 1.45, -1.0, 0.9, 1.6); bed(sx * 1.45, 1.2, 0.9, 1.1, 10); }
        for (const sx of [-0.42, 0.42]) T(new THREE.BoxGeometry(0.06, 1.2, 0.06).translate(sx, 0.66, 1.7), C(TOY.ivory, 0.6));
        T(new THREE.TorusGeometry(0.42, 0.04, 5, lowSeg(12), Math.PI).translate(0, 1.26, 1.7), C(TOY.ivory, 0.6));
        if (!low) for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; T(new THREE.IcosahedronGeometry(0.07, 0).translate(Math.cos(a) * 0.42, 1.26 + Math.sin(a) * 0.42, 1.74), C(i % 2 ? TOY.rose : TOY.leaf, 0.8)); }
        bench(0, -1.55);
        return 1.8;
      }
      // A pond garden: a kidney pond with lily pads, a little wooden bridge, reeds and a willow.
      T(new THREE.CylinderGeometry(1.1, 1.1, 0.1, lowSeg(24)).scale(1.3, 1, 0.8).translate(-0.2, 0.07, -0.3), C(TOY.stone, 0.85));
      T(new THREE.CylinderGeometry(1.0, 1.0, 0.1, lowSeg(24)).scale(1.3, 1, 0.8).translate(-0.2, 0.09, -0.3), k.water);
      for (const [x, z] of [[-0.8, -0.5], [0.2, -0.6], [-0.4, 0.1]]) T(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 8).translate(x, 0.15, z), C(TOY.leaf, 0.8));
      T(new THREE.SphereGeometry(0.05, 6, 4).translate(-0.4, 0.18, 0.1), C(TOY.pink, 0.7));
      // The bridge, arching over the pond's narrow end.
      for (let i = 0; i < 6; i++) { const t = i / 5, y = 0.2 + Math.sin(t * Math.PI) * 0.18; T(new THREE.BoxGeometry(0.16, 0.04, 0.6).translate(0.6 + t * 0.85, y, -0.2), k.wood); }
      for (const sz of [-0.3, 0.3]) T(new THREE.TorusGeometry(0.45, 0.025, 4, 10, Math.PI).translate(1.02, 0.12, -0.2 + sz), C(TOY.woodDk));
      if (!low) for (let i = 0; i < 6; i++) T(new THREE.CylinderGeometry(0.015, 0.02, 0.5, 4).translate(-1.6 + (i % 3) * 0.12, 0.3, 0.2 + Math.floor(i / 3) * 0.1), C(TOY.leafDk));
      G.add(k.tree(1.4, -1.5, 1.0, seed + 1));
      bed(-1.2, 1.5, 1.4, 0.5, 10);
      bench(1.2, 1.4, Math.PI);
      return 1.8;
    case 3:
      if (v === 1) {
        // A playground: a slide, swings, a sandpit and a see-saw on soft red surfacing.
        T(new THREE.BoxGeometry(3.6, 0.03, 3.0).translate(0, 0.075, -0.2), C("#c86a56", 0.95));
        // The slide: a tower with a roof, a ladder and a chute.
        T(chamferBox(0.7, 0.9, 0.7, 0.04).translate(-0.9, 0.06, -0.9), C(TOY.butter, 0.7));
        T(new THREE.ConeGeometry(0.6, 0.45, 4).rotateY(Math.PI / 4).translate(-0.9, 1.2, -0.9), C(TOY.teal, 0.7));
        T(new THREE.BoxGeometry(0.4, 0.04, 1.3).rotateX(-0.6).translate(-0.9, 0.55, -0.05), C(TOY.rose, 0.4));
        for (const sx of [-0.18, 0.18]) T(new THREE.BoxGeometry(0.04, 0.9, 0.04).rotateX(0.3).translate(-0.9 + sx, 0.5, -1.4), C(TOY.ink, 0.5));
        // The swings.
        for (const sx of [0.3, 1.5]) T(new THREE.BoxGeometry(0.06, 1.2, 0.06).rotateZ(sx < 1 ? 0.15 : -0.15).translate(sx, 0.66, -1.0), C(TOY.teal, 0.5));
        T(new THREE.BoxGeometry(1.3, 0.06, 0.06).translate(0.9, 1.24, -1.0), C(TOY.teal, 0.5));
        for (const sx of [0.65, 1.15]) { T(new THREE.BoxGeometry(0.015, 0.8, 0.015).translate(sx, 0.82, -1.0), C(TOY.metal)); T(new THREE.BoxGeometry(0.22, 0.03, 0.12).translate(sx, 0.42, -1.0), C(TOY.rose)); }
        // The sandpit and a see-saw.
        T(chamferBox(1.1, 0.12, 1.1, 0.04).translate(0.9, 0.06, 0.6), k.wood);
        T(new THREE.BoxGeometry(0.95, 0.04, 0.95).translate(0.9, 0.17, 0.6), C(TOY.sand, 0.95));
        T(new THREE.SphereGeometry(0.12, 8, 6).translate(0.75, 0.2, 0.5), C(TOY.butter, 0.6));
        T(new THREE.BoxGeometry(1.2, 0.04, 0.16).rotateZ(0.2).translate(-0.8, 0.3, 0.7), C(TOY.lilac, 0.6));
        T(new THREE.ConeGeometry(0.12, 0.22, 4).translate(-0.8, 0.17, 0.7), C(TOY.ink, 0.6));
        bench(-1.2, 1.7, Math.PI); G.add(k.tree(1.7, 1.6, 0.7, seed + 3));
        return 1.6;
      }
      // A bandstand: a round stage under a scalloped roof, benches round it, bunting.
      T(new THREE.CylinderGeometry(1.0, 1.08, 0.3, lowSeg(8)).translate(0, 0.2, -0.3), C(TOY.stone, 0.85));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; T(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).translate(Math.cos(a) * 0.88, 0.9, -0.3 + Math.sin(a) * 0.88), C(TOY.ivory, 0.6)); }
      T(new THREE.ConeGeometry(1.2, 0.7, lowSeg(8)).translate(0, 1.8, -0.3), C(TOY.teal, 0.7));
      T(new THREE.CylinderGeometry(1.18, 1.18, 0.1, lowSeg(8)).translate(0, 1.47, -0.3), C(TOY.ivory, 0.6));
      T(new THREE.SphereGeometry(0.08, 8, 6).translate(0, 2.2, -0.3), C(TOY.butter, 0.3, 0.6));
      if (!low) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; T(new THREE.ConeGeometry(0.07, 0.14, 3).rotateX(Math.PI).translate(Math.cos(a) * 1.15, 1.38, -0.3 + Math.sin(a) * 1.15), C(i % 2 ? TOY.rose : TOY.butter, 0.7)); }
      bench(-1.3, 1.3, Math.PI * 0.8); bench(1.3, 1.3, -Math.PI * 0.8);
      path(0.6, 1.6, 0, 1.4);
      G.add(k.tree(-1.6, -1.6, 0.7, seed), k.tree(1.6, -1.6, 0.75, seed + 6));
      return 2.3;
    case 4:
      if (v === 1) {
        // A water garden: a long reflecting pool with jets, lamps and clipped hedges.
        T(chamferBox(1.4, 0.24, 3.0, 0.05).translate(0, 0.06, -0.2), C(TOY.stone, 0.85));
        T(new THREE.BoxGeometry(1.2, 0.06, 2.8).translate(0, 0.27, -0.2), k.water);
        for (let i = 0; i < 4; i++) T(new THREE.ConeGeometry(0.06, 0.45, 6).translate(0, 0.5, -1.2 + i * 0.66), C("#d8f0ee", 0.1));
        for (const sx of [-1, 1]) { hedge(sx * 1.35, -0.6, 0.6, 2.2); lamp(sx * 1.35, 1.0); bed(sx * 1.35, 1.65, 0.8, 0.5, 6); }
        T(chamferBox(0.6, 0.6, 0.6, 0.05).translate(0, 0.06, -1.95), C(TOY.stone, 0.8));
        T(new THREE.SphereGeometry(0.22, 12, 8).translate(0, 0.86, -1.95), C(TOY.teal, 0.4));
        return 1.3;
      }
      // A duck pond with a willow, a boathouse jetty and stepping stones.
      T(new THREE.CylinderGeometry(1.5, 1.5, 0.1, lowSeg(28)).scale(1, 1, 0.85).translate(-0.2, 0.07, -0.2), C(TOY.stone, 0.85));
      T(new THREE.CylinderGeometry(1.4, 1.4, 0.1, lowSeg(28)).scale(1, 1, 0.85).translate(-0.2, 0.09, -0.2), k.water);
      for (const [x, z] of [[-0.5, -0.3], [0.1, 0.2], [-0.9, 0.3]]) { T(new THREE.SphereGeometry(0.1, 8, 6).scale(1.3, 0.8, 1).translate(x, 0.2, z), C(TOY.ivory, 0.6)); T(new THREE.SphereGeometry(0.06, 6, 4).translate(x + 0.1, 0.3, z), C(TOY.ivory, 0.6)); T(new THREE.ConeGeometry(0.03, 0.06, 4).rotateZ(-Math.PI / 2).translate(x + 0.17, 0.3, z), C(TOY.honey, 0.6)); }
      T(new THREE.BoxGeometry(0.9, 0.05, 0.5).translate(1.3, 0.22, -0.4), k.wood);
      for (const [x, z] of [[0.9, -0.6], [1.7, -0.6], [0.9, -0.2], [1.7, -0.2]]) T(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 5).translate(x, 0.12, z), C(TOY.woodDk));
      G.add(k.tree(1.75, 1.75, 1.0, seed + 9), k.tree(-1.6, -1.6, 0.9, seed + 4));
      bench(-1.2, 1.6, Math.PI); lamp(0.3, 1.7);
      return 2.0;
    default:
      if (v === 1) {
        // A grand park with an obelisk on a stepped base, topiary cones and four lawns.
        path(4.2, 0.7); path(0.7, 4.2);
        for (let s = 0; s < 3; s++) T(chamferBox(1.3 - s * 0.3, 0.14, 1.3 - s * 0.3, 0.03).translate(0, 0.06 + s * 0.14, 0), C(TOY.stone, 0.8));
        T(new THREE.CylinderGeometry(0.12, 0.22, 1.9, 4).rotateY(Math.PI / 4).translate(0, 1.43, 0), C(TOY.sand, 0.7));
        T(new THREE.ConeGeometry(0.14, 0.3, 4).rotateY(Math.PI / 4).translate(0, 2.53, 0), C(TOY.butter, 0.3, 0.7));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          T(new THREE.CylinderGeometry(0.2, 0.18, 0.22, 8).translate(sx * 1.4, 0.17, sz * 1.4), C(TOY.terra, 0.8));
          T(new THREE.ConeGeometry(0.28, 0.9, lowSeg(8)).translate(sx * 1.4, 0.73, sz * 1.4), C(TOY.leafDk, 0.9));
          bed(sx * 0.8, sz * 1.5, 0.6, 0.45, 5);
        }
        lamp(-0.55, 0.55); lamp(0.55, -0.55);
        return 2.7;
      }
      // A temple folly: a round colonnade under a dome on a mound, with a lake view bench.
      T(new THREE.CylinderGeometry(1.5, 1.8, 0.35, lowSeg(24)).translate(0, 0.2, -0.3), C(TOY.sage, 0.95));
      T(new THREE.CylinderGeometry(0.95, 1.0, 0.16, lowSeg(16)).translate(0, 0.45, -0.3), C(TOY.stone, 0.85));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; T(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 8).translate(Math.cos(a) * 0.8, 1.03, -0.3 + Math.sin(a) * 0.8), C(TOY.ivory, 0.6)); }
      T(new THREE.CylinderGeometry(0.95, 0.95, 0.14, lowSeg(16)).translate(0, 1.6, -0.3), C(TOY.ivory, 0.6));
      T(new THREE.SphereGeometry(0.88, lowSeg(16), lowSeg(8), 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.67, -0.3), C("#7fb8a8", 0.5, 0.3));
      T(new THREE.SphereGeometry(0.1, 8, 6).translate(0, 2.6, -0.3), C(TOY.butter, 0.3, 0.7));
      T(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 8).translate(0, 0.83, -0.3), C(TOY.stone, 0.8));
      T(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 1.25, -0.3), C("#a8743a", 0.35, 0.8));
      path(0.6, 1.6, 0, 1.4);
      bench(-1.1, 1.6, Math.PI); bench(1.1, 1.6, Math.PI);
      G.add(k.tree(-1.6, -1.6, 0.8, seed), k.tree(1.6, -1.7, 0.85, seed + 2));
      return 2.8;
  }
}
