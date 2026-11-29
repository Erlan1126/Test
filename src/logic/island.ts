// The end of the story and a reason to play again (Buildaroo). When the last chapter is done
// (City Hall level 11, the capital of the sky) the town throws a finale, a "your city is
// complete!" card sums up the island, and Mayor Pip offers a new island: a fresh town from a
// little hamlet, with every business earning ISLAND_BONUS more for each island finished.
//
// What a new island starts over: cash, businesses and their levels, managers, headquarters,
// cash upgrades and the vault, homes, districts, the floating island, the City Hall and its
// chapters (so Pip's story is told again), the café terrace and the mini milestones; the
// town gets a new name, and a new grand opening.
// What stays: Sky Crystals and everything bought with them (the ×2 booster, builders, island
// decorations, paints), Sky Gems and their New Era bonus, advisors, the decorations owned (put
// away, ready to place again), Mayor Pip's choices, the building book, the city album,
// trophies, memories, postcards, passes, settings and the player's profile.
import { HAS_CITY } from "../edition";
import { CHAPTERS, CHAPTERS_V, homeBuilds } from "../data/chapters";
import { ISLAND_BONUS } from "../data/story";
import { newEraNudge } from "./eranudge";
import { newTycoon, OPENING_MINUTES } from "./tycoon";
import type { SaveData } from "./save";

/** This island's own record: when it began, the time played on it, the lifetime earnings it
 *  started from, and whether its finale has been shown. */
export interface IsleState {
  at: number;
  play: number;
  base: number;
  seen: boolean;
  /** The names of the islands finished before this one, oldest first. */
  names: string[];
}
export const newIsle = (at = 0, base = 0): IsleState => ({ at, play: 0, base, seen: false, names: [] });

/** A save's island record, made safe (missing on saves from before: the island began when the
 *  game did, and none of its play time was counted yet). */
export function normalizeIsle(raw: unknown, lifetime: number): IsleState {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0);
  return {
    at: n(o.at),
    play: n(o.play),
    base: Math.min(n(o.base), Math.max(0, lifetime)),
    seen: o.seen === true,
    names: Array.isArray(o.names) ? o.names.filter((x): x is string => typeof x === "string" && x.length <= 24).slice(-50) : [],
  };
}
/** The islands finished, made safe. */
export const normalizeIslands = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(999, Math.floor(v))) : 0);

/** Every chapter done: the city is complete (the city game only). */
export const cityComplete = (s: SaveData): boolean => HAS_CITY && (s.chapters?.done ?? 0) >= CHAPTERS.length;

/** What the finished islands add to every business's earnings (×). */
export const islandMult = (s: SaveData): number => 1 + ISLAND_BONUS * Math.max(0, s.islands ?? 0);
/** The same, as a whole percentage (+25, +50...); 0 before the first island is done. */
export const islandPct = (islands: number): number => Math.round(ISLAND_BONUS * Math.max(0, islands) * 100);

/** The longest a single tick of the play clock counts (a phone asleep is not play). */
export const PLAY_STEP_MAX = 60e3;
/** Counts time played on this island. */
export function addPlay(s: SaveData, ms: number): void {
  if (!(ms > 0)) return;
  s.isle ??= newIsle();
  s.isle.play += Math.min(PLAY_STEP_MAX, ms);
}

export interface CityStats {
  playMs: number;
  businesses: number;
  homes: number;
  districts: number;
  golden: number;
  earned: number;
  managers: number;
  islands: number;
}
/** The "your city is complete!" card's numbers, for this island. */
export function cityStats(s: SaveData): CityStats {
  const ty = s.tycoon;
  return {
    playMs: s.isle?.play ?? 0,
    businesses: Object.values(ty.levels).filter(l => l > 0).length,
    homes: homeBuilds(s),
    districts: s.land.length,
    golden: ty.goldenAll ?? 0,
    earned: Math.max(0, ty.lifetime - (s.isle?.base ?? 0)),
    managers: ty.managers.length,
    islands: s.islands ?? 0,
  };
}

/** Starts a new island, once the city is complete: see the top of this file for what starts
 *  over and what stays. Returns false (and changes nothing) before the last chapter. */
export function newIsland(s: SaveData, now = Date.now()): boolean {
  if (!cityComplete(s)) return false;
  const old = s.tycoon;
  // (What was earned on this island, kept for good: the New Era's gems come from it.)
  s.tycoon = {
    ...newTycoon(),
    lifetime: old.lifetime, gems: old.gems, eras: old.eras, boost: old.boost,
    advisors: [...old.advisors], picks: old.picks, builders: old.builders,
    econ: old.econ, speedups: old.speedups, goals: old.goals, golden: old.golden,
    // (The first steps were learned on the first island.)
    tips: Math.max(3, old.tips), last: now,
  };
  s.chapters = { done: 0, seen: -1, v: CHAPTERS_V };
  s.props = {};
  s.land = [];
  s.annex = { pick: "" };
  // (The decorations stay the player's, put away: they go up again on the new island.)
  s.placed = Object.fromEntries(Object.keys(s.placed).map(k => [k, ""]));
  s.cafe = { ...s.cafe, terrace: 0, done: [] };
  s.bonusMarks = [];
  s.eraNudge = newEraNudge();
  const names = [...(s.isle?.names ?? []), s.cityName].filter(Boolean).slice(-50);
  s.islands = (s.islands ?? 0) + 1;
  s.isle = { ...newIsle(now, old.lifetime), names };
  // A new island gets a new name (Pip asks for it again at City Hall level 2).
  s.cityName = "";
  s.seenFeatures = s.seenFeatures.filter(f => f !== "name-city");
  // (And a grand opening, as the first island had: everything earns double for a while.)
  s.tycoon.opening = now + OPENING_MINUTES * 60e3;
  return true;
}
