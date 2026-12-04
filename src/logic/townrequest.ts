// The daily town request: one small, fresh ask a day (by the local date), from City Hall
// level 3 (logic/gates.ts GATE_HALL.request), shown in the Needs chip (ui/townrequestui.ts),
// never as a pop-up. It uses what the lots do:
//   rush     "Rush at the Cloud Bakery: build 2 homes near it today" (it earns 2× for 30 min)
//   park     "Build a park next to 3 homes"
//   shop     "Upgrade any shop once"
//   home     "Upgrade any home once"
//   project  "Fund a district project" (from City Hall level 4)
//   earn     "Earn $X today": the fallback, always possible
// Which one comes is worked out from the day (a seed: the same day and town give the same
// request), among the ones the player can do from where their town stands now. The reward is
// modest: a few crystals, or the rush's 2× on that business for half an hour.
import { HAS_CITY } from "../edition";
import { parkHomes } from "../data/chapters";
import type { SaveData } from "./save";
import { gateOpen } from "./gates";
import { dayKey } from "./rules";
import { hallLevel, levelOf, perSecond } from "./tycoon";
import { isLot, lotsAllowed, lotsBuilt, propBlock, propLevel, propsOpen } from "./props";
import { PARK_DECOS, ROLE_RANGE, cellOf, customerBoost, dist, roleOf, townModel } from "./lotroles";
import { freeLots, lotPreview } from "./purpose";
import { projLevels } from "./dprojects";
import { projectOffers } from "./dprojtown";
import { capRoom } from "./caps";

import type { TownRequest } from "./townreqstate";
export { REQUEST_KINDS, normalizeTownRequest, type RequestKind, type TownRequest } from "./townreqstate";

/** How long the rush's 2× lasts. */
export const RUSH_BOOST_MS = 30 * 60e3;
/** The fallback's size: this many minutes of earnings. */
export const EARN_MINUTES = 20;

