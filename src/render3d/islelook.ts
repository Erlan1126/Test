// Each later island's signature spot on the City Hall's lawn (data/isles.ts): a skating pond
// in the snow, an oasis in the canyon, a lily pond with flamingos in the jungle, a harvest
// stand in the autumn. A handful of simple shapes each, in the town's own style; nothing
// here moves except what's cheap, and Smooth graphics leave out the small extras.
import * as THREE from "three";
import type { IsleId } from "../data/isles";
import { gfxLow, lowSeg } from "./quality";
import { pumpkins } from "./winter";

type Own = <T extends THREE.Material>(m: T) => T;
const std = (c: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });

/** Builds the island's spot at (x, z) on ground height y (about 1.2 across). `tree` plants one of
 *  the town's trees (it joins the town's tree batch). Returns its little animation, if any. */
export function isleSpot(id: IsleId, g: THREE.Object3D, x: number, y: number, z: number, own: Own,
  tree: (kind: "palm" | "pine" | "maple", x: number, z: number, s: number, seed: number) => void, water: THREE.Material): ((t: number, night: number) => void) | null {
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; };
  const low = gfxLow(), seg = lowSeg(20, 10);
  switch (id) {
    case "frost": {
      // A frozen pond with a snowy rim, and a little cocoa hut beside it.
      add(new THREE.CylinderGeometry(0.62, 0.66, 0.06, seg).translate(x, y + 0.03, z), own(std("#f4f8fc", { roughness: 0.95 })));
      add(new THREE.CylinderGeometry(0.52, 0.52, 0.03, seg).translate(x, y + 0.06, z), own(std("#bfe6f6", { roughness: 0.08, metalness: 0.2 })));
      const hut = new THREE.Group();
      hut.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.26).translate(0, 0.15, 0), own(std("#a0623a"))));
      hut.add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 4).rotateY(Math.PI / 4).translate(0, 0.4, 0), own(std("#c8323a", { roughness: 0.6 }))));
      // (A big mug on the roof: hot cocoa sold here.)
      hut.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10).translate(0, 0.55, 0), own(std("#ffffff", { roughness: 0.4 }))));
      hut.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 10).translate(0, 0.6, 0), own(std("#5a3018"))));
      hut.position.set(x + 0.55, y, z - 0.5);
      hut.traverse(o => { (o as THREE.Mesh).castShadow = true; });
      g.add(hut);
      if (!low) tree("pine", x - 0.6, z - 0.45, 0.42, 3);
      return null;
    }
    case "canyon": {
      // An oasis: a round pool in a ring of sand, palms leaning over it, a few red rocks.
      add(new THREE.CylinderGeometry(0.68, 0.72, 0.05, seg).translate(x, y + 0.025, z), own(std("#f0d4a0", { roughness: 1 })));
      add(new THREE.CylinderGeometry(0.5, 0.5, 0.04, seg).translate(x, y + 0.05, z), water);
      tree("palm", x - 0.45, z - 0.35, 0.5, 5);
      tree("palm", x + 0.5, z - 0.2, 0.42, 9);
      if (!low) tree("palm", x + 0.1, z + 0.55, 0.36, 13);
      const rock = own(std("#b0603a", { roughness: 1, flatShading: true }));
      for (const [a, b, s] of [[-0.6, 0.35, 0.12], [0.62, 0.32, 0.09], [0.35, -0.6, 0.1]]) add(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.7, 1).translate(x + a, y + s * 0.5, z + b), rock);
      return null;
    }
    case "jungle": {
      // A lily pond with two pink flamingos, in a ring of beach sand under the palms.
      add(new THREE.CylinderGeometry(0.66, 0.7, 0.05, seg).translate(x, y + 0.025, z), own(std("#f4e2b0", { roughness: 1 })));
      add(new THREE.CylinderGeometry(0.56, 0.56, 0.04, seg).translate(x, y + 0.05, z), water);
      const pad = own(std("#3f9a3a", { roughness: 0.7 }));
      for (let k = 0; k < (low ? 3 : 6); k++) { const a = k * 2.1, r = 0.18 + (k % 3) * 0.11; add(new THREE.CircleGeometry(0.08 + (k % 2) * 0.03, 8, 0.4, Math.PI * 1.8).rotateX(-Math.PI / 2).translate(x + Math.cos(a) * r, y + 0.075, z + Math.sin(a) * r), pad); }
      const pink = own(std("#ff8ab8", { roughness: 0.6 })), leg = own(std("#e0608a"));
      for (const [fx, fz, ry] of [[0.18, 0.1, 0.4], [-0.2, -0.15, 2.4]]) {
        const f = new THREE.Group();
        f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4).translate(0, 0.11, 0), leg));
        f.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).scale(1.4, 0.9, 0.9).translate(0, 0.25, 0), pink));
        f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.16, 5).rotateZ(-0.3).translate(0.1, 0.34, 0), pink));
        f.add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4).translate(0.13, 0.42, 0), pink));
        f.position.set(x + fx, y + 0.05, z + fz);
        f.rotation.y = ry;
        g.add(f);
      }
      tree("palm", x - 0.55, z + 0.45, 0.42, 7);
      tree("palm", x + 0.6, z - 0.4, 0.48, 11);
      if (!low) tree("palm", x - 0.62, z - 0.3, 0.36, 15);
      return null;
    }
    case "autumn": {
      // A harvest stand: a wooden stall with a striped roof, pumpkins and hay bales round it.
      const wood = own(std("#9a6a3a")), stripe = own(std("#e0782a", { roughness: 0.6 }));
      add(new THREE.BoxGeometry(0.6, 0.22, 0.3).translate(x, y + 0.11, z), wood);
      for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.5, 0.04).translate(x + sx * 0.28, y + 0.25, z - 0.13), wood);
      add(new THREE.BoxGeometry(0.7, 0.04, 0.4).rotateX(0.25).translate(x, y + 0.52, z), stripe);
      // (Apples in a crate on the counter.)
      add(new THREE.BoxGeometry(0.22, 0.06, 0.16).translate(x - 0.12, y + 0.25, z + 0.02), own(std("#c8323a", { roughness: 0.5 })));
      const hay = own(std("#e2b85a", { roughness: 1 }));
      add(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 12).rotateZ(Math.PI / 2).translate(x + 0.55, y + 0.14, z + 0.35), hay);
      if (!low) add(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 12).rotateZ(Math.PI / 2).translate(x - 0.5, y + 0.12, z + 0.42), hay);
      tree("maple", x - 0.55, z - 0.45, 0.4, 11);
      return pumpkins(g, x + 0.1, y, z + 0.4, 0.55, own, low ? 2 : 4);
    }
  }
}
