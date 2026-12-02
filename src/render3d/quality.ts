// How much the graphics can afford on this device: "normal" (everything) or "low" (no
// shadows or glow, fewer pixels, and the purely decorative extras left out).
//
// Anything that builds scenery can ask `gfxLow()` and skip its optional pieces (flocks,
// extra people and cars, little props). The renderer sets it from the Graphics setting
// (Auto / High / Smooth), and the town is rebuilt when it changes.

let low = false;
let version = 0;

/** Simpler graphics right now: builders should leave out the optional extras. */
export function gfxLow(): boolean { return low; }
/** Goes up each time the quality changes (part of the town's rebuild key). */
export function gfxVersion(): number { return version; }
/** How many sides a round piece gets: `n` normally, about half (never under `min`) in low
 *  graphics. Round props are most of the town's triangles, and from the town's camera a
 *  lamp post or a dome with 8 sides reads the same as one with 16. */
export function lowSeg(n: number, min = 4): number {
  return low ? Math.max(Math.min(n, min), Math.round(n / 2)) : n;
}
/** Every `step`th point of a long, smooth outline in low graphics (all of them otherwise). */
export function lowPts<T>(pts: T[], step: number): T[] {
  if (!low || step <= 1 || pts.length < step * 8) return pts;
  return pts.filter((_, i) => i % step === 0);
}
export function setGfxLow(on: boolean): void {
  if (on === low) return;
  low = on;
  version++;
}

/** What the browser tells us about the device (all optional: most browsers hide some). */
export interface DeviceHints {
  /** navigator.hardwareConcurrency */
  cores?: number;
  /** navigator.deviceMemory, in GB (Chrome on Android only). */
  memory?: number;
  /** The graphics chip's name (WEBGL_debug_renderer_info), e.g. "Adreno (TM) 506". */
  gpu?: string;
  userAgent?: string;
  /** The screen's size in CSS pixels (either way round) and its pixel ratio. */
  screenW?: number;
  screenH?: number;
  dpr?: number;
}

/** Graphics chips known to struggle with the town's shadows and glow at full sharpness. */
const SLOW_GPU = [
  /Mali-[234]\d\d/i, /Mali-T[678]\d\d/i, /Mali-G(31|51|52|57)\b/i,
  /Adreno \(TM\) [345]\d\d/i, /Adreno [345]\d\d/i, /Adreno \(TM\) 6[01]\d/i,
  /PowerVR/i, /SwiftShader/i, /llvmpipe/i, /Intel\(R\) HD Graphics [2-5]\d\d\d?\b/i,
];

/** A first guess from what the device says about itself, before a single frame is drawn:
 *  "low" for a phone that's clearly old or small, "normal" otherwise (the measured frame
 *  rate can still step a "normal" phone down later).
 *  iPhones all call their chip "Apple GPU" and hide their memory, so for them the screen
 *  gives it away: the 4.7" and 4" iPhones (6s, 7, 8, SE 1st and 2nd gen) are the oldest
 *  chips still running the app. */
export function deviceTier(h: DeviceHints): "low" | "normal" {
  const ua = h.userAgent ?? "";
  if (h.memory !== undefined && h.memory > 0 && h.memory <= 3) return "low";
  if (h.cores !== undefined && h.cores > 0 && h.cores <= 2) return "low";
  if (h.gpu && SLOW_GPU.some(r => r.test(h.gpu!))) return "low";
  const ios = /iPhone|iPod/.test(ua);
  if (ios && h.screenW && h.screenH) {
    const short = Math.min(h.screenW, h.screenH), long = Math.max(h.screenW, h.screenH);
    // 375x667 at 2x (iPhone 6s/7/8/SE 2nd gen) and 320x568 (SE 1st gen). The bigger
    // "Plus" models (414x736 at 3x) share those chips too.
    if ((short === 375 && long === 667) || (short === 320 && long === 568) || (short === 414 && long === 736)) return "low";
  }
  // An Android phone with four cores or fewer is an entry-level one.
  if (/Android/.test(ua) && h.cores !== undefined && h.cores > 0 && h.cores <= 4) return "low";
  return "normal";
}

/** Reads the hints from this browser (safe anywhere: missing pieces are left out). */
export function readDeviceHints(): DeviceHints {
  const h: DeviceHints = {};
  try {
    const n = navigator as Navigator & { deviceMemory?: number };
    h.cores = n.hardwareConcurrency || undefined;
    h.memory = n.deviceMemory || undefined;
    h.userAgent = n.userAgent;
  } catch { /* no navigator */ }
  try { h.screenW = screen.width; h.screenH = screen.height; h.dpr = devicePixelRatio; } catch { /* no screen */ }
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    if (gl && ext) h.gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { /* no WebGL */ }
  return h;
}

/** The measured check: is this frame rate (over a few seconds) too slow for full graphics?
 *  `best` is the best this device has managed, so a screen capped at 30 fps (battery saver,
 *  Low Power Mode) isn't mistaken for struggling. Under 26 fps is too slow whatever the cap. */
export function slowFrames(fps: number, best: number): boolean {
  return fps < 26 || (fps < 50 && fps < best * 0.8);
}
