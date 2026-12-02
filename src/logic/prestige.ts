// One way to start over for a lasting bonus (Buildaroo): move to a new island, for Sky Gems.
// (There used to be two: a New Era for Sky Gems, and a new island after the finale for +25%
// per island. Players found two "start over" buttons confusing, so they are one now.)
//
//  - Before the finale, an early move: the businesses, homes and districts start over (what a
//    New Era did) and the player gets the Sky Gems their earnings are worth. City Hall's level,
//    the town's name and Pip's story come along.
//  - After the finale (logic/island.ts), the full move: the whole town and the story start
//    over, for the same earned gems plus a finishing bonus of gems worth +25% on everything.
//
// Every Sky Gem adds GEM_BONUS to every business, the one bonus for both. The gems from
// finished islands are counted on their own (`isleGems`), so they never lower what earnings
// are worth in gems later. Skyrise keeps its New Era as it was (it has no islands to finish).
import { ERA_SCALE, GEM_BONUS } from "../data/tycoon";
import { ISLAND_BONUS } from "../data/story";
import type { SaveData } from "./save";

/** Sky Gems everything earned so far is worth (all eras and islands). */
export const gemsFromEarnings = (lifetime: number): number => Math.floor(10 * Math.sqrt(Math.max(0, lifetime) / ERA_SCALE));

/** The gems already collected from earnings (not from finishing islands). */
export const earnedGemsHeld = (s: SaveData): number => Math.max(0, s.tycoon.gems - (s.isleGems ?? 0));

/** Gems a move gives for earnings now (both kinds of move pay these). */
export const moveGems = (s: SaveData): number => Math.max(0, gemsFromEarnings(s.tycoon.lifetime) - earnedGemsHeld(s));

/** The finishing bonus for `islands` islands on top of `gems` gems: enough gems for every
 *  business to earn ISLAND_BONUS more per island than with `gems` alone. */
export const finishGems = (gems: number, islands = 1): number =>
  islands > 0 ? Math.ceil((1 / GEM_BONUS + Math.max(0, gems)) * ISLAND_BONUS * islands - 1e-9) : 0;

/** What the gems add to every business, as a whole percentage. */
export const gemPct = (gems: number): number => Math.round(Math.max(0, gems) * GEM_BONUS * 100);

/** Moves to a new island so far (early ones and finished islands). */
export const movesMade = (s: SaveData): number => Math.max(0, s.tycoon.eras) + Math.max(0, s.islands ?? 0);

/** What a move would give now: `full` after the finale. */
export interface MovePlan { full: boolean; earned: number; bonus: number; gems: number; before: number; after: number }
export function movePlan(s: SaveData, full: boolean): MovePlan {
  const earned = moveGems(s), bonus = full ? finishGems(s.tycoon.gems + earned) : 0, gems = earned + bonus;
  return { full, earned, bonus, gems, before: gemPct(s.tycoon.gems), after: gemPct(s.tycoon.gems + gems) };
}

/** Old saves (before the two were one): every finished island's +25% becomes Sky Gems worth
 *  at least as much, so nothing earns less after the update. Returns the gems added. */
export function mergeIslandBonus(s: SaveData, rawIsleGems: unknown): number {
  if (typeof rawIsleGems === "number" && Number.isFinite(rawIsleGems)) {
    // (Already merged: kept as it was, never more than the gems held.)
    s.isleGems = Math.max(0, Math.min(s.tycoon.gems, Math.floor(rawIsleGems)));
    return 0;
  }
  const add = finishGems(s.tycoon.gems, s.islands ?? 0);
  s.tycoon.gems += add;
  s.isleGems = add;
  return add;
}
