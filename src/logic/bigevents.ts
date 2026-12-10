// Big town events (Buildaroo, from City Hall level 2): about one every 10-20 minutes of play,
// something big happens in the town, never on top of a small event (a VIP, a critic, a power
// cut, a rush hour, a golden customer) or a level-up:
// - a FOOD FESTIVAL: stalls and bunting round the hall's square, food businesses earn ×1.5 for
//   five minutes, and each stall gives a taste (a small tip) when it's tapped;
// - a CELEBRITY VISIT: a limo pulls up, a star walks the red carpet to one of the businesses,
//   and tapping them within half a minute pays a big tip (a few minutes of earnings);
// - a STORM: a short burst of rain and wind, then 3-5 roofs need fixing, each a tap for coins;
// - a TOURIST BUS: a bus pulls in, tourists head for a few shops (those earn ×2 for two
//   minutes), and tapping the bus pays a bonus.
// From City Hall level 7, now and then (every couple of hours of play) a RARE VISITOR comes
// in place of one of them: a hot-air balloon drifting over the rooftops, a travelling circus
// pitching its tent on the hall's square, or a UFO hovering over a business. One tap pays a
// small gift (a few minutes of earnings and a few crystals).
// Missing one costs nothing. This is the pure part: the timer (counted in minutes of play,
// kept in the save so short sessions still get there), which event comes, the targets, the
// rewards and the boost. ui/bigevents.ts shows them, render3d/bigevents.ts draws them.

export type RareKind = "balloon" | "circus" | "ufo";
export type BigKind = "festival" | "celebrity" | "storm" | "bus" | RareKind;
/** The everyday big events (the rare visitors come on a clock of their own). */
export const BIG_KINDS: readonly BigKind[] = ["festival", "celebrity", "storm", "bus"];
export const RARE_KINDS: readonly RareKind[] = ["balloon", "circus", "ufo"];
export const isRare = (k: string): k is RareKind => (RARE_KINDS as readonly string[]).includes(k);

/** The play time between two rare visitors (from City Hall level 7), and before the first. */
export const RARE_GAP_MIN_MS = 90 * 60e3;
export const RARE_GAP_MAX_MS = 150 * 60e3;
export const RARE_FIRST_MS = 20 * 60e3;
/** How long a rare visitor stays to be tapped, and its gift: a few minutes of earnings and a
 *  few crystals. */
export const RARE_MS = 60e3;
export const RARE_TIP_SECONDS = 240;
export const RARE_TIP_MIN = 1000;
export const RARE_CRYSTALS = 5;

/** The play time between two big events (counted from the end of the last one). */
export const BIG_GAP_MIN_MS = 10 * 60e3;
export const BIG_GAP_MAX_MS = 20 * 60e3;
/** Nothing else (a small event, a level-up) within this long of a big event, either side. */
export const BIG_CLEAR_MS = 45e3;
/** The most play time one tick may count (a phone waking from sleep doesn't jump the timer). */
const MAX_STEP_MS = 5000;

/** The food festival: how long, and what the food businesses earn meanwhile. */
export const FEST_MS = 5 * 60e3;
export const FEST_MULT = 1.5;
/** The festival's stalls (each one tappable once for a taste), and a taste's worth. */
export const FEST_STALLS = 4;
export const FEST_TASTE_SECONDS = 10;
export const FEST_TASTE_MIN = 30;
/** The businesses the festival is for (the town's and the districts' food and drink). */
export const FOOD_BIZ = ["coffee", "bakery", "pizza", "fishmarket", "seafood", "icecream", "smoothiebar", "royalbakery", "crystalcafe", "spacediner"];

/** The celebrity: how long they stay to be tapped, and their tip (a few minutes of earnings). */
export const CELEB_MS = 30e3;
export const CELEB_TIP_SECONDS = 180;
export const CELEB_TIP_MIN = 300;