/** A whole-number hash of a string (the day's seed). */
export function seedOf(k: string): number {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const requestOpen = (s: SaveData): boolean => HAS_CITY && gateOpen(s, "request") && propsOpen(s);

const lotHomesNear = (s: SaveData, id: string): number => {
  const m = townModel(s), b = m.biz.find(x => x.id === id);
  return b ? customerBoost(m, b).homes.length : 0;
};
const shopLevels = (s: SaveData): number => Object.entries(s.props).reduce((a, [k, l]) => a + (isLot(k) && roleOf(s, k) === "shop" ? l : 0), 0);
const homeLevels = (s: SaveData): number => Object.entries(s.props).reduce((a, [k, l]) => a + ((!isLot(k) || roleOf(s, k) === "home") && !/^d\d+:/.test(k) ? l : 0), 0);

/** The count a request's progress is measured by, now. */
export function requestCount(s: SaveData, r: Pick<TownRequest, "kind" | "who" | "need">): number {
  switch (r.kind) {
    case "rush": return lotHomesNear(s, r.who ?? "");
    case "park": return parkHomes(s) >= r.need ? 1 : 0;
    case "shop": return shopLevels(s);
    case "home": return homeLevels(s);
    case "project": return projLevels(s.dproj);
    case "earn": return s.tycoon.lifetime;
  }
}

/** How far along a request is (0 .. need). */
export function requestHave(s: SaveData, r: TownRequest): number {
  if (r.kind === "park") return requestCount(s, r) ? r.need : Math.min(r.need - 1, parkHomes(s));
  return Math.max(0, Math.min(r.need, requestCount(s, r) - r.base));
}
export const requestDone = (s: SaveData, r: TownRequest): boolean => requestHave(s, r) >= r.need;

/** The requests the player can do today from where the town stands (the fallback is always last). */
export function requestOptions(s: SaveData, now = Date.now()): Omit<TownRequest, "day" | "base">[] {
  const out: Omit<TownRequest, "day" | "base">[] = [];
  const hall = hallLevel(s), gems = 4 + Math.floor(hall / 2);
  const free = freeLots(s);
  const building = (s.tycoon.builds ?? []).filter(b => b.kind === "home" && isLot(b.id) && propLevel(s, b.id) === 0).length;
  const lotsLeft = Math.max(0, lotsAllowed(s) - lotsBuilt(s) - building);
  // A rush: a business with an empty lot or two within reach, and lots left to build.
  // (Only while City Hall has room for another home: logic/caps.ts.)
  if (lotsLeft > 0 && capRoom(s, "home")) {
    const m = townModel(s);
    const rushes = m.biz.filter(b => !b.arts).map(b => ({ id: b.id, room: free.filter(k => dist(cellOf(k)!, b.cell) <= ROLE_RANGE).length })).filter(x => x.room > 0 && levelOf(s, x.id) > 0);
    for (const x of rushes) out.push({ kind: "rush", who: x.id, need: Math.min(2, x.room, lotsLeft), crystals: 0 });
  }
  // A park beside homes: a free lot with homes round it, and a lot to build (or a park decoration to place there).
  const decoReady = PARK_DECOS.some(id => id in s.placed);
  // (A new park needs room under City Hall's park limit; a park decoration can always move.)
  if ((lotsLeft > 0 && capRoom(s, "park")) || decoReady) {
    const best = Math.max(0, ...free.slice(0, 40).map(k => lotPreview(s, k, now).park.homes.length));
    const n = Math.min(3, best);
    if (n >= 2 && parkHomes(s) < n) out.push({ kind: "park", need: n, crystals: gems + 2 });
  }
  // A shop or a home to upgrade.
  if (Object.keys(s.props).some(k => isLot(k) && roleOf(s, k) === "shop" && propLevel(s, k) >= 1 && !propBlock(s, k))) out.push({ kind: "shop", need: 1, crystals: gems });
  if (Object.keys(s.props).some(k => (!isLot(k) || roleOf(s, k) === "home") && !/^d\d+:/.test(k) && propLevel(s, k) >= 1 && !propBlock(s, k))) out.push({ kind: "home", need: 1, crystals: gems });
  // A district project (from City Hall level 4), when one costs no more than a couple of hours' earnings.
  const ps = perSecond(s, now, false), proj = projectOffers(s, now)[0];
  if (proj && proj.price <= ps * 7200 + s.tycoon.coins) out.push({ kind: "project", need: 1, crystals: gems + 2 });
  // Always possible: earn some cash.
  out.push({ kind: "earn", need: Math.max(1000, Math.round(ps * EARN_MINUTES * 60)), crystals: 4 });
  return out;
}

/** Draws the day's request (the same for the same day and town). */
export function drawRequest(s: SaveData, now = Date.now()): TownRequest {
  const day = dayKey(0, now), opts = requestOptions(s, now);
  // (The fallback only comes when nothing else can be done: it's a plain one.)
  const real = opts.length > 1 ? opts.slice(0, -1) : opts;
  // (One kind first, then which of that kind: so a town with many rush spots doesn't always get a rush.)
  const seed = seedOf(`${day}|request`), kinds = [...new Set(real.map(o => o.kind))];
  const kind = kinds[seed % kinds.length], same = real.filter(o => o.kind === kind);
  const o = same[(seed >>> 8) % same.length];
  return { ...o, day, base: requestCount(s, o) };
}

/** Today's request (drawn and saved the first time it's asked for today), or null while closed. */
export function requestToday(s: SaveData, now = Date.now()): TownRequest | null {
  if (!requestOpen(s)) return null;
  const day = dayKey(0, now);
  if (!s.townReq || s.townReq.day !== day) s.townReq = drawRequest(s, now);
  return s.townReq;
}

/** Pays a finished request (once). Returns what it paid, or null. */
export function claimRequest(s: SaveData, now = Date.now()): { crystals: number; boost: string } | null {
  const r = requestToday(s, now);
  if (!r || r.claimed || !requestDone(s, r)) return null;
  r.claimed = true;
  s.crystals += r.crystals;
  let boost = "";
  if (r.kind === "rush" && r.who && levelOf(s, r.who) > 0) {
    s.tycoon.reviews[r.who] = Math.max(s.tycoon.reviews[r.who] ?? 0, now) + RUSH_BOOST_MS;
    boost = r.who;
  }
  return { crystals: r.crystals, boost };
}
