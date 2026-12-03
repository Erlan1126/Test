// Anonymous progress milestones ("funnel"), so we can see how far players get and whether
// they come back: one "progress" item the first time this install reaches each City Hall
// level (1..10), and one when it's opened again on day 1, 3 and 7 after it first played.
//
// Nothing personal is sent. The only id is a random install id made up here, kept in this
// device's storage, and not linked to the player's rankings id, name, save or the separate
// play-statistics id. It goes through the same anonymous /diag endpoint as crash reports
// (src/diag.ts), which adds only the app version and phone model, as it does for every report.
//
// An install that was already playing when this shipped is marked "late": its levels are
// still sent once (so it isn't asked again), but the report leaves late installs out of the
// counts, since their day numbers and level times don't mean what they mean for a new player.
import { SERVER_URL } from "./data/server";
import { HAS_CITY } from "./edition";
import { reportProgress } from "./diag";

export const FUNNEL_KEY = "buildaroo.funnel";
export const FUNNEL_HALL_MAX = 10;
export const FUNNEL_DAYS = [1, 3, 7] as const;

export interface FunnelState {
  /** Random install id (not a player id). */
  id: string;
  /** The day (days since 1970, UTC) this install first played. */
  first: number;
  /** Already playing before milestones were tracked. */
  late?: boolean;
  /** Milestones already sent: "hall1".."hall10", "day1", "day3", "day7". */
  sent: string[];
}

export interface FunnelItem { msg: string; data: { install: string; day: number; level?: number; late?: boolean } }

export const funnelToday = (now = Date.now()): number => Math.floor(now / 864e5);

export function newInstallId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** A stored state read back, or null when there is none (or it's broken). */
export function readFunnel(raw: string | null): FunnelState | null {
  try {
    const o = JSON.parse(raw ?? "null") as Partial<FunnelState> | null;
    if (!o || typeof o.id !== "string" || !/^[A-Za-z0-9-]{8,40}$/.test(o.id) || !Number.isFinite(o.first)) return null;
    return { id: o.id, first: Math.floor(o.first!), late: o.late === true ? true : undefined, sent: Array.isArray(o.sent) ? o.sent.filter((x): x is string => typeof x === "string") : [] };
  } catch { return null; }
}

/** What to send now. Pure: given the stored state (or null on a first run), the City Hall
 *  level, today's day number and whether this is a fresh start, it returns the new state and
 *  the milestones not sent before. Each milestone is returned once per install, ever. */
export function funnelStep(prev: FunnelState | null, hall: number, today: number, fresh: boolean, makeId: () => string = newInstallId): { state: FunnelState; items: FunnelItem[] } {
  const state: FunnelState = prev
    ? { ...prev, sent: [...prev.sent] }
    : { id: makeId(), first: today, sent: [], ...(fresh ? {} : { late: true }) };
  const day = Math.max(0, today - state.first);
  const base = { install: state.id, day, ...(state.late ? { late: true } : {}) };
  const items: FunnelItem[] = [];
  const top = Math.min(FUNNEL_HALL_MAX, Math.max(0, Math.floor(Number(hall) || 0)));
  for (let lv = 1; lv <= top; lv++) {
    const m = `hall${lv}`;
    if (state.sent.includes(m)) continue;
    state.sent.push(m);
    items.push({ msg: m, data: { ...base, level: lv } });
  }
  for (const d of FUNNEL_DAYS) {
    const m = `day${d}`;
    if (day !== d || state.sent.includes(m)) continue;
    state.sent.push(m);
    items.push({ msg: m, data: base });
  }
  return { state, items };
}

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

/** Runs a step against storage: the new state is written before anything is sent, so a
 *  reload never sends a milestone twice. If storage can't be written, nothing is sent (it
 *  would otherwise be sent again on every launch). */
export function funnelCheck(store: Store, hall: number, fresh: boolean, send: (it: FunnelItem) => void, today = funnelToday()): FunnelItem[] {
  let prev: FunnelState | null;
  try { prev = readFunnel(store.getItem(FUNNEL_KEY)); } catch { return []; }
  const { state, items } = funnelStep(prev, hall, today, fresh);
  if (!items.length && prev) return [];
  try { store.setItem(FUNNEL_KEY, JSON.stringify(state)); } catch { return []; }
  items.forEach(send);
  return items;
}

let lastHall = 0;
let listening = false;

/** The game's hook: call at launch and after each City Hall level-up. (A phone that keeps the
 *  game open in the background is checked again whenever it comes back to it, for the day
 *  returns.) */
export function trackFunnel(hall: number, fresh: boolean): void {
  if (!SERVER_URL || !HAS_CITY || typeof localStorage === "undefined") return;
  lastHall = hall;
  funnelCheck(localStorage, hall, fresh, it => reportProgress(it.msg, it.data));
  if (!listening && typeof document !== "undefined") {
    listening = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") funnelCheck(localStorage, lastHall, false, it => reportProgress(it.msg, it.data));
    });
  }
}
