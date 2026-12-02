import { describe, expect, it } from "vitest";
import { ALL, BEACH, CIVIC, growGrid } from "../src/render3d/townplan";
import { DISTRICT_HALL, LANDMARK, LANDMARK_HALL, SEAFRONT_PARK, artsCells, districtAt, districtOf, inArts, isGridPark, landmarkCells, quarterOf, shoreCell, type CityDistrict } from "../src/render3d/citydistricts";
import { GATE_HALL } from "../src/logic/gates";
import { sightInfo } from "../src/data/sights";

const MID = 28, LATE = 62;

describe("the city grid's quarters", () => {
  const late = growGrid([], [], 68);

  it("splits the grown city into a Seafront, a Midtown and a Maple Grove, each a good share", () => {
    expect(late.length).toBe(LATE);
    // (Before the Arts Quarter takes its rows out of them at City Hall level 7: below.)
    const n: Record<Exclude<CityDistrict, "arts">, number> = { seafront: 0, midtown: 0, grove: 0 };
    for (const [gx, gz] of late) n[districtOf(gx, gz)]++;
    for (const d of Object.keys(n) as (keyof typeof n)[]) expect(n[d]).toBeGreaterThanOrEqual(14);
    // Mid-game, before the city has spread far, every quarter already has blocks.
    const mid = growGrid([], [], MID);
    for (const d of ["seafront", "midtown", "grove"] as CityDistrict[]) expect(mid.some(([gx, gz]) => districtOf(gx, gz) === d)).toBe(true);
  });

  it("puts each block by where it stands: along the beach, round the City Hall's side, the rest", () => {
    // The back rows, along the beach and the bay, either side of the old town.
    expect(districtOf(-3, 1)).toBe("seafront");
    expect(districtOf(7, 0)).toBe("seafront");
    // The right-hand side, round the City Hall's civic block.
    expect(districtOf(7, 3)).toBe("midtown");
    // The left and the front, away from the sea.
    expect(districtOf(3, 7)).toBe("grove");
    expect(districtOf(-2, 4)).toBe("grove");
    // (Deterministic: the same block is always the same quarter.)
    for (const [gx, gz] of late) expect(districtOf(gx, gz)).toBe(districtOf(gx, gz));
  });

  it("opens each quarter's look at its City Hall level", () => {
    expect(DISTRICT_HALL.grove).toBeLessThan(DISTRICT_HALL.seafront);
    expect(DISTRICT_HALL.seafront).toBeLessThan(DISTRICT_HALL.midtown);
    for (const d of Object.keys(DISTRICT_HALL) as CityDistrict[]) {
      const cell = late.find(([gx, gz]) => quarterOf(gx, gz) === d)!;
      // (The Arts Quarter's rows were Maple Grove's or Midtown's until then.)
      expect(districtAt(cell[0], cell[1], DISTRICT_HALL[d] - 1)).toBe(d === "arts" ? districtOf(cell[0], cell[1]) : "");
      expect(districtAt(cell[0], cell[1], DISTRICT_HALL[d])).toBe(d);
    }
    expect(late.every(([gx, gz]) => districtAt(gx, gz, 1) === "")).toBe(true);
  });

  it("stands each landmark a level later: on one of its quarter's parks, or the Seafront's shore", () => {
    expect(landmarkCells(late, 2).size).toBe(0);
    const lm = landmarkCells(late, 10);
    expect([...lm.values()].sort()).toEqual(["grove", "midtown"]);
    for (const [key, d] of lm) {
      const [gx, gz] = key.split(",").map(Number);
      expect(isGridPark(gx, gz)).toBe(true);
      expect(districtOf(gx, gz)).toBe(d);
      expect(LANDMARK[d].on).toBe("park");
      // (Never on the civic block, the town or the beach.)
      expect([...ALL, ...CIVIC, ...BEACH].some(c => c[0] === gx && c[1] === gz)).toBe(false);
    }
    for (const d of ["grove", "midtown"] as CityDistrict[]) {
      expect([...landmarkCells(late, LANDMARK_HALL[d] - 1).values()]).not.toContain(d);
      expect([...landmarkCells(late, LANDMARK_HALL[d]).values()]).toContain(d);
    }
    // Mid-game (Hall 4), Maple Grove's clock tower is already up; Midtown's stadium comes later.
    expect([...landmarkCells(growGrid([], [], MID), 4).values()]).toEqual(["grove"]);
    // The Seafront's lighthouse goes up beside its block nearest the town's beach.
    expect(shoreCell(late, LANDMARK_HALL.seafront - 1)).toBeNull();
    const sc = shoreCell(late, LANDMARK_HALL.seafront)!;
    expect(districtOf(sc[0], sc[1])).toBe("seafront");
    const d = (c: [number, number]) => Math.hypot(c[0] - BEACH[0][0], c[1] - BEACH[0][1]);
    expect(late.filter(([gx, gz]) => districtOf(gx, gz) === "seafront").every(c => d(c) >= d(sc))).toBe(true);
    expect(sc).toEqual([-2, 0]);
    // (With no room on the shore, it stands on the Seafront's first park instead.)
    expect([...landmarkCells(late, 10, true).values()].sort()).toEqual(["grove", "midtown", "seafront"]);
  });

  it("keeps a landmark where it is as the city grows on", () => {
    const at = (grid: [number, number][]) => Object.fromEntries([...landmarkCells(grid, 10)].map(([k, d]) => [d, k]));
    const a = at(growGrid([], [], 40)), b = at(late);
    for (const d of Object.keys(a)) expect(b[d]).toBe(a[d]);
  });

  it("has a sight card for every landmark", () => {
    for (const d of Object.keys(LANDMARK) as CityDistrict[]) expect(sightInfo(LANDMARK[d].sight)?.name).toBeTruthy();
    expect(sightInfo("skytower")?.name).toBeTruthy();
    expect(sightInfo(SEAFRONT_PARK.sight)?.name).toBeTruthy();
  });
});

