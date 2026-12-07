// The town's traffic rules (bizcity.ts drives the cars): at a crossing of three or more
// streets the lights take turns, one direction at a time, with a moment of all-red between,
// and a car coming up to a red light waits at the stop line (the cars behind queue up behind
// it). Roundabouts and simple bends have no lights: the cars just go round.

/** How long one full cycle of a crossing's lights takes, in seconds. */
export const LIGHT_CYCLE = 11;

/** The light a car coming along direction `d` (a street step, [±1, 0] or [0, ±1]) meets at
 *  crossing (i, j) at time t: green for one direction, then all red, then the other. */
export function lightFor(i: number, j: number, d: [number, number], t: number): "green" | "red" {
  // (Each crossing starts at its own point in the cycle, so the town doesn't stop all at once.)
  const off = (((i * 7 + j * 13) % LIGHT_CYCLE) + LIGHT_CYCLE) % LIGHT_CYCLE;
  const k = (((t + off) % LIGHT_CYCLE) + LIGHT_CYCLE) % LIGHT_CYCLE, half = LIGHT_CYCLE / 2;
  const alongX = d[0] !== 0;
  // 0 .. half-1: along x goes; half-1 .. half: all red; half .. end-1: along z; then all red.
  if (alongX) return k < half - 1 ? "green" : "red";
  return k >= half && k < LIGHT_CYCLE - 1 ? "green" : "red";
}

/** Whether a car must wait at the stop line before crossing (i, j): only crossings with
 *  three or more streets have lights, and never a roundabout. */
export function mustStop(i: number, j: number, d: [number, number], t: number, ways: number, round: boolean): boolean {
  if (ways < 3 || round) return false;
  return lightFor(i, j, d, t) === "red";
}
