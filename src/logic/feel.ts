// How a landing feels: the floor's short fall, its squash, the tower's sway and the camera
// pulling back as the tower grows. Drawing only: none of this touches the rules, scoring or
// replays. Kept here, apart from the renderer, so the curves can be tested directly.
import { clamp } from "../core/util";

/** The sliding floor rides this far (in floors) above the spot it will land on... */
export const HOVER = 0.28;
/** ...and drops onto it in this many seconds, speeding up like a real fall. */
export const FALL_TIME = 0.07;
/** How much the floor squashes on impact (a share of its height), before it springs back. */
const SQUASH = 0.16;
/** The squash rings out as a damped spring: this fast (rad/s) and this quickly gone (1/s). */
const SQUASH_W = 34, SQUASH_DECAY = 11;

/** How far above its resting place the floor that just landed is drawn, in floors,
 *  `t` seconds after the tap. */
export function fallOffset(t: number): number {
  if (t >= FALL_TIME || t < 0) return 0;
  const k = t / FALL_TIME;
  return HOVER * (1 - k * k);
}

/** The landed floor's height scale `t` seconds after the tap: 1 while it falls, then a
 *  squash on impact that springs back through a small stretch and settles at 1. A perfect
 *  drop lands a little softer (it fits cleanly). */
export function squashScale(t: number, perfect = false): number {
  const u = t - FALL_TIME;
  if (u < 0 || t < 0) return 1;
  const a = (perfect ? 0.75 : 1) * SQUASH * Math.exp(-u * SQUASH_DECAY);
  if (a < 0.002) return 1;
  return 1 - a * Math.cos(SQUASH_W * u);
}

/** The tower's sway: the top swings this far at most (world units; a floor starts 10 wide). */
export const SWAY_MAX = 0.5;
/** The sway's swing (rad/s) and how quickly it dies away (1/s): gone in about a second. */
const SWAY_W = 9, SWAY_DECAY = 3.6;

/** How hard a landing sets the tower swaying, as the top's largest swing in world units.
 *  `miss` is how far off center the floor landed, as a share of its width (0 for a perfect
 *  drop); `floors` is the tower's height. Short towers hardly move; tall ones sway more, and
 *  a sloppy landing more than a clean one. */
export function swayKick(miss: number, floors: number): number {
  const tall = clamp((floors - 3) / 27, 0, 1);
  const hit = 0.25 + 0.75 * clamp(miss / 0.35, 0, 1);
  return SWAY_MAX * hit * tall * tall * (3 - 2 * tall);
}

/** The top's swing `t` seconds after a kick of size `amp`: it first leans the way the
 *  weight landed, then rocks back and settles. */
export function swayAt(t: number, amp: number): number {
  if (t < 0 || !amp) return 0;
  const a = amp * Math.exp(-t * SWAY_DECAY);
  return Math.abs(a) < 0.002 ? 0 : a * Math.sin(SWAY_W * t);
}

/** While building, the camera eases back as the tower grows, so a tall tower looks tall:
 *  full size for the first floors, then down to this share by PULL_FLOORS. */
export const PULL_ZOOM = 0.84, PULL_FROM = 5, PULL_FLOORS = 40;

export function playZoom(level: number): number {
  const k = clamp((level - PULL_FROM) / (PULL_FLOORS - PULL_FROM), 0, 1);
  return 1 - (1 - PULL_ZOOM) * k * k * (3 - 2 * k);
}

/** A streak word earns the big label only on round streaks (5, 10, 15...), a penthouse or
 *  fever; the drops between get the small one, so the screen stays calm while you build. */
export function bigWord(combo: number): boolean {
  return combo >= 5 && combo % 5 === 0;
}
