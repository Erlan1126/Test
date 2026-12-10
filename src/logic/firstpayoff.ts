// A new Skyrise player's first finished tower: what it changed in Cloudreach, and the one
// next target to climb for. Shown once, on that tower's results card (see App.showOver).
import { CHAPTERS, chapterIndex, goalDone, type ChapterGoal } from "../data/chapters";
import type { Mode } from "./types";
import type { SaveData } from "./save";

/** True for the run that earns the first-tower card: Skyrise's own first Classic tower, not
 *  a stage, and only once per save (a reload or another tower never shows it again). Call it
 *  after the run is counted (profile.towers already includes it). */
export function firstPayoffDue(s: SaveData, mode: Mode, challenge: boolean, hasCity: boolean): boolean {
  return !hasCity && !s.firstPayoff && mode === "classic" && !challenge && s.profile.towers === 1;
}

/** The one next target for the card: the current chapter's first unmet tower goal, height
 *  before tower count (the Cloudreach plan's own steps, so the card and Zephyr's strip agree).
 *  Null when no tower goal is left in this chapter. */
export function nextTowerGoal(s: SaveData): { goal: ChapterGoal; have: number } | null {
  const c = CHAPTERS[chapterIndex(s)];
  if (!c) return null;
  const open = c.goals.filter(g => !goalDone(s, g));
  const g = open.find(x => x.kind === "height") ?? open.find(x => x.kind === "towers");
  return g ? { goal: g, have: g.have(s) } : null;
}
