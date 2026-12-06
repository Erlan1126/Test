// The shops on lots the player made a shop (logic/lotroles.ts), drawn in code in the same toy
// look as the businesses: a corner shop (level 1), a shop with a flat above (2), a parade of
// three shopfronts (3), a department store (4) and a shopping tower on a podium of shops (5).
// Every level has three designs, picked by the lot, so a street of shops never repeats; each
// is painted in the shop's two colours (the town's identity colours when it has one).
// Front faces +z on a 4.4 lot standing at y = 0.06.
import * as THREE from "three";
import { toyDress, toyKit, warmMats, type ModelMats } from "./bizmodels";
import { TOY, soften } from "./toykit";
import { gfxLow } from "./quality";

/** Which of a shop level's three designs a lot shows. */
export const shopDesign = (seed: number, level: number): number => ((Math.imul((seed >>> 0) ^ (level * 40503), 0x85ebca6b) >>> 0) >>> 11) % 3;

const WALLS = [TOY.cream, "#f3dcc0", "#e9d6c8", "#dfe6d2", "#f4e4b8", "#ecd8e0"];
const ROOF = [TOY.roofTerra, "#7a5a48", TOY.slate, "#5f7a6a"];

/** Builds the shop into `G` at level 1-5 and returns its height. */
export function buildShop(G: THREE.Group, level: number, seed: number, c1: string, c2: string, m0: ModelMats): number {
  const m = warmMats(m0), low = gfxLow();
  const lv = Math.max(1, Math.min(5, level)), v = shopDesign(seed, lv);
  const K = toyKit(m, (["ac", "tank", "garden"] as const)[(seed >>> 4) % 3]);
  const g = new THREE.Group();
  g.position.y = 0.06;
  G.add(g);
  const a = soften(c1, 0.1), b = soften(c2, 0.1);
  const wallC = WALLS[(seed >>> 2) % WALLS.length], wall = m.c(wallC, 0.85), roof = m.c(ROOF[(seed >>> 7) % ROOF.length], 0.75);
  const accent = m.c(b, 0.6), trim = m.c(TOY.trim, 0.6);
  const crate = (x: number, z: number, c: string) => { K.box(g, m.c(TOY.wood, 0.85), 0.34, 0.2, 0.26, x, 0, z); if (!low) for (let i = 0; i < 3; i++) K.sph(g, m.c(c, 0.7), 0.06, x - 0.1 + i * 0.1, 0.24, z); };
  let top = 0;
  switch (lv) {
    case 1: {
      if (v === 0) {
        // A corner grocer: a gabled shop, a striped awning, crates of fruit on the pavement.
        K.box(g, wall, 2.8, 1.5, 2.0, 0, 0, -0.5); K.gable(g, roof, 3.0, 0.9, 2.3, 0, 1.5, -0.5);
        K.front(g, 2.8, 0, 0.51); K.awning(g, 2.8, 0, 1.32, 0.52, a, TOY.ivory);
        crate(-1.0, 1.15, TOY.rose); crate(-0.55, 1.2, TOY.butter); crate(-0.1, 1.15, TOY.leaf);
        K.box(g, m.c(TOY.brick, 0.9), 0.3, 0.7, 0.3, 0.9, 1.8, -0.9);
        top = 2.4;
      } else if (v === 1) {
        // A flat-roofed shop with a big sign board along the parapet and a bench outside.
        K.box(g, wall, 3.0, 1.55, 2.2, 0, 0, -0.5); K.box(g, accent, 3.1, 0.18, 2.3, 0, 1.55, -0.5);
        K.front(g, 3.0, 0, 0.61); K.awning(g, 3.0, 0, 1.32, 0.62, b, TOY.ivory, 0.55);
        K.board(g, a, 2.0, 0.42, -0.2, 1.75, 0.55);
        K.box(g, m.c(TOY.wood), 0.8, 0.06, 0.24, 0.9, 0.3, 1.25); for (const x of [0.6, 1.2]) K.box(g, m.c(TOY.ink), 0.05, 0.3, 0.2, x, 0, 1.25);
        top = 2.2;
      } else {
        // A little kiosk with a hipped roof, a bay window and a round blade sign.
        K.box(g, wall, 2.2, 1.4, 1.8, 0, 0, -0.4);
        K.cone(g, roof, 1.85, 0.8, 0, 1.4, -0.4, 4, Math.PI / 4);
        K.box(g, wall, 1.1, 0.9, 0.3, -0.35, 0.15, 0.6); K.box(g, m.win, 0.9, 0.62, 0.05, -0.35, 0.3, 0.76); K.box(g, roof, 1.2, 0.08, 0.4, -0.35, 1.05, 0.62);
        K.box(g, m.c(TOY.cocoa, 0.6), 0.36, 0.9, 0.04, 0.65, 0, 0.51); K.box(g, m.c(TOY.stone), 0.5, 0.06, 0.24, 0.65, 0, 0.62);
        K.blade(g, a, 0.7, 0.9, 1.15, 0.5);
        for (const x of [-1.3, 1.3]) { K.cyl(g, m.c(TOY.wood, 0.85), 0.2, 0.18, 0.32, x, 0, 1.25, 10); K.bush(g, x, 1.25, 0.9, TOY.rose); }
        top = 2.3;
      }
      break;
    }
    case 2: {
      if (v === 0) {
        // A shop with flats above under a tiled gable, dormers, flower boxes.
        K.box(g, wall, 3.0, 2.4, 2.2, 0, 0, -0.5); K.gable(g, roof, 3.2, 1.0, 2.5, 0, 2.4, -0.5);
        for (const dx of [-0.7, 0.7]) { K.box(g, wall, 0.45, 0.4, 0.5, dx, 2.5, 0.3); K.box(g, m.win, 0.28, 0.24, 0.04, dx, 2.56, 0.56); K.gable(g, roof, 0.55, 0.22, 0.6, dx, 2.9, 0.3); }
        K.front(g, 3.0, 0, 0.61); K.awning(g, 3.0, 0, 1.32, 0.62, a, TOY.ivory);
        top = 3.5;
      } else if (v === 1) {
        // A deli with a roof terrace: umbrellas and planters on the flat roof.
        K.box(g, wall, 3.2, 2.3, 2.4, 0, 0, -0.5); K.box(g, accent, 3.3, 0.16, 2.5, 0, 2.3, -0.5);
        K.front(g, 3.2, 0, 0.71); K.awning(g, 3.2, 0, 1.32, 0.72, b, TOY.ivory);
        K.board(g, a, 1.6, 0.36, 0, 1.72, 0.72);
        K.box(g, trim, 3.2, 0.25, 0.06, 0, 2.46, 0.66);
        const rt = new THREE.Group(); rt.position.y = 2.46; g.add(rt);
        K.umbrella(rt, -0.7, -0.6, a, 0.8, 0.45); K.umbrella(rt, 0.7, -0.4, b, 0.8, 0.45);
        for (const x of [-1.3, 1.3]) K.bush(rt, x, -1.4, 0.9);
        top = 3.3;
      } else {
        // A corner shop with a round turret and a pointed roof.
        K.box(g, wall, 2.6, 2.3, 2.2, -0.3, 0, -0.5); K.gable(g, roof, 2.8, 0.9, 2.5, -0.3, 2.3, -0.5);
        K.cyl(g, m.c(TOY.sand, 0.85), 0.65, 0.65, 2.7, 1.25, 0, 0.3, 14); K.cone(g, roof, 0.78, 1.0, 1.25, 2.7, 0.3, 12);
        K.sph(g, m.gold, 0.08, 1.25, 3.75, 0.3);
        for (const y of [0.5, 1.6]) K.cyl(g, m.win, 0.66, 0.66, 0.5, 1.25, y, 0.3, 14);
        K.front(g, 2.4, -0.4, 0.61); K.awning(g, 2.4, -0.4, 1.32, 0.62, a, TOY.ivory);
        top = 3.8;
      }
      break;
    }
    case 3: {
      // A parade of three shopfronts with flats above, each its own awning and sign.
      const W = 3.8, H = 2.5, cols = [a, b, [TOY.teal, TOY.rose, TOY.honey][seed % 3]];
      K.box(g, wall, W, H, 2.4, 0, 0, -0.5);
      for (let i = 0; i < 3; i++) {
        const x = -W / 3 + i * (W / 3);
        K.front(g, W / 3 - 0.08, x, 0.71); K.awning(g, W / 3 - 0.1, x, 1.32, 0.72, cols[i], TOY.ivory, 0.55);
        if (i > 0) K.box(g, trim, 0.08, H, 0.06, x - W / 6, 0, 0.71);
      }
      if (v === 0) {
        K.gable(g, roof, W + 0.2, 1.0, 2.7, 0, H, -0.5);
        for (let i = 0; i < 3; i++) { const x = -W / 3 + i * (W / 3); K.box(g, wall, 0.42, 0.4, 0.5, x, H + 0.05, 0.3); K.box(g, m.win, 0.26, 0.24, 0.04, x, H + 0.11, 0.56); K.gable(g, roof, 0.52, 0.22, 0.6, x, H + 0.45, 0.3); }
        top = H + 1.1;
      }
      else if (v === 1) { K.box(g, accent, W + 0.1, 0.2, 2.5, 0, H, -0.5); K.board(g, a, 2.4, 0.5, 0, H + 0.2, 0.55); for (const x of [-1.5, 1.5]) K.box(g, m.c(TOY.ink), 0.06, 0.5, 0.06, x * 0.7, H + 0.2, 0.45); top = H + 0.8; }
      else { K.box(g, accent, W + 0.1, 0.16, 2.5, 0, H, -0.5); for (let i = 0; i < 4; i++) { const x = -W / 2 + 0.47 + i * 0.95; K.box(g, roof, 0.9, 0.5, 0.06, x, H + 0.16, -0.5).rotation.x = -0.5; } top = H + 0.7; }
      break;
    }
    case 4: {
      // A department store: three or four floors over a glass ground floor, a canopy along the
      // front, a tall name sign and (by design) a clock, a stepped top or a roof garden.
      const W = 3.6, D = 2.8;
      const body = v === 2 ? m.c("#e9e2d6", 0.6) : wall;
      K.box(g, m.win, W - 0.1, 1.0, D - 0.1, 0, 0, -0.5);
      K.tower(g, body, W, 2.6, D, 0, -0.5, 1.0, { ground: false, cols: 4 });
      K.box(g, accent, W + 0.3, 0.1, 0.9, 0, 1.0, 1.15);
      for (const x of [-1.6, 1.6]) K.box(g, m.c(TOY.ink, 0.5), 0.06, 1.0, 0.06, x, 0, 1.5);
      K.box(g, m.c(TOY.cocoa), 0.7, 0.85, 0.05, 0, 0, 0.91);
      K.blade(g, a, 1.8, W / 2, 1.3, 0.3);
      if (v === 0) {
        K.box(g, trim, W + 0.2, 0.18, D + 0.2, 0, 3.6, -0.5);
        K.cyl(g, trim, 0.32, 0.32, 0.06, 0, 3.0, 0.92, 20).rotation.x = Math.PI / 2;
        K.cyl(g, m.c(TOY.ivory, 0.4), 0.26, 0.26, 0.07, 0, 3.0, 0.93, 20).rotation.x = Math.PI / 2;
        top = 4.0;
      } else if (v === 1) {
        for (const [w, h, y] of [[2.6, 0.5, 3.6], [1.6, 0.5, 4.1], [0.7, 0.6, 4.6]] as const) K.box(g, k1(m, b, w), w, h, D * 0.6, 0, y, -0.5);
        K.cyl(g, m.gold, 0.03, 0.03, 0.8, 0, 5.2, -0.5, 6);
        top = 6.0;
      } else top = 3.9;
      break;
    }
    default: {
      // A shopping tower: two floors of shops on a podium, a tower of offices above.
      const W = 3.8, D = 3.0;
      K.podium(g, W + 0.2, D + 0.2, 0.2);
      K.box(g, wall, W, 1.9, D, 0, 0.2, -0.4);
      for (const x of [-1.0, 1.0]) { K.front(g, 1.7, x, 1.11, 0.2); K.awning(g, 1.6, x, 1.52, 1.12, x < 0 ? a : b, TOY.ivory, 0.5); }
      K.box(g, accent, W + 0.1, 0.16, D + 0.1, 0, 2.1, -0.4);
      if (v === 0) {
        K.tower(g, m.win, 2.4, 4.6, 2.2, 0, -0.6, 2.26, { ground: false });
        for (let y = 2.9; y < 6.8; y += 0.55) K.box(g, m.c(TOY.trim, 0.5), 2.44, 0.08, 2.24, 0, y, -0.6);
        K.box(g, accent, 2.6, 0.24, 2.4, 0, 6.86, -0.6); K.board(g, a, 1.6, 0.5, 0, 7.1, 0.0);
        top = 7.8;
      } else if (v === 1) {
        K.tower(g, k1(m, wallC, 0), 2.6, 3.0, 2.4, 0, -0.6, 2.26, { cols: 3 });
        K.tower(g, k1(m, wallC, 0), 1.8, 1.8, 1.8, 0, -0.6, 5.26, { ground: false, cols: 2 });
        K.cone(g, roof, 1.4, 1.0, 0, 7.06, -0.6, 4, Math.PI / 4); K.sph(g, m.gold, 0.1, 0, 8.1, -0.6);
        top = 8.3;
      } else {
        K.cyl(g, m.c(TOY.cream, 0.6), 1.25, 1.25, 4.8, 0, 2.26, -0.6, 20);
        for (let y = 2.6; y < 6.9; y += 0.5) K.cyl(g, m.win, 1.27, 1.27, 0.24, 0, y, -0.6, 20);
        K.cyl(g, accent, 1.35, 1.35, 0.2, 0, 7.06, -0.6, 20); K.dome(g, m.win, 1.0, 0, 7.26, -0.6, 0.5);
        top = 7.9;
      }
    }
  }
  toyDress(g, m);
  return top + 0.06;
}

/** A plain wall material in a colour. */
function k1(m: ModelMats, c: string, _w: number): THREE.Material { return m.c(c, 0.8); }
