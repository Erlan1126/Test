// Which island look a save is on (data/isles.ts): picked from the island's number alone, so
// it's the same on every device and needs nothing new in the save. The number is the one the
// game shows ("Island 3"): every move to a new island so far, plus one. The first island has
// no look (the green meadow it always was).
import { HAS_CITY } from "../edition";
import { isleFor, type IsleNow } from "../data/isles";
import { movesMade } from "./prestige";
import type { SaveData } from "./save";

/** The number of the island the town is on (1 for the first). */
export const islandNumber = (s: SaveData): number => movesMade(s) + 1;
/** This island's look, or null (the first island, or Skyrise). */
export const isleNow = (s: SaveData): IsleNow | null => (HAS_CITY ? isleFor(islandNumber(s)) : null);
/** The next island's look (for the offer to move), or null. */
export const isleNext = (s: SaveData): IsleNow | null => (HAS_CITY ? isleFor(islandNumber(s) + 1) : null);

/** Pip's line for this island in chapter `i`'s introduction, or "". */
export const isleLine = (s: SaveData, i: number): string => isleNow(s)?.lines[i] ?? "";
/** Pip's hello on this island's first day, or "" (the usual line). */
export const isleHello = (s: SaveData): string => isleNow(s)?.hello ?? "";
