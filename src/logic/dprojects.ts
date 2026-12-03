// District projects: the mid-game's things worth saving for. Each quarter of the city grid
// (Maple Grove, the Seafront, Midtown, the Arts Quarter) can fund three projects of its own,
// each with three levels:
//   Tram stop      the homes on the quarter's lots pay more rent
//   Market square  the shops on the quarter's lots earn more
//   School         families settle in: homes and shops there both earn a little more
// They open at City Hall level 4 (logic/gates.ts GATE_HALL.projects), are bought at once with
// cash (no builder), and stand in one of the quarter's parks (logic/dprojtown.ts says which;
// render3d/projmodels.ts draws them). Prices go up by quarter and by level, so the next one
// always costs from a few minutes to a few hours of earnings as the city grows.
//
// This file is pure numbers with no town model in it, so logic/lotroles.ts can ask it for the
// boosts without an import cycle.
import type { CityDistrict } from "../render3d/citydistricts";

export type ProjKind = "tram" | "market" | "school";
export const PROJ_KINDS: ProjKind[] = ["tram", "market", "school"];
export const PROJ_QUARTERS: CityDistrict[] = ["grove", "seafront", "midtown", "arts"];
/** Levels each project can grow to. */
export const PROJ_MAX = 3;

/** What one level adds, to the homes' rent and to the shops' earnings in the quarter. */
export const PROJ_EFFECT: Record<ProjKind, { home: number; shop: number }> = {
  tram: { home: 0.1, shop: 0 },
  market: { home: 0, shop: 0.2 },
  school: { home: 0.06, shop: 0.06 },
};
export const PROJ_ICON: Record<ProjKind, string> = { tram: "🚋", market: "🧺", school: "🏫" };
export const PROJ_NAME: Record<ProjKind, string> = { tram: "Tram stop", market: "Market square", school: "School" };

/** The first level's price in each quarter (about 20-40 minutes of earnings at the City Hall
 *  level the quarter's projects start mattering), and each project's and level's step up. */
export const PROJ_BASE: Record<CityDistrict, number> = { grove: 3e8, seafront: 6e8, midtown: 5e9, arts: 2e12 };
export const PROJ_KIND_MULT: Record<ProjKind, number> = { tram: 1, market: 1.6, school: 2.5 };
export const PROJ_LEVEL_MULT = 8;

/** Saved: "grove:tram" → level (1-3). */
export type ProjState = Record<string, number>;
export const projId = (q: CityDistrict, k: ProjKind): string => `${q}:${k}`;
export const projLevel = (st: ProjState | undefined, q: CityDistrict, k: ProjKind): number => Math.max(0, Math.min(PROJ_MAX, st?.[projId(q, k)] ?? 0));

/** The price of a project's next level (Infinity once it's at the top). */
export function projPrice(st: ProjState | undefined, q: CityDistrict, k: ProjKind): number {
  const lv = projLevel(st, q, k);
  return lv >= PROJ_MAX ? Infinity : PROJ_BASE[q] * PROJ_KIND_MULT[k] * Math.pow(PROJ_LEVEL_MULT, lv);
}

/** What a quarter's projects add now: to its homes' rent and its shops' earnings (0.1 = +10%). */
export function projBoost(st: ProjState | undefined, q: CityDistrict | ""): { home: number; shop: number } {
  const out = { home: 0, shop: 0 };
  if (!q || !st) return out;
  for (const k of PROJ_KINDS) {
    const lv = projLevel(st, q, k);
    out.home += PROJ_EFFECT[k].home * lv;
    out.shop += PROJ_EFFECT[k].shop * lv;
  }
  return out;
}

/** Every level bought, all quarters (for the daily request's count). */
export const projLevels = (st: ProjState | undefined): number => Object.values(st ?? {}).reduce((a, l) => a + Math.max(0, Math.min(PROJ_MAX, l)), 0);

export function normalizeProj(v: unknown): ProjState | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: ProjState = {};
  for (const [k, l] of Object.entries(v as Record<string, unknown>)) {
    const m = /^([a-z]+):([a-z]+)$/.exec(k);
    if (!m || !PROJ_QUARTERS.includes(m[1] as CityDistrict) || !PROJ_KINDS.includes(m[2] as ProjKind)) continue;
    if (Number.isInteger(l) && (l as number) >= 1) out[k] = Math.min(PROJ_MAX, l as number);
  }
  return Object.keys(out).length ? out : undefined;
}
