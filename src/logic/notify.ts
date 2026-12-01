// Buildaroo's "come back" reminders (local notifications on the phone apps: no server, no
// account). This is the pure part: given what's going on in the save, which reminders to plan
// and when. The rules:
//   - only after the first session, and only when the player said yes (and the phone allows it);
//   - never at night: nothing between 21:00 and 9:00 local time (planned no later than 20:30,
//     so an Android alarm that runs a little late still lands before 21:00);
//   - at most 2 on any day, at least 2 hours apart, the most useful ones first;
//   - while the game is open (it was planned on resume), nothing in the next hour.
// The words are chosen in ui/reminders.ts (through t()); native.ts hands the list to the phone.
// (No imports: the tests and the save load this.)

export type NotifyKind = "contest" | "vault" | "tower" | "build" | "gift";
/** Most useful first: when a day is full, the later kinds give way. */
export const NOTIFY_KINDS: readonly NotifyKind[] = ["contest", "vault", "tower", "build", "gift"];

/** The most reminders on one local day. */
export const DAY_CAP = 2;
/** The earliest and latest planned time of day (minutes after midnight, local time). */
export const EARLIEST_MIN = 9 * 60;
export const LATEST_MIN = 20 * 60 + 30;
/** The quiet hours themselves (nothing may show from QUIET_FROM until QUIET_TO). */
export const QUIET_FROM_MIN = 21 * 60;
export const QUIET_TO_MIN = 9 * 60;
/** The daily gift reminder's time of day. */
export const GIFT_MIN = 18 * 60;
/** The weekly contest's "ends soon" reminder: Sunday evening. */
export const CONTEST_MIN = 18 * 60;
/** Two reminders on one day are at least this far apart. */
export const MIN_GAP_MS = 2 * 3600e3;
/** While the game is open, nothing sooner than this. */
export const FOREGROUND_GRACE_MS = 3600e3;
/** Nothing sooner than this (the phone needs a moment). */
export const LEAD_MS = 60e3;
/** How far ahead to plan. */
export const HORIZON_DAYS = 7;
/** How many builds ahead to tell about. */
export const BUILDS_MAX = 3;
/** How many daily gift reminders ahead (one a day). */
export const GIFT_DAYS = 3;
/** How many wordings each kind has (ui/reminders.ts). */
export const VARIANTS: Record<NotifyKind, number> = { contest: 3, vault: 3, tower: 3, build: 3, gift: 3 };
/** The notification ids: each kind its own range, apart from the tower game's (101-112). */
export const ID_BASE: Record<NotifyKind, number> = { vault: 201, build: 211, gift: 221, contest: 231, tower: 241 };
/** A gap this long between two looks at the game starts a new session. */
export const SESSION_GAP_MS = 30 * 60e3;

export interface NotifyPlanInput {
  now: number;
  /** The player said yes (and the phone allows it). */
  enabled: boolean;
  /** Still the player's first session: nothing yet. */
  firstSession: boolean;
  /** Kinds the player switched off in Settings. */
  off?: readonly NotifyKind[];
  /** Planned while the game is open (on resume). */
  foreground?: boolean;
  /** When the managers' vault is full, and what's in it then. */
  vault?: { at: number; amount: number };
  /** Builds going up: when each finishes, its kind ("hq", "home", ...) and id (the business
   *  for "hq"). The first BUILDS_MAX to finish are told about (a day's cap still applies). */
  builds?: readonly { at: number; kind: string; id: string }[];
  /** The daily gift (only once it's unlocked): claimed today, and the streak kept so far. */
  gift?: { claimedToday: boolean; streak: number };
  /** The weekly contest's end, when the player is in it this week. */
  contest?: { endsAt: number };
  /** The Rainbow Tower's stage going up: when it tops out, and which stage (1-4). */
  tower?: { at: number; stage: number };
}

export interface PlannedNotice {
  id: number;
  kind: NotifyKind;
  at: number;
  /** Which wording (0 to VARIANTS[kind]-1), so the words change from day to day. */
  variant: number;
  data: Record<string, number | string>;
}

const minuteOf = (at: number): number => { const d = new Date(at); return d.getHours() * 60 + d.getMinutes(); };

/** `at` moved to `min` minutes after midnight, `days` days later (local time). */
export function atMinute(at: number, min: number, days = 0): number {
  const d = new Date(at);
  d.setDate(d.getDate() + days);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d.getTime();
}

/** The local day, as a number that goes up by one each day (for the cap and the wording). */
export function localDay(at: number): number {
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
}

/** Inside the quiet hours (21:00 to 9:00 local time)? */
export function inQuietHours(at: number): boolean {
  const m = minuteOf(at);
  return m >= QUIET_FROM_MIN || m < QUIET_TO_MIN;
}

/** `at` moved into the planning window (9:00 to 20:30): to the next morning ("later", for
 *  something that's done and waits), or back to the evening before ("earlier", for a deadline). */
export function fitWindow(at: number, dir: "later" | "earlier"): number {
  const m = minuteOf(at);
  if (m >= EARLIEST_MIN && m <= LATEST_MIN) return at;
  if (dir === "later") return m < EARLIEST_MIN ? atMinute(at, EARLIEST_MIN) : atMinute(at, EARLIEST_MIN, 1);
  return m > LATEST_MIN ? atMinute(at, LATEST_MIN) : atMinute(at, LATEST_MIN, -1);
}

/** When to say the weekly contest ends soon: Sunday evening (18:00) before it ends, or a
 *  couple of hours before the end if it ends earlier in the evening than that (time zones
 *  west of UTC), always inside the window. */
