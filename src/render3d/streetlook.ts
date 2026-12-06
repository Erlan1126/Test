// The town's street surfaces in the toy-diorama look: warm grey-brown asphalt that stays calm
// from far away (a soft grain and gentle mottling, no cracks or patches to read as dirt), and
// cream paving slabs with a clear, even rhythm of joints. Plus the street palette (curbs,
// gutters, road paint, lamp posts) in one place, so the whole street family stays warm.
import * as THREE from "three";

/** The street palette: warm, soft, never pure white, black or cold blue-grey. */
export const STREET = {
  /** Curbs: a warm cream stone, a step lighter than the sidewalk. */
  curb: "#e4d9c6",
  /** The gutter band along each curb: a deeper warm grey. */
  gutter: "#4a433e",
  /** Road paint: warm off-white and butter yellow. */
  paint: 0xf1e9d8,
  yellow: 0xeec25a,
  /** Lamp posts, bench legs and railings: a warm charcoal (not navy). */
  metal: "#4d4643",
  /** The painted ring round a roundabout. */
  ring: 0xc9b89c,
};

/** An island's lawn, eased toward a warm leaf green: lush, but never neon. */
export function softLawn(lawn: string): string {
  const c = new THREE.Color(lawn), hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h - 0.012, Math.min(hsl.s, 0.42), Math.min(hsl.l, 0.56), THREE.SRGBColorSpace);
  return "#" + c.getHexString();
}

const rng = (seed: number) => { let sd = seed; return () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; };

let asphalt: THREE.CanvasTexture | null = null;
/** Warm asphalt (tiles seamlessly; its colour is the texture's, the material stays white). */
export function toyAsphalt(): THREE.CanvasTexture {
  if (asphalt) return asphalt;
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d")!, rnd = rng(7);
  x.fillStyle = "#635b55"; x.fillRect(0, 0, N, N);
  // Big, soft mottling a shade either way (wrapped, so the tile has no seams).
  for (let i = 0; i < 7; i++) {
    const r = 40 + rnd() * 60, ex = rnd() * N, ey = rnd() * N, light = rnd() < 0.5;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const gr = x.createRadialGradient(ex + ox, ey + oy, 0, ex + ox, ey + oy, r);
      gr.addColorStop(0, light ? "rgba(255,240,225,0.05)" : "rgba(40,30,24,0.06)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = gr; x.fillRect(ex + ox - r, ey + oy - r, r * 2, r * 2);
    }
  }
  // Fine aggregate grain, low contrast.
  for (let i = 0; i < 3500; i++) { const v = rnd(); x.fillStyle = v < 0.5 ? `rgba(30,22,18,${0.04 + rnd() * 0.05})` : `rgba(255,244,230,${0.03 + rnd() * 0.04})`; x.fillRect(rnd() * N, rnd() * N, 1 + rnd(), 1 + rnd()); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (asphalt = t);
}

let slabs: THREE.CanvasTexture | null = null;
/** Sidewalk paving: square cream slabs, each a hair different, with soft bevels and even joints. */
export function toyPaving(): THREE.CanvasTexture {
  if (slabs) return slabs;
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d")!, rnd = rng(5);
  const n = 2, w = N / n;
  x.fillStyle = "rgb(176,164,148)"; x.fillRect(0, 0, N, N);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = 222 + Math.floor(rnd() * 10) - 5, X = i * w + 2, Y = j * w + 2, W = w - 4;
    x.fillStyle = `rgb(${v},${v - 7},${v - 18})`; x.fillRect(X, Y, W, W);
    // A soft bevel: light on the top-left edges, a little shade on the bottom-right.
    x.fillStyle = "rgba(255,250,240,0.35)"; x.fillRect(X, Y, W, 2); x.fillRect(X, Y, 2, W);
    x.fillStyle = "rgba(90,74,60,0.16)"; x.fillRect(X, Y + W - 2, W, 2); x.fillRect(X + W - 2, Y, 2, W);
    for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? "80,66,52" : "255,250,240"},${0.04 + rnd() * 0.05})`; x.fillRect(X + rnd() * W, Y + rnd() * W, 1.3, 1.3); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (slabs = t);
}
