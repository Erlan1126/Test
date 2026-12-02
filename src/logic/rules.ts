// Pure game rules: speeds, scoring, XP, and the calendar for daily features.
import { clamp } from "../core/util";
import { METERS_PER_FLOOR, MILESTONES, PEOPLE_PER_AREA, PERFECT, PERFECT_TIME, WIND_START } from "../data/constants";
import type { RunSummary } from "./types";

export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * Sliding speed in world units per second. Nearly flat for the first 15 floors so new
 * players can find the rhythm, then it ramps up and tops out around floor 50.
 */
export const floorSpeed = (n: number): number => Math.min(20, 6.5 + n * 0.06 + Math.max(0, n - 15) * 0.32);
/** Rules 4: floors start a little faster and speed up sooner, so a tower is a challenge
 *  from the first floors (Zen keeps the gentle curve above). */
export const floorSpeed4 = (n: number): number => Math.min(20, 7.6 + n * 0.08 + Math.max(0, n - 12) * 0.3);

/** A practice tower (a new player's first towers) slides its floors at 70% speed for six
 *  floors, then eases up to full speed by floor 24. Bot playtests showed the old ramp (full
 *  speed by floor 12) made floors 11 to 20 a cliff: new players' perfect rate fell from 88%
 *  to 42% there. */
export const easySpeed = (n: number): number => (n <= 6 ? 0.7 : n >= 24 ? 1 : 0.7 + (n - 6) * (0.3 / 18));
/** ...and doubles the perfect window up to floor 10, then narrows it back to normal by
 *  floor 30. */
export const easyPerfect = (level: number): number => (level <= 10 ? 2 : level >= 30 ? 1 : 2 - (level - 10) * 0.05);

/** Wind strength (0 to 1) at floor n. It starts at `from` and is full 30 floors later. */
export const windAt = (n: number, from = WIND_START): number => clamp((n - from) / 30, 0, 1);

export const peopleIn = (b: Box): number => Math.round((b.x1 - b.x0) * (b.z1 - b.z0) * PEOPLE_PER_AREA);

/** Perfect drops allow a fixed slice of time rather than distance, so fast floors stay fair. */
export const perfectWindow = (speed: number): number => Math.max(PERFECT, speed * PERFECT_TIME);

export const metersFor = (floors: number): number => floors * METERS_PER_FLOOR;

/** Index of the highest landmark a tower of this height is taller than, or -1. */
export function landmarkIndex(meters: number): number {
  let reached = -1;
  MILESTONES.forEach((ms, i) => { if (meters > ms.m) reached = i; });
  return reached;
}

// ---------- XP and builder levels ----------

/** XP needed to go from level l to the next one. */
/** XP from level `l` to the next: quick early levels (each opens something new, see
 *  features.ts), then a steady climb. */
export const xpNeeded = (l: number): number => (l < 10 ? 15 + 25 * l : 300 + (l - 10) * 120);

/** XP for a finished tower. Every tower earns some; daily towers earn more, Zen towers less. */
export function runXp(run: RunSummary, newBest: boolean): number {
  // Floors and perfect drops, plus a small capped share of the score: scores run into the
  // thousands on tall towers, and an uncapped share let players gain many levels a minute.
  // A small base for every tower, then floors and perfect drops (each capped, so one
  // enormous tower can't jump several levels), a little for the score and a new best.
  let xp = 10 + Math.min(run.floors, 120) * 0.5 + Math.min(run.perfects, 120) * 0.2 + Math.min(20, Math.floor(run.score / 500)) + (newBest ? 15 : 0);
  if (run.mode === "daily") xp *= 1.5;
  // Zen can't be lost, so it earns much less.
  if (run.mode === "zen") xp *= 0.3;
  return Math.round(xp * (run.xpMultiplier ?? 1));
}

/** Adds XP, handling any number of level-ups. Each level gives a star, every fifth gives 3. */
export function addXp(level: number, xp: number, gained: number) {
  xp += gained;
  let ups = 0, stars = 0;
  while (xp >= xpNeeded(level)) {
    xp -= xpNeeded(level);
    level++;
    ups++;
    stars += level % 5 === 0 ? 3 : 1;
  }
  return { level, xp, ups, stars };
}

// ---------- Calendar ----------

/** Day 1 of the daily tower. Daily towers change at midnight UTC so everyone shares one. */
const DAY_ZERO = Date.UTC(2026, 9, 27);

export const dayNumber = (now = Date.now()): number => Math.max(1, Math.floor((now - DAY_ZERO) / 864e5) + 1);
export const dailyEndsIn = (now = Date.now()): number => Math.max(0, DAY_ZERO + dayNumber(now) * 864e5 - now);
export const dailySeed = (day: number): number => day * 7919 + 17;

/**
 * The player's own calendar day, for the daily gift streak. Steps by calendar date rather
 * than 24 hours so daylight-saving days can't skip or repeat a day.
 */
export function dayKey(offset = 0, now = Date.now()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** "5h 12m" or "12m". */
export function duration(ms: number): string {
  const days = Math.floor(ms / 864e5), hrs = Math.floor((ms % 864e5) / 36e5), mins = Math.floor((ms % 36e5) / 6e4);
  if (days) return `${days}d ${hrs}h`;
  return hrs ? `${hrs}h ${mins}m` : `${Math.max(1, mins)}m`;
}

// ---------- Daily gift ----------

/** Stars for each day of a 7-day streak; the cycle repeats after day 7. */
export const GIFTS = [1, 1, 2, 2, 3, 3, 5];
/** Where `streak` falls in a repeating calendar of `len` days (0-based). Any streak, however
 *  long (or broken: NaN, fractions, below 1, from an edited or damaged save) lands on a real
 *  day, so a reward read from it is always one of the calendar's own amounts. */
export const streakDay = (streak: number, len: number): number =>
  Number.isFinite(streak) && streak >= 1 ? (Math.floor(streak) - 1) % len : 0;
/** Never more than the calendar's biggest day (5 stars), however long the streak runs. */
export const giftAmount = (streak: number): number => GIFTS[streakDay(streak, GIFTS.length)];

/** Whether today's gift is waiting, and the streak it would count toward. */
export function giftState(gift: { last: string; streak: number }, now = Date.now()) {
  // (A broken streak in the save, NaN or a fraction, counts as none rather than sticking.)
  const streak = Number.isFinite(gift.streak) && gift.streak > 0 ? Math.floor(gift.streak) : 0;
  if (gift.last === dayKey(0, now)) return { ready: false, streak };
  return { ready: true, streak: gift.last === dayKey(-1, now) ? streak + 1 : 1 };
}
