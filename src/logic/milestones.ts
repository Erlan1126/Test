// Population milestones (Buildaroo): when the town's people pass each mark, the camera flies
// over the whole town, fireworks go up, and the city gets Sky Crystals.
import { CHAPTERS, chapterIndex, chapterReady, goalDone } from "../data/chapters";
import { LAND, type LandId } from "../data/land";
import { BUSINESSES } from "../data/tycoon";
import { HAS_CITY } from "../edition";
import { townPeople } from "./props";
import type { SaveData } from "./save";
import { bankCap, earn, perSecond } from "./tycoon";

export const PEOPLE_MILESTONES: { at: number; crystals: number }[] = [
  { at: 250, crystals: 5 },
  { at: 1000, crystals: 10 },
  { at: 2500, crystals: 15 },
  { at: 5000, crystals: 20 },
  { at: 10000, crystals: 30 },
  { at: 20000, crystals: 40 },
  { at: 35000, crystals: 50 },
  { at: 50000, crystals: 75 },
  { at: 75000, crystals: 100 },
  { at: 100000, crystals: 150 },
];

/** Marks passed so far. */
export const milestonesPassed = (s: SaveData): number => PEOPLE_MILESTONES.filter(m => townPeople(s) >= m.at).length;

/** The next milestone not yet reached, if any. */
export const nextMilestone = (s: SaveData) => PEOPLE_MILESTONES.find(m => townPeople(s) < m.at);

/** A milestone just passed (paid; one at a time), or null. A save from before milestones
 *  starts at the marks it has already passed, without paying them. */
export function checkMilestone(s: SaveData): { at: number; crystals: number } | null {
  const n = milestonesPassed(s);
  if (s.peopleMilestone < 0) { s.peopleMilestone = n; return null; }
  if (n <= s.peopleMilestone) return null;
  const m = PEOPLE_MILESTONES[s.peopleMilestone];
  s.peopleMilestone++;
  s.crystals += m.crystals;
  return m;
}

// ---------- Mini milestones between City Hall levels (the city game) ----------
// A City Hall level takes a while to earn, so the steps on the way pay too: each of the
// chapter's goals finished pays a few minutes' earnings, and a district with every one of its
// businesses open pays a bigger bonus (and a parade goes by, in Winter Lights). Each is paid
// once; s.bonusMarks keeps which ("g:<chapter>:<goal>", "d:<district>").

/** A finished City Hall goal pays this many minutes of the city's base earnings... */
export const GOAL_BONUS_MINUTES = 3;
/** ...a completed district this many, and some Sky Crystals. */
export const DISTRICT_BONUS_MINUTES = 15, DISTRICT_BONUS_CRYSTALS = 20;
/** The smallest cash bonus (a young city still gets something). */
export const BONUS_FLOOR = 200;

export type CityBonus =
  | { kind: "goal"; key: string; cash: number; crystals: 0; goal: number }
  | { kind: "district"; key: string; cash: number; crystals: number; land: LandId; name: string };

/** The districts with every one of their businesses open. */
export const districtsComplete = (s: SaveData): LandId[] =>
  LAND.filter(l => s.land.includes(l.id) && BUSINESSES.some(b => b.land === l.id) && BUSINESSES.filter(b => b.land === l.id).every(b => (s.tycoon.levels[b.id] ?? 0) > 0)).map(l => l.id);

/** The bonuses earned so far that count now, in order: the goals finished in the chapter on
 *  now, while it isn't finished (its level-up is the reward then), and the districts complete.
 *  The first chapter's goals are the first minutes' steps and pay nothing extra. */
function bonusesEarned(s: SaveData): string[] {
  const out: string[] = [];
  const ci = chapterIndex(s), c = CHAPTERS[ci];
  if (c && ci >= 1 && !chapterReady(s)) c.goals.forEach((g, i) => { if (goalDone(s, g)) out.push(`g:${ci}:${i}`); });
  for (const l of districtsComplete(s)) out.push(`d:${l}`);
  return out;
}

/** The cash `minutes` of the city's base earnings are worth. */
export const bonusCash = (s: SaveData, minutes: number, now = Date.now()): number =>
  // (Capped like a level-up: never more than half the bank, beyond the floor.)
  Math.round(Math.min(Math.max(BONUS_FLOOR, perSecond(s, now, false) * 60 * minutes), Math.max(BONUS_FLOOR, bankCap(s))));

/** A mini milestone just reached (paid; one at a time), or null. The city game only. A save
 *  from before mini milestones starts with the ones it already has, without paying them. */
export function checkCityBonus(s: SaveData, now = Date.now()): CityBonus | null {
  if (!HAS_CITY) return null;
  const earned = bonusesEarned(s);
  if (!s.bonusMarks) { s.bonusMarks = earned; return null; }
  const key = earned.find(k => !s.bonusMarks!.includes(k));
  if (!key) return null;
  // (Goals of chapters gone by aren't kept: the list stays short.)
  const ci = chapterIndex(s);
  s.bonusMarks = [...s.bonusMarks.filter(k => k.startsWith("d:") || k.startsWith(`g:${ci}:`)), key];
  if (key.startsWith("d:")) {
    const land = key.slice(2) as LandId, cash = bonusCash(s, DISTRICT_BONUS_MINUTES, now);
    earn(s, cash);
    s.crystals += DISTRICT_BONUS_CRYSTALS;
    return { kind: "district", key, cash, crystals: DISTRICT_BONUS_CRYSTALS, land, name: LAND.find(l => l.id === land)?.name ?? land };
  }
  const cash = bonusCash(s, GOAL_BONUS_MINUTES, now);
  earn(s, cash);
  return { kind: "goal", key, cash, crystals: 0, goal: Number(key.split(":")[2]) };
}
