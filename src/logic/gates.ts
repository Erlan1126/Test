// A calm start (the city game): the extras open one City Hall level at a time, so a new
// player's first minutes are about one thing at a time: the Coffee Cart, its first sale, a
// level, a manager. City Hall 2 brings daily rewards, golden customers, the visitors (VIPs,
// food critics, power cuts), choosing what goes on a lot and the named residents; level 3 the
// daily quests, the town's request and its direction; level 4 the district projects, the
// week's event and its Season Pass, and the big events; level 5 the friend team, the city
// album, the weekly contest (logic/contest.ts) and town moments. (Levels 2 and 3 used to open
// fifteen extras between them, and a quick player reached both in the same minute.) The
// tower game has no City Hall: everything is open there.
import { HAS_CITY } from "../edition";
import type { SaveData } from "./save";
import { BUSINESSES } from "../data/tycoon";
import { costOf, hallLevel, levelOf } from "./tycoon";
import { visitGapMult } from "./lotroles";
import { happyVisitMult } from "./peoplestate";

export type Gate = "daily" | "golden" | "quests" | "visitors" | "event" | "team" | "album" | "season" | "contest" | "big" | "arts" | "rare" | "tower" | "roles" | "projects" | "request" | "identity" | "people" | "moments";

/** The City Hall level each extra opens at. */
/** (The mid-game, from level 7 on, when the levels take a day or more each: the Arts Quarter
 *  and its businesses, rare visitors and the Rainbow Tower going up: see logic/skytower.ts.) */
export const GATE_HALL: Record<Gate, number> = { daily: 2, golden: 2, quests: 3, visitors: 2, event: 4, team: 5, album: 5, season: 4, contest: 5, big: 4, arts: 7, rare: 7, tower: 7, roles: 2, projects: 4, request: 3, identity: 3, people: 2, moments: 5 };
// (identity: the town's direction, Tourist Town, Tech City or Cozy Village, with a specialty
// at City Hall 5 and 7: logic/identity.ts IDENTITY_HALL and SPEC_HALL.)
// (people: named residents in the lot homes, their wishes and the town's Happiness
// (logic/residents.ts). moments: short optional town moments, a traffic jam, a lost dog
// (logic/moments.ts).)
// (projects: the quarters' district projects, a tram stop, a market square, a school
// (logic/dprojects.ts), the mid-game's things worth saving for. request: one small town
// request a day in the Needs chip (logic/townrequest.ts).)
// (roles: choosing what goes on a lot, homes, a park or a shop, and the town's Needs chip:
// logic/lotroles.ts. The first lot is always homes, with a word on what homes do.)

export const gateOpen = (s: SaveData, g: Gate): boolean => !HAS_CITY || hallLevel(s) >= GATE_HALL[g];

/** The next City Hall level that opens more of these (undefined once they're all open). */
export function nextGateHall(s: SaveData): number | undefined {
  if (!HAS_CITY) return undefined;
  const h = hallLevel(s), ahead = Object.values(GATE_HALL).filter(n => n > h);
  return ahead.length ? Math.min(...ahead) : undefined;
}

/** How long a brand-new game stays free of the daily calendar (ms). */
export const FRESH_CALM_MS = 5 * 60e3;

/** May the daily rewards calendar open by itself now? Never during the first steps, never in
 *  the first minutes of a brand-new game (`freshSince`: when this session began a new game,
 *  0 for a game that was already going), and never over a card or a sheet (`busy`): it waits
 *  for a calm moment, or the next time the game starts. */
export function dailyMayOpen(s: SaveData, o: { busy: boolean; freshSince: number; now?: number }): boolean {
  const now = o.now ?? Date.now();
  if (!gateOpen(s, "daily") || s.tycoon.tips < 3 || o.busy) return false;
  return !(o.freshSince && now - o.freshSince < FRESH_CALM_MS);
}

/** The City Hall level a new island opens at: the last one, once the whole story is told
 *  (logic/island.ts). Not one of the extras above: it ends the island instead. */
export const ISLAND_HALL = 11;
export const islandOpen = (s: SaveData): boolean => HAS_CITY && hallLevel(s) >= ISLAND_HALL;

/** "Come back" reminders (logic/notify.ts): offered after the first City Hall level-up, and
 *  their Settings switch shows from then on. Not one of the extras above: nothing to unlock. */
export const REMINDER_HALL = 2;
export const remindersOpen = (s: SaveData): boolean => HAS_CITY && hallLevel(s) >= REMINDER_HALL;

/** What each extra is called (the City Hall level-up card lists the ones it opens). */
export const GATE_NAME: Record<Gate, string> = { daily: "Daily rewards", golden: "Golden customers", quests: "Daily quests", visitors: "VIP visitors", event: "Weekly events", team: "Friend team", album: "City album", season: "Season Pass", contest: "Weekly contest", big: "Big town events", arts: "Arts Quarter", rare: "Rare visitors", tower: "Rainbow Tower", roles: "Parks and shops on lots", projects: "District projects", request: "Daily town requests", identity: "Town identity", people: "Residents and their wishes", moments: "Town moments" };
/** The extras a City Hall level opens. */
export const gatesAt = (level: number): Gate[] => (HAS_CITY ? (Object.keys(GATE_HALL) as Gate[]).filter(g => GATE_HALL[g] === level) : []);

/** The least time between two visitors (a VIP, a food critic, a power cut): one at a time,
 *  with a few calm minutes in between. */
export const VISITOR_GAP_MS = 3 * 60e3;
/** How long a VIP waits to be tapped (long enough to notice them and get there). */
export const VIP_STAY_MS = 20e3;

/** May a visitor turn up now? From City Hall level 2, once the first steps are done, and at
 *  most one every few minutes (`lastAt`: when the last one came, 0 for none yet). */
export function visitorMayCome(s: SaveData, lastAt: number, now = Date.now()): boolean {
  // (Parks the player built make the town happier: visitors come a little more often.)
  return gateOpen(s, "visitors") && s.tycoon.tips >= 3 && (!lastAt || now - lastAt >= VISITOR_GAP_MS * visitGapMult(s) * happyVisitMult(s));
}

/** The best business level the player can buy right now (the biggest earner whose next level
 *  is affordable): where the guide points while a bigger goal is still being saved for. */
export function bestAffordable(s: SaveData): { id: string; price: number } | undefined {
  return BUSINESSES.filter(b => levelOf(s, b.id) > 0)
    .map(b => ({ id: b.id, price: costOf(b, levelOf(s, b.id), 1), income: b.income }))
    .filter(x => x.price <= s.tycoon.coins)
    .sort((a, b) => b.income - a.income)
    .map(({ id, price }) => ({ id, price }))[0];
}