describe("the Arts Quarter (City Hall level 7)", () => {
  const late = growGrid([], [], 68);

  it("takes the city's far front rows out of Maple Grove and Midtown when it opens, keeping their landmarks", () => {
    expect(DISTRICT_HALL.arts).toBe(GATE_HALL.arts);
    expect(LANDMARK_HALL.arts).toBe(DISTRICT_HALL.arts + 1);
    const rows = late.filter(([gx, gz]) => inArts(gx, gz));
    expect(rows.length).toBeGreaterThanOrEqual(8);
    for (const [gx, gz] of rows) {
      expect(districtOf(gx, gz)).not.toBe("seafront");
      expect(districtAt(gx, gz, DISTRICT_HALL.arts - 1)).toBe(districtOf(gx, gz));
      expect(districtAt(gx, gz, DISTRICT_HALL.arts)).toBe("arts");
    }
    // (The quarters' landmarks stand where they went up.)
    expect([...landmarkCells(late, 6)]).toEqual([...landmarkCells(late, 10)]);
  });

  it("keeps a block for the Rainbow Tower, one for each of its businesses and one for the opera house", () => {
    expect(artsCells(late, DISTRICT_HALL.arts - 1, () => true, 4)).toEqual({ tower: null, biz: [], opera: null });
    const a = artsCells(late, DISTRICT_HALL.arts, () => true, 4);
    const all = [a.tower!, ...a.biz, a.opera!];
    expect(a.biz.length).toBe(4);
    expect(new Set(all.map(c => c.join())).size).toBe(6);
    for (const [gx, gz] of all) { expect(inArts(gx, gz)).toBe(true); expect(isGridPark(gx, gz)).toBe(false); }
    // Never on a block the player has built on: the next free ones instead.
    const built = a.tower!.join();
    const b = artsCells(late, DISTRICT_HALL.arts, (gx, gz) => `${gx},${gz}` !== built, 4);
    expect(b.tower!.join()).not.toBe(built);
    expect([b.tower!, ...b.biz].map(c => c.join())).not.toContain(built);
    // (The same blocks as the city grows on.)
    expect(artsCells(growGrid([], [], 60), DISTRICT_HALL.arts, () => true, 4).tower).toEqual(a.tower);
  });
});
