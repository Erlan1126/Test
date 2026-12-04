// Easing curves shared by the 3D town's moments (the motion pass, docs/BUILDAROO-ANIMATIONS.md),
// so a building rising, a bounce on a buy and the City Hall going up all move the same way.
// Every function takes k from 0 to 1.

export const clamp01 = (k: number): number => (k < 0 ? 0 : k > 1 ? 1 : k);
export const easeOutCubic = (k: number): number => 1 - Math.pow(1 - clamp01(k), 3);
export const easeInOutSine = (k: number): number => -(Math.cos(Math.PI * clamp01(k)) - 1) / 2;
/** Past the end by about 10% (c = 1.70158), then back. */
export const easeOutBack = (k: number, c = 1.70158): number => { const x = clamp01(k) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

/** A height that springs: 0 → past 1 → settles at 1 (a building rising out of the ground).
 *  `over` is how far past it goes (0.12 = 12%). */
export function riseSpring(k: number, over = 0.12): number {
  k = clamp01(k);
  if (k >= 1) return 1;
  // Up fast (ease-out to 1 + over by 55%), then a damped settle.
  if (k < 0.55) return (1 + over) * easeOutCubic(k / 0.55);
  const u = (k - 0.55) / 0.45;
  return 1 + over * Math.cos(u * Math.PI * 1.5) * Math.pow(1 - u, 2);
}

/** Squash and stretch that keeps the volume: a height factor `y` gives the width factor. */
export const keepVolume = (y: number): number => 1 / Math.sqrt(Math.max(0.05, y));

/** A bounce on a building, k from 0 to 1: a quick squash (the anticipation), a stretch up
 *  past its height, then a damped settle. Returns the height factor (1 = at rest). */
export function bounce(k: number, amp: number): number {
  k = clamp01(k);
  if (k >= 1) return 1;
  // 0-15%: squash down (the anticipation).
  if (k < 0.15) return 1 - amp * 0.6 * Math.sin((k / 0.15) * Math.PI / 2);
  // Then a spring from that squash: up past its height, a smaller dip, settle.
  const u = (k - 0.15) / 0.85, w = u * Math.PI * 2.5;
  return 1 + amp * (-0.6 * Math.cos(w) + 1.3 * Math.sin(w)) * Math.pow(1 - u, 2);
}

/** A soft breath (a building that just sold): up a little and back, once. */
export const breath = (k: number, amp: number): number => (k <= 0 || k >= 1 ? 1 : 1 + amp * Math.sin(Math.PI * clamp01(k)) * (1 - clamp01(k) * 0.3));
