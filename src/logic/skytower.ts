// The Rainbow Tower (Buildaroo, from City Hall level 7): a goal the player can see coming.
// The City Hall's levels take a day or more each from level 7 on, so a tower goes up in the
// Arts Quarter meanwhile, a few floors at a time, a crane on top: one stage for each City Hall
// level from 7 to 10, each about a day of real time (the builders work while the game is
// closed, like every build). Each floor of a stage pays as it's finished (a toast and a few
// coins out of the tower), and the last one tops it out (a card with a bigger reward),
// and the next stage starts with the next City Hall level. After the last stage it stands
// finished, with a spire and a beacon. This is the pure part: the clock, the floors, the
// rewards. ui/skytower.ts shows the moments, render3d/bizcity.ts draws it.
// (No imports but types: the save loads this.)
import type { SaveData } from "./save";

/** How many stages there are (one for each City Hall level from 7 to 10). */
export const TOWER_STAGES = 4;
/** The City Hall level the first stage starts at (the next ones one level after another). */
export const TOWER_HALL = 7;
/** How long one stage takes (real time): about a day. */
export const TOWER_STAGE_MS = 22 * 3600e3;
/** The floors each stage adds. */
export const TOWER_FLOORS = 6;
/** The moments in each stage: one for each floor (the last one tops it out). */
export const TOWER_STEPS = TOWER_FLOORS;
/** What the moments pay: a couple of minutes of earnings on the way, more at the top (in
 *  seconds of earnings), and some crystals for each stage finished. */
export const TOWER_STEP_SECONDS = 45;
export const TOWER_DONE_SECONDS = 360;
export const TOWER_DONE_CRYSTALS = 15;
export const TOWER_MIN_PAY = 1000;

/** What the save keeps: when each stage started (ms), and how many moments have been paid. */
export interface TowerSave {
  at: number[];
  paid: number;
}

/** An old or broken save's tower, made safe (undefined when there was none). */
export function normalizeTower(raw: unknown): TowerSave | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const at = (Array.isArray(r.at) ? r.at : []).filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x > 0).slice(0, TOWER_STAGES);
  // (Each stage starts after the one before.)
  for (let i = 1; i < at.length; i++) if (at[i] < at[i - 1]) at[i] = at[i - 1];
  const paid = typeof r.paid === "number" && Number.isInteger(r.paid) ? Math.max(0, Math.min(at.length * TOWER_STEPS, r.paid)) : 0;
  return { at, paid };
}

/** How far stage i is built, 0 to 1 (0 before it starts). */
export function stageDone(t: TowerSave | undefined, i: number, now: number): number {
  const a = t?.at[i];
  return a === undefined ? 0 : Math.max(0, Math.min(1, (now - a) / TOWER_STAGE_MS));
}

/** The stage being built now (-1 when none: not started, finished, or waiting for the next
 *  City Hall level). */
export function stageNow(t: TowerSave | undefined, now: number): number {
  if (!t || !t.at.length) return -1;
  const i = t.at.length - 1;
  return stageDone(t, i, now) < 1 ? i : -1;
}

/** Floors built so far (a whole number: the tower grows a floor at a time). */
export function towerFloors(t: TowerSave | undefined, now: number): number {
  if (!t) return 0;
  let n = 0;
  for (let i = 0; i < t.at.length; i++) n += Math.floor(stageDone(t, i, now) * TOWER_FLOORS + 1e-9);
  return n;
}

/** The tower is finished: every stage built. */
export const towerFinished = (t: TowerSave | undefined, now: number): boolean => !!t && t.at.length >= TOWER_STAGES && stageDone(t, TOWER_STAGES - 1, now) >= 1;

/** When the stage being built is done (ms), or 0 when none is going up. */
export function stageEnds(t: TowerSave | undefined, now: number): number {
  const i = stageNow(t, now);
  return i < 0 ? 0 : t!.at[i] + TOWER_STAGE_MS;
}

/** A moment to pay: `step` 1 to 5 a floor finished, 6 when the stage is topped out. */
export interface TowerMoment { stage: number; step: number; cash: number; crystals: number }

/** What a moment pays for a city earning `rate` a second. */
export function towerPay(step: number, rate: number): { cash: number; crystals: number } {
  const r = Number.isFinite(rate) && rate > 0 ? rate : 0, top = step >= TOWER_STEPS;
  return { cash: Math.round(Math.max(TOWER_MIN_PAY, r * (top ? TOWER_DONE_SECONDS : TOWER_STEP_SECONDS))), crystals: top ? TOWER_DONE_CRYSTALS : 0 };
}

/** Moves the tower on: starts the first stage at City Hall level 7 and the next one when the
 *  last is finished and the City Hall has gone up again (an old save already past level 7
 *  starts at the first stage, one at a time). Returns the next moment to pay, if any (marked
 *  paid: the caller pays it and shows it). One at a time, so a long time away never piles up
 *  a stack of them. `hall`: the City Hall's level (the caller checks the "tower" gate). */
export function towerTick(s: SaveData, hall: number, now: number, rate: number): TowerMoment | null {
  if (hall < TOWER_HALL) return null;
  const t = (s.skytower ??= { at: [], paid: 0 });
  const i = t.at.length;
  if (i < TOWER_STAGES && hall >= TOWER_HALL + i && (i === 0 || stageDone(t, i - 1, now) >= 1) && t.paid >= i * TOWER_STEPS) t.at.push(now);
  // The next moment not paid yet: reached once its share of the stage is built.
  const k = t.paid, stage = Math.floor(k / TOWER_STEPS), step = (k % TOWER_STEPS) + 1;
  if (stage >= t.at.length || stageDone(t, stage, now) < step / TOWER_STEPS - 1e-9) return null;
  t.paid++;
  return { stage, step, ...towerPay(step, rate) };
}

/** How the town draws the tower now (render3d/bizcity.ts BizCafe.tower): the floors built,
 *  whether a stage is going up (the crane), whether it's all finished. The same until a floor
 *  is added, so the town is rebuilt only then. */
export function towerLook(s: SaveData, now = Date.now()): { floors: number; building: boolean; done: boolean } {
  const t = s.skytower, done = towerFinished(t, now);
  // (Before the first stage starts, and between stages, the crane stands ready.)
  return { floors: towerFloors(t, now), building: !done, done };
}
