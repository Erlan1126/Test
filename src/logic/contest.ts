// Buildaroo's weekly contest: "Most grown this week". Every city's score is the people it
// gained since Monday 00:00 UTC (the same weeks as data/events weekIndex), so a new town
// with room to grow can beat a big old one. The server (server/worker.js) keeps the score:
// each time a city is shared it adds the people gained since the last share, never more
// than a city could really grow in that time. When the week ends, the top 10% and the top
// half win a few Sky Crystals, collected the next time the player opens the game.
//
// Pure rules only (no page, no network): the worker imports this file too.
import { eventEndsIn, weekIndex } from "../data/events";

/** The most people a city can gain per minute (a busy player upgrading homes nonstop gains
 *  a few hundred), plus a little slack for one big upgrade between two shares. */
export const CONTEST_PER_MIN = 600;
export const CONTEST_SLACK = 400;
/** The board shows this many cities. */
export const CONTEST_TOP = 50;
/** Rewards wait this many weeks to be collected (older ones lapse). */
export const CONTEST_KEEP_WEEKS = 4;

export interface ContestTier { top: number; crystals: number; label: string }
/** The prizes: the top 10% and the top half of the cities that grew this week. */
export const CONTEST_TIERS: readonly ContestTier[] = [
  { top: 0.1, crystals: 10, label: "Top 10%" },
  { top: 0.5, crystals: 4, label: "Top 50%" },
];

/** The prize for a final rank among `total` growing cities (0 for none). */
export function contestPrize(rank: number, total: number): number {
  if (!(rank >= 1) || !(total >= 1) || rank > total) return 0;
  for (const tier of CONTEST_TIERS) if (rank <= Math.max(1, Math.ceil(total * tier.top))) return tier.crystals;
  return 0;
}

/** The tier a rank falls in right now (undefined: outside the prizes). */
export const contestTier = (rank: number, total: number): ContestTier | undefined =>
  CONTEST_TIERS.find(tier => rank >= 1 && rank <= Math.max(1, Math.ceil(total * tier.top)));

/** People gained between two shares, clamped to what a city could grow in `elapsedMs`.
 *  A city that shrank (an old save restored) gains nothing. */
export function contestDelta(before: number, after: number, elapsedMs: number): number {
  const gain = Math.floor(after) - Math.floor(before);
  if (!Number.isFinite(gain) || gain <= 0) return 0;
  const cap = CONTEST_SLACK + CONTEST_PER_MIN * Math.max(0, elapsedMs) / 60e3;
  return Math.max(0, Math.min(gain, Math.floor(cap)));
}

/** This week's number and when it began (ms). */
export function contestWeek(now = Date.now()): { week: number; start: number; endsIn: number } {
  const endsIn = eventEndsIn(now);
  return { week: weekIndex(now), start: now + endsIn - 7 * 864e5, endsIn };
}

/** One finished week's result, as the server sends it. */
export interface ContestReward { week: number; rank: number; total: number; crystals: number }

/** Adds a week's crystals once (the save remembers which weeks were paid). */
export function payContest(s: { crystals: number; contestPaid?: number[] }, r: ContestReward): number {
  const paid = s.contestPaid ?? [];
  if (!Number.isInteger(r.week) || paid.includes(r.week)) return 0;
  const n = Math.max(0, Math.min(CONTEST_TIERS[0].crystals, Math.floor(r.crystals) || 0));
  s.contestPaid = [...paid, r.week].slice(-12);
  s.crystals += n;
  return n;
}

export function normalizeContestPaid(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < 1e6))].slice(-12);
}

/** A line on the weekly board. */
export interface ContestRow { rank: number; code: string; name: string; city: string; hall: number; score: number; avatar: string; avatarColor: number; frame: string }
export interface ContestBoard { week: number; endsIn: number; total: number; rows: ContestRow[]; me: { rank: number; score: number } | null }

/** A pretend board for testing the screen without a server (?debug&contest=mock). */
export function mockContest(now = Date.now(), mine?: { name: string; city: string; hall: number; code: string }): ContestBoard {
  const { week, endsIn } = contestWeek(now);
  const towns = ["Maple Bay", "Sunnyvale", "Koala Creek", "Pebble Port", "Tin Harbor", "Willowmere", "Brightwater", "Fig Hollow", "Cobble Hill", "Lark Rise", "Dune Point", "Honeycomb", "Rivermint", "Old Oak", "Cloud Cove"];
  const names = ["Rosa", "Leo", "Ava", "Kai", "Zoe", "Sam", "Ivy", "Max", "Ruby", "Noah", "Ella", "Finn", "Lily", "Oscar", "Nina"];
  const rows: ContestRow[] = towns.map((city, i) => ({
    rank: i + 1, code: `MOCK${String(i).padStart(2, "0")}`, name: names[i], city, hall: Math.max(2, 9 - Math.floor(i / 2)),
    score: Math.round(18400 / (1 + i * 0.42)), avatar: ["star", "rocket", "crown", "balloon", "lighthouse"][i % 5], avatarColor: i % 8, frame: i < 3 ? "gold" : "none",
  }));
  let me: ContestBoard["me"] = null;
  if (mine) {
    me = { rank: 7, score: rows[6].score + 12 };
    rows.splice(6, 0, { rank: 7, code: mine.code || "MYCITY", name: mine.name, city: mine.city, hall: mine.hall, score: me.score, avatar: "star", avatarColor: 2, frame: "none" });
    rows.forEach((r, i) => { r.rank = i + 1; });
  }
  return { week, endsIn, total: 128, rows, me };
}
