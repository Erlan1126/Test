// The island's edge as a chunky diorama cliff: stepped strata of topsoil, warm earth, a pale
// sandstone band and deeper rock, each layer set back a little from the one above (so every
// step catches the light), warm on every island (a theme's own rock tints them, but they stay
// earthy, never cold blue-grey or purple).
import * as THREE from "three";

/** The warm stone every cliff leans toward. */
const WARM_ROCK = "#ad8a6c", WARM_DARK = "#6e5040";

/** An island's rock colour, warmed (dark: the deeper, shadowed rock). */
export function cliffRock(rock: string, dark = false): string {
  const c = new THREE.Color(rock).lerp(new THREE.Color(WARM_ROCK), 0.6);
  if (dark) c.lerp(new THREE.Color(WARM_DARK), 0.55);
  return "#" + c.getHexString();
}

/** One layer of the cliff: how far in from the coast (negative), its top and thickness, and
 *  its material ("earth", "rock", "dark" for the town's shared ones, or a colour). */
export interface Stratum { inset: number; top: number; depth: number; m: "earth" | "rock" | "dark" | string }

/** The cliff's layers under the grass lip, top to bottom (about 2.2 deep in all). */
export function cliffStrata(dirt: string, rock: string): Stratum[] {
  const topsoil = "#" + new THREE.Color(dirt).lerp(new THREE.Color("#4e3626"), 0.6).getHexString();
  const sand = "#" + new THREE.Color(cliffRock(rock)).lerp(new THREE.Color("#e2c69a"), 0.5).getHexString();
  return [
    { inset: -0.03, top: -0.12, depth: 0.16, m: topsoil },
    { inset: -0.08, top: -0.28, depth: 0.5, m: "earth" },
    { inset: -0.16, top: -0.78, depth: 0.36, m: sand },
    { inset: -0.24, top: -1.14, depth: 0.5, m: "rock" },
    { inset: -0.36, top: -1.64, depth: 0.6, m: "dark" },
  ];
}