export function contestNoticeAt(endsAt: number): number {
  const last = endsAt - 2 * 3600e3;
  const evening = atMinute(last, CONTEST_MIN);
  if (evening <= last) return evening;
  const m = minuteOf(last);
  if (m >= EARLIEST_MIN && m <= LATEST_MIN) return last;
  return fitWindow(atMinute(last, CONTEST_MIN, m < EARLIEST_MIN ? -1 : 0), "earlier");
}

/** The reminders to plan, soonest first. */
export function planNotices(p: NotifyPlanInput): PlannedNotice[] {
  if (!p.enabled || p.firstSession || !Number.isFinite(p.now)) return [];
  const off = new Set(p.off ?? []), now = p.now;
  const soonest = now + (p.foreground ? FOREGROUND_GRACE_MS : LEAD_MS);
  const until = atMinute(now, 0, HORIZON_DAYS + 1);
  const want: Omit<PlannedNotice, "id" | "variant">[] = [];
  const ok = (x: number | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x > now;

  if (p.contest && ok(p.contest.endsAt)) {
    const at = contestNoticeAt(p.contest.endsAt);
    want.push({ kind: "contest", at, data: { hours: Math.max(1, Math.round((p.contest.endsAt - at) / 3600e3)) } });
  }
  if (p.vault && ok(p.vault.at) && p.vault.amount > 0) want.push({ kind: "vault", at: fitWindow(p.vault.at, "later"), data: { amount: p.vault.amount } });
  if (p.tower && ok(p.tower.at)) want.push({ kind: "tower", at: fitWindow(p.tower.at, "later"), data: { stage: p.tower.stage } });
  for (const b of (p.builds ?? []).filter(b => ok(b.at)).sort((x, y) => x.at - y.at).slice(0, BUILDS_MAX)) {
    want.push({ kind: "build", at: fitWindow(b.at, "later"), data: { kind: b.kind, id: b.id } });
  }
  if (p.gift) {
    for (let d = 0, n = 0; d <= GIFT_DAYS && n < GIFT_DAYS; d++) {
      if (d === 0 && p.gift.claimedToday) continue;
      const at = atMinute(now, GIFT_MIN, d);
      // (The streak is still alive for today's reminder, or tomorrow's after claiming today.
      // Later ones mean a day was missed.)
      const alive = d === 0 || (d === 1 && p.gift.claimedToday) ? Math.max(0, Math.floor(p.gift.streak) || 0) : 0;
      if (at < soonest) continue;
      want.push({ kind: "gift", at, data: { streak: alive } });
      n++;
    }
  }

  const days = new Map<number, number[]>();
  const out: PlannedNotice[] = [];
  const rank = (k: NotifyKind) => NOTIFY_KINDS.indexOf(k);
  for (const w of want.filter(w => !off.has(w.kind)).sort((a, b) => rank(a.kind) - rank(b.kind) || a.at - b.at)) {
    let at = w.at;
    if (at < soonest || at >= until) continue;
    const day = localDay(at), taken = days.get(day) ?? [];
    if (taken.length >= DAY_CAP) continue;
    // Too close to the day's other one: a little later the same day, or not at all.
    for (const o of taken) if (Math.abs(at - o) < MIN_GAP_MS) at = o + MIN_GAP_MS;
    if (taken.some(o => Math.abs(at - o) < MIN_GAP_MS) || localDay(at) !== day || minuteOf(at) > LATEST_MIN || inQuietHours(at)) continue;
    days.set(day, [...taken, at]);
    out.push({ ...w, at, id: 0, variant: 0 });
  }
  const used: Partial<Record<NotifyKind, number>> = {};
  return out.sort((a, b) => a.at - b.at).map(n => {
    const k = used[n.kind] ?? 0;
    used[n.kind] = k + 1;
    return { ...n, id: ID_BASE[n.kind] + k, variant: ((localDay(n.at) % VARIANTS[n.kind]) + VARIANTS[n.kind]) % VARIANTS[n.kind] };
  });
}

// ---------- The player's choice (kept on the device, apart from the save) ----------

export interface NotifyPrefs {
  /** The player said yes to reminders. */
  on: boolean;
  /** Kinds switched off in Settings. */
  off: NotifyKind[];
  /** When the friendly "want reminders?" card was shown (0: not yet). */
  asked: number;
  /** How many sessions so far, and when the game was last seen (open or going away). */
  sessions: number;
  seen: number;
}

export const defaultPrefs = (): NotifyPrefs => ({ on: false, off: [], asked: 0, sessions: 0, seen: 0 });

/** Stored prefs made safe (anything broken falls back to the default). */
export function normalizePrefs(raw: unknown): NotifyPrefs {
  const d = defaultPrefs();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  return {
    on: r.on === true,
    off: Array.isArray(r.off) ? [...new Set(r.off.filter((k): k is NotifyKind => NOTIFY_KINDS.includes(k as NotifyKind)))] : [],
    asked: num(r.asked),
    sessions: Math.floor(num(r.sessions)),
    seen: num(r.seen),
  };
}

/** The game was opened or came back: a new session after a long enough gap. A player who
 *  already had a city before reminders came (`veteran`) starts past the first session. */
export function noteSession(p: NotifyPrefs, now: number, veteran = false): NotifyPrefs {
  const fresh = !p.seen || now - p.seen >= SESSION_GAP_MS || now < p.seen;
  const sessions = fresh ? Math.max(p.sessions + 1, veteran && !p.sessions ? 2 : 0) : p.sessions;
  return { ...p, sessions, seen: now };
}

export const firstSession = (p: NotifyPrefs): boolean => p.sessions <= 1;