/** The storm: the rain and wind first, then the roofs wait to be fixed. */
export const STORM_RAIN_MS = 10e3;
export const STORM_FIX_MS = 75e3;
export const STORM_ROOFS_MIN = 3;
export const STORM_ROOFS_MAX = 5;
export const STORM_FIX_SECONDS = 25;
export const STORM_FIX_MIN = 60;

/** The tourist bus: its bonus, and the shops its tourists visit (each earns ×2 for the two
 *  minutes the bus stays parked; its bonus can be tapped meanwhile). */
export const BUS_TAP_SECONDS = 60;
export const BUS_TAP_MIN = 150;
export const BUS_SHOPS = 3;
export const BUS_MS = 2 * 60e3;
export const BUS_MULT = 2;

/** What the save keeps: the play time left until the next big event, how many there have
 *  been, the last kind (the next one is different), and a boost on now (the festival's, the
 *  tourists'), so it survives a reload. */
export interface BigSave {
  wait: number;
  n: number;
  last: BigKind | "";
  /** The play time left until the next rare visitor (from City Hall level 7; missing until
   *  the first one is on its way), and the last one who came (the next is someone else). */
  rare?: number;
  lastRare?: RareKind;
  boost?: { ids: string[]; mult: number; until: number };
}

/** A gap between two big events (10-20 minutes of play). */
export const bigGap = (rnd = Math.random): number => Math.round(BIG_GAP_MIN_MS + Math.max(0, Math.min(1, rnd())) * (BIG_GAP_MAX_MS - BIG_GAP_MIN_MS));
export const newBig = (rnd = Math.random): BigSave => ({ wait: bigGap(rnd), n: 0, last: "" });

/** An old or broken save's big-event state, made safe (undefined when there was none). */
export function normalizeBig(raw: unknown): BigSave | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const wait = typeof r.wait === "number" && Number.isFinite(r.wait) ? Math.max(0, Math.min(BIG_GAP_MAX_MS, r.wait)) : BIG_GAP_MIN_MS;
  const n = typeof r.n === "number" && Number.isInteger(r.n) ? Math.max(0, Math.min(1e6, r.n)) : 0;
  const last = BIG_KINDS.includes(r.last as BigKind) || isRare(String(r.last)) ? (r.last as BigKind) : "";
  const out: BigSave = { wait, n, last };
  if (typeof r.rare === "number" && Number.isFinite(r.rare)) out.rare = Math.max(0, Math.min(RARE_GAP_MAX_MS, r.rare));
  if (isRare(String(r.lastRare))) out.lastRare = r.lastRare as RareKind;
  const b = r.boost as Record<string, unknown> | undefined;
  if (b && typeof b === "object" && Array.isArray(b.ids) && typeof b.mult === "number" && typeof b.until === "number" && Number.isFinite(b.until)) {
    const ids = b.ids.filter((x): x is string => typeof x === "string" && x.length < 30).slice(0, 12);
    const mult = Math.max(1, Math.min(BUS_MULT, b.mult));
    if (ids.length && Number.isFinite(mult)) out.boost = { ids, mult, until: Math.max(0, b.until) };
  }
  return out;
}

/** What one tick of the clock knows. */
export interface BigClock {
  /** Big events are open (City Hall level 4, past the first steps). */
  open: boolean;
  /** The player is in the town with nothing covering it (a big event can start). */
  calm: boolean;
  now: number;
  /** When something else (a small event, a level-up, the parade) was last on screen; 0 never. */
  busyAt: number;
}

/** Counts `dt` of play down (only while open), and says whether a big event should start
 *  now: its time has come, the town is calm, and nothing else was on for a while. */
export function bigTick(b: BigSave, dt: number, c: BigClock): boolean {
  if (!c.open) return false;
  b.wait = Math.max(0, b.wait - Math.max(0, Math.min(MAX_STEP_MS, Number.isFinite(dt) ? dt : 0)));
  return b.wait <= 0 && c.calm && (!c.busyAt || c.now - c.busyAt >= BIG_CLEAR_MS);
}

