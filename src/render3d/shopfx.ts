// Little moments at the businesses: steam curling up from the café's, the bakery's and the
// pizza place's roofs. One InstancedMesh of soft puffs for the whole town (one draw): each
// puff rises, swells and drifts with the breeze, then shrinks away and starts again.
// Less motion: the puffs stand still, a soft plume. Low graphics: fewer puffs per roof.
import * as THREE from "three";
import { lifeStill as still } from "./citizens";

export interface SteamSource { x: number; y: number; z: number; /** puffs' size */ s: number }

/** How many puffs a roof gets. */
export function steamPuffs(low: boolean): number { return low ? 3 : 6; }

export function addSteam(parent: THREE.Object3D, sources: SteamSource[], low: boolean): { tick(t: number, night: number): void; count: number } {
  const per = steamPuffs(low), n = sources.length * per;
  if (!n) return { tick: () => {}, count: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 1, transparent: true, opacity: 0.62, depthWrite: false, emissive: 0x6a5a4a, emissiveIntensity: 0.25 });
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 1), mat, n);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
  im.userData.dynamic = true;
  im.renderOrder = 2;
  parent.add(im);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const LIFE = 3.4;
  let first = true;
  return {
    count: n,
    tick(t, night) {
      const calm = still();
      if (calm && !first) return;
      first = false;
      // (A little paler at night, against the dark sky.)
      mat.opacity = 0.62 - night * 0.2;
      for (let s = 0; s < sources.length; s++) {
        const src = sources[s];
        for (let k = 0; k < per; k++) {
          // Each puff is on its own point of the cycle; in less motion, a fixed plume.
          const f = calm ? (k + 0.5) / per : (((t + s * 1.3) / LIFE + k / per) % 1 + 1) % 1;
          const rise = f * 1.3, drift = f * f * 0.5;
          p.set(src.x + drift + Math.sin(t * 1.3 + k) * 0.04 * f, src.y + rise, src.z - drift * 0.6);
          // Swell as it rises, then shrink away near the top.
          const size = src.s * (0.45 + f * 1.1) * Math.min(1, (1 - f) * 3.5);
          m4.compose(p, q.identity(), sc.setScalar(Math.max(0.001, size)));
          im.setMatrixAt(s * per + k, m4);
        }
      }
      im.instanceMatrix.needsUpdate = true;
    },
  };
}
