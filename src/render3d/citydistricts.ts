// The city grid's own quarters: as the city spreads past the old town, each side of it takes
// on a look of its own, so an hour in, the city isn't the same block over and over.
//   Seafront     the back rows along the beach: palms, bright awnings, pale sandy paving
//   Midtown      the right-hand side round the City Hall: taller glass towers, dark granite
//                paving, tall streetlights
//   Maple Grove  the left and the front, away from the sea: picket fences, trees, gardens
//   Arts Quarter the far front rows (from City Hall level 7, out of Maple Grove's and
//                Midtown's front blocks): painted murals, string lights, terracotta paving,
//                its own four businesses (data/tycoon.ts ARTS_BIZ), the Rainbow Tower going
//                up (logic/skytower.ts), and at level 8 its opera house
// Each opens at a City Hall level, and has a landmark of its own a level later: a lighthouse on
// the Seafront's shore, a stadium and a clock tower on one of Midtown's and Maple Grove's parks. It all follows from where a block stands and the Hall's level, nothing saved, so every
// save (old ones too) gets the same quarters. Plain numbers, no three.js, so it can be tested.
import { ALL, BEACH } from "./townplan";

export type CityDistrict = "seafront" | "midtown" | "grove" | "arts";

/** The City Hall level each quarter takes on its look at (the Arts Quarter's is logic/gates.ts
 *  GATE_HALL.arts, tested to match). */
export const DISTRICT_HALL: Record<CityDistrict, number> = { grove: 2, seafront: 3, midtown: 5, arts: 7 };
/** The City Hall level each quarter's landmark goes up at. */
export const LANDMARK_HALL: Record<CityDistrict, number> = { grove: 3, seafront: 4, midtown: 6, arts: 8 };
/** Each quarter's landmark: which model (placemodels.ts) and its sight card (data/sights.ts).
 *  (The Arts Quarter's opera house stands on a block of its own: artsCells.) */
export const LANDMARK: Record<CityDistrict, { model: "lighthouse" | "stadium" | "clocktower" | "opera"; sight: string; on: "park" | "shore" | "block" }> = {
  seafront: { model: "lighthouse", sight: "th-seafront", on: "shore" },
  midtown: { model: "stadium", sight: "th-midtown", on: "park" },
  grove: { model: "clocktower", sight: "th-grove", on: "park" },
  arts: { model: "opera", sight: "th-arts", on: "block" },
};

/** The middle of the old town, in grid cells. */
const MID = (() => {
  const s = ALL.reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);
  return [s[0] / ALL.length, s[1] / ALL.length] as const;
})();

/** Which of the first three quarters a block of the city grid belongs to, from where it stands
 *  round the old town: the back rows along the beach and the bay (the Seafront), the right-hand
 *  side round the City Hall's corner (Midtown), or the left and the front, away from the sea
 *  (Maple Grove). */
export function districtOf(gx: number, gz: number): Exclude<CityDistrict, "arts"> {
  const dx = gx - MID[0], dz = gz - MID[1];
  if (gz <= 1 || (gz <= 2 && dx < -3)) return "seafront";
  return dx > dz - 1.5 ? "midtown" : "grove";
}

/** In the Arts Quarter's rows: the city's far front, straight out from the old town (the
 *  blocks the city reaches around City Hall level 6 or 7, nearest the camera). */
export function inArts(gx: number, gz: number): boolean {
  const dx = gx - MID[0], dz = gz - MID[1];
  return dz >= 4.5 && dx >= -3.5 && dx <= 6.5;
}

/** Which quarter a block belongs to in the end, the Arts Quarter included (its rows were
 *  Maple Grove's and Midtown's until it opens: districtAt). */
export function quarterOf(gx: number, gz: number): CityDistrict {
  return inArts(gx, gz) ? "arts" : districtOf(gx, gz);
}

/** A block's quarter once the City Hall has opened it ("" while it's still plain city). */
export function districtAt(gx: number, gz: number, hall: number): CityDistrict | "" {
  if (inArts(gx, gz) && hall >= DISTRICT_HALL.arts) return "arts";
  const d = districtOf(gx, gz);
  return hall >= DISTRICT_HALL[d] ? d : "";
}

/** The Arts Quarter's own blocks, once it's open: the Rainbow Tower's (logic/skytower.ts),
 *  one for each of its businesses (in the order they open) and the opera house's (a building
 *  site until City Hall level 8). The first of its plain blocks in the order the city grew
 *  that nothing is built on yet (`free`), so none moves once it's taken and nothing the player
 *  built is ever pulled down. Fewer when the city hasn't reached that far yet. */
export function artsCells(grid: [number, number][], hall: number, free: (gx: number, gz: number) => boolean, nBiz: number): { tower: [number, number] | null; biz: [number, number][]; opera: [number, number] | null } {
  const out = { tower: null as [number, number] | null, biz: [] as [number, number][], opera: null as [number, number] | null };
  if (hall < DISTRICT_HALL.arts) return out;
  const cells = grid.filter(([gx, gz]) => inArts(gx, gz) && !isGridPark(gx, gz) && free(gx, gz));
  out.tower = cells[0] ?? null;
  out.biz = cells.slice(1, 1 + nBiz);
  out.opera = cells[1 + nBiz] ?? null;
  return out;
}

/** Whether a block of the grid is one of its parks (bizcity.ts keeps those as parks; the
 *  same hash it has always used). */
export const isGridPark = (gx: number, gz: number): boolean => Math.abs(gx * 73856093 ^ gz * 19349663) % 6 === 0;

/** The Seafront's landmark when its shore has no room (bought land in the way, often the
 *  Harbor District with its own lighthouse): a big wheel on one of its parks instead. */
export const SEAFRONT_PARK = { model: "ferris" as const, sight: "th-seawheel" };

/** Where the landmarks of the open quarters that stand on a park go: the first of the
 *  quarter's parks in the order the city grew (so it never moves once it's up), or none yet.
 *  `noShore`: the Seafront's shore has no room (bought land in the way), so its landmark
 *  stands on one of its parks too (SEAFRONT_PARK). */
export function landmarkCells(grid: [number, number][], hall: number, noShore = false): Map<string, CityDistrict> {
  const out = new Map<string, CityDistrict>(), done = new Set<CityDistrict>();
  for (const [gx, gz] of grid) {
    if (!isGridPark(gx, gz)) continue;
    // (The first three quarters' landmarks stay where they went up when the Arts Quarter opens.)
    const d = districtOf(gx, gz);
    if (done.has(d) || (LANDMARK[d].on !== "park" && !noShore) || hall < LANDMARK_HALL[d]) continue;
    done.add(d);
    out.set(`${gx},${gz}`, d);
  }
  return out;
}

/** The Seafront block its lighthouse stands beside, out on the shore (once it's up): the one
 *  nearest the town's own beach (townplan.ts BEACH), so it stands where the sand is. */
export function shoreCell(grid: [number, number][], hall: number): [number, number] | null {
  if (hall < LANDMARK_HALL.seafront) return null;
  let best: [number, number] | null = null, bs = Infinity;
  for (const c of grid) {
    if (districtOf(c[0], c[1]) !== "seafront") continue;
    const sc = Math.hypot(c[0] - BEACH[0][0], c[1] - BEACH[0][1]) + c[0] * 0.01;
    if (sc < bs) { bs = sc; best = c; }
  }
  return best;
}