/** A gap between two rare visitors (90-150 minutes of play). */
export const rareGap = (rnd = Math.random): number => Math.round(RARE_GAP_MIN_MS + Math.max(0, Math.min(1, rnd())) * (RARE_GAP_MAX_MS - RARE_GAP_MIN_MS));

/** Counts `dt` of play off the rare visitors' clock (only once they're open: City Hall level
 *  7). The first one is a short while away. */
export function rareTick(b: BigSave, dt: number, open: boolean): void {
  if (!open) return;
  b.rare = Math.max(0, (b.rare ?? RARE_FIRST_MS) - Math.max(0, Math.min(MAX_STEP_MS, Number.isFinite(dt) ? dt : 0)));
}
/** A rare visitor is due: the next big event is one. */
export const rareDue = (b: BigSave | undefined, open: boolean): boolean => open && !!b && b.rare !== undefined && b.rare <= 0;

/** Which rare visitor comes: one that fits the town (the UFO needs a business to hover over),
 *  not the same as the last one. */
export function pickRare(b: BigSave, town: BigTown, rnd = Math.random): RareKind {
  const all = RARE_KINDS.filter(k => k !== "ufo" || town.owned.length >= 1), fresh = all.filter(k => k !== b.lastRare), pool = fresh.length ? fresh : all;
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))] ?? "balloon";
}

/** Should the small events hold off? Yes while a big event is on, just after one, and in the
 *  last stretch before one is due (so the two never overlap). */
export function smallHold(b: BigSave | undefined, run: BigRun | null, endedAt: number, now: number): boolean {
  if (run) return true;
  if (endedAt && now - endedAt < BIG_CLEAR_MS) return true;
  return !!b && b.wait <= BIG_CLEAR_MS;
}

/** What the town has, for picking an event that fits it. */
export interface BigTown {
  /** The businesses open (ids). */
  owned: string[];
  /** How many properties (roofs) the town shows. */
  homes: number;
}

/** The kinds that fit the town now. */
export function bigKindsFor(town: BigTown): BigKind[] {
  return BIG_KINDS.filter(k =>
    k === "festival" ? town.owned.some(id => FOOD_BIZ.includes(id))
      : k === "celebrity" ? town.owned.length >= 1
        : k === "storm" ? town.homes >= STORM_ROOFS_MIN
          : town.owned.length >= 2);
}

/** Which big event comes next: one that fits the town, not the same as the last one. */
export function pickBig(b: BigSave, town: BigTown, rnd = Math.random): BigKind | "" {
  const all = bigKindsFor(town), fresh = all.filter(k => k !== b.last), pool = fresh.length ? fresh : all;
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))] : "";
}

/** A big event on now (kept in memory only: missing one is fine). */
export interface BigRun {
  kind: BigKind;
  at: number;
  /** When it's over (targets can be tapped until then). */
  until: number;
  /** What can be tapped: the festival's stalls ("0".."3"), the celebrity's business, the
   *  storm's roofs (property indices), the bus ("bus"). */
  targets: string[];
  done: boolean[];
  /** The businesses the tourists visit (the bus only). */
  shops: string[];
}

/** Picks `n` of `list` (no repeats). */
function pickN<T>(list: T[], n: number, rnd: () => number): T[] {
  const a = [...list], out: T[] = [];
  while (a.length && out.length < n) out.push(a.splice(Math.min(a.length - 1, Math.floor(rnd() * a.length)), 1)[0]);
  return out;
}

