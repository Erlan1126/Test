// The "for sale" board on an empty lot shows what the player picked for it in the lot chooser
// (ui/purposeui.ts): its little house becomes a tree for a park, or a shopfront for a shop.
// One small panel laid over the board's picture while the lot's card is open: the lot's own
// geometry (merged with the rest of the town) stays as it is.
import * as THREE from "three";

export type SignRole = "park" | "shop";

/** Where a lot's board panel is: the lot's middle (town space) and how the lot is turned. */
export interface BoardAt { x: number; z: number; rot: number }

// (The board's white panel, in the lot's own space: see lotfill.ts "sale".)
// (Its picture's boxes stand 0.04 out of both faces: the panel goes just in front of each, so
// it reads from either side of the board.)
const PANEL = { x: -0.85, y: 0.2 + 0.06 + 0.82 + 0.25, z: 1.55, off: 0.055, w: 1.2, h: 0.5 };

const texCache = new Map<SignRole, THREE.Texture>();
/** The panel's picture: a tree or a shopfront on the left, two lines of "writing" on the right. */
function signTexture(role: SignRole): THREE.Texture {
  const hit = texCache.get(role);
  if (hit) return hit;
  const W = 240, H = 100, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  if (role === "park") {
    g.fillStyle = "#8a5a3a"; g.fillRect(64, 52, 10, 34);
    g.fillStyle = "#2f9a4c"; g.beginPath(); g.arc(69, 40, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#57c46d"; g.beginPath(); g.arc(84, 50, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#9fdc8a"; g.fillRect(30, 84, 80, 8);
  } else {
    g.fillStyle = "#fff3df"; g.fillRect(36, 40, 68, 46);
    g.strokeStyle = "#5a6fd0"; g.lineWidth = 3; g.strokeRect(36, 40, 68, 46);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#2f7bff"; g.fillRect(30 + i * 16, 26, 16, 16); }
    g.fillStyle = "#9fd8ff"; g.fillRect(44, 52, 24, 18);
    g.fillStyle = "#5a3a2a"; g.fillRect(76, 54, 18, 32);
    g.fillStyle = "#ffd23a"; g.fillRect(50, 10, 40, 14);
  }
  g.fillStyle = "#3a3f4a"; g.fillRect(132, 26, 88, 14);
  g.fillStyle = "#9aa0aa"; g.fillRect(138, 52, 70, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(role, tex);
  return tex;
}

/** The panel over one lot's board at a time (`show` each frame: hidden for "" or homes). */
export function roleSign(town: THREE.Object3D): (at: BoardAt | null, role: string) => void {
  let sign: THREE.Group | null = null, mat: THREE.MeshStandardMaterial | null = null;
  let shown = "";
  return (at, role) => {
    const on = !!at && (role === "park" || role === "shop");
    if (!on) { if (sign) sign.visible = false; shown = ""; return; }
    if (!sign || !mat) {
      sign = new THREE.Group();
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
      const geo = new THREE.PlaneGeometry(PANEL.w - 0.02, PANEL.h - 0.02);
      const front = new THREE.Mesh(geo, mat), back = new THREE.Mesh(geo, mat);
      front.position.z = PANEL.off; back.position.z = -PANEL.off; back.rotation.y = Math.PI;
      sign.add(front, back);
      sign.userData.dynamic = true;
      town.add(sign);
    }
    const key = `${at.x},${at.z},${at.rot}|${role}`;
    if (key !== shown) {
      shown = key;
      mat.map = signTexture(role as SignRole);
      mat.needsUpdate = true;
      const c = Math.cos(at.rot), s = Math.sin(at.rot);
      sign.position.set(at.x + PANEL.x * c + PANEL.z * s, PANEL.y, at.z - PANEL.x * s + PANEL.z * c);
      sign.rotation.set(0, at.rot, 0);
    }
    sign.visible = true;
  };
}