/** Starts a big event: what's tapped, and (the festival, the bus) the boost in the save. */
export function startBig(b: BigSave, kind: BigKind, town: BigTown, now: number, rnd = Math.random): BigRun {
  const run: BigRun = { kind, at: now, until: now, targets: [], done: [], shops: [] };
  if (kind === "festival") {
    run.until = now + FEST_MS;
    run.targets = Array.from({ length: FEST_STALLS }, (_, k) => String(k));
    const food = town.owned.filter(id => FOOD_BIZ.includes(id));
    b.boost = { ids: food, mult: FEST_MULT, until: run.until };
  } else if (kind === "celebrity") {
    run.until = now + CELEB_MS;
    run.targets = pickN(town.owned, 1, rnd);
  } else if (kind === "storm") {
    run.until = now + STORM_RAIN_MS + STORM_FIX_MS;
    const n = Math.min(town.homes, STORM_ROOFS_MIN + Math.floor(rnd() * (STORM_ROOFS_MAX - STORM_ROOFS_MIN + 1)));
    run.targets = pickN(Array.from({ length: town.homes }, (_, k) => String(k)), n, rnd);
  } else if (isRare(kind)) {
    // (One thing to tap: the balloon's basket, the circus tent, the UFO over its business.)
    run.until = now + RARE_MS;
    run.targets = kind === "ufo" ? pickN(town.owned, 1, rnd) : [kind];
    if (!run.targets.length) run.targets = [kind];
  } else {
    run.until = now + BUS_MS;
    run.targets = ["bus"];
    run.shops = pickN(town.owned, BUS_SHOPS, rnd);
    b.boost = { ids: run.shops, mult: BUS_MULT, until: run.until };
  }
  run.done = run.targets.map(() => false);
  return run;
}

/** Can target k be tapped now? (The storm's roofs wait for the rain to stop.) */
export function bigTapOpen(run: BigRun, k: number, now: number): boolean {
  if (!Number.isInteger(k) || k < 0 || k >= run.targets.length || run.done[k] || now >= run.until || now < run.at) return false;
  return run.kind !== "storm" || now >= run.at + STORM_RAIN_MS;
}

/** What target k pays for a town earning `rate` a second. */
export function bigReward(kind: BigKind, rate: number): number {
  const r = Number.isFinite(rate) && rate > 0 ? rate : 0;
  const [sec, min] = kind === "festival" ? [FEST_TASTE_SECONDS, FEST_TASTE_MIN] : kind === "celebrity" ? [CELEB_TIP_SECONDS, CELEB_TIP_MIN]
    : kind === "storm" ? [STORM_FIX_SECONDS, STORM_FIX_MIN] : isRare(kind) ? [RARE_TIP_SECONDS, RARE_TIP_MIN] : [BUS_TAP_SECONDS, BUS_TAP_MIN];
  return Math.round(Math.max(min, r * sec));
}

/** Taps target k: marks it and returns what it pays (0 when it can't be tapped). The caller
 *  pays it. */
export function bigTap(run: BigRun, k: number, rate: number, now: number): number {
  if (!bigTapOpen(run, k, now)) return 0;
  run.done = run.done.map((d, i) => d || i === k);
  return bigReward(run.kind, rate);
}

/** Is it over? Its time is up, or (the celebrity, the storm) everything was tapped. (The
 *  festival and the bus stay their time, tapped or not: their boost lasts that long.) */
export function bigOver(run: BigRun, now: number): boolean {
  if (now >= run.until) return true;
  return (run.kind === "celebrity" || run.kind === "storm" || isRare(run.kind)) && run.done.length > 0 && run.done.every(Boolean);
}

/** A big event ended: the next one is a fresh 10-20 minutes of play away (and after a rare
 *  visitor, the next rare one a couple of hours). */
export function endBig(b: BigSave, run: BigRun, rnd = Math.random): void {
  b.n += 1;
  b.last = run.kind;
  b.wait = bigGap(rnd);
  if (isRare(run.kind)) { b.rare = rareGap(rnd); b.lastRare = run.kind; }
}

/** What the big event's boost multiplies business `id`'s pay by now (1 when none). */
export function bigBoost(b: BigSave | undefined, id: string, now = Date.now()): number {
  const bo = b?.boost;
  return bo && bo.until > now && bo.ids.includes(id) ? bo.mult : 1;
}

/** The seconds left until `until` (for the banner's countdown, "4:59"). */
export function countdown(until: number, now: number): string {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
