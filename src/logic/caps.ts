// How many of each kind the town has, against the City Hall's limits (data/townhall.ts).
// A lot under construction counts as taken, so two builders can't overrun a limit. A town
// built before the limits existed keeps everything it has: nothing is ever taken away, it
// just can't place more of that kind until the City Hall's next level allows it.
import { HAS_CITY } from "../edition";
import { capFor, hallForCap, type BuildCat } from "../data/townhall";
import type { SaveData } from "./save";
import { hallLevel } from "./tycoon";

const isGridLot = (k: string) => k.startsWith("g:");
/** The lot's role as saved ("home" when none: every lot built before roles). */
const roleAt = (s: SaveData, k: string): "home" | "park" | "shop" => (s.lotRoles?.[k] as "park" | "shop" | undefined) ?? "home";

/** How many of this kind the town has now (built, being built, or, for decorations, standing). */
export function capUsed(s: SaveData, cat: BuildCat): number {
  if (cat === "decor") return Object.values(s.placed ?? {}).filter(Boolean).length;
  let n = 0;
  for (const k in s.props) if (isGridLot(k) && (s.props[k] ?? 0) >= 1 && roleAt(s, k) === cat) n++;
  for (const b of s.tycoon.builds ?? []) if (b.kind === "home" && isGridLot(b.id) && (s.props[b.id] ?? 0) < 1 && roleAt(s, b.id) === cat) n++;
  return n;
}
/** The limit for this kind at the City Hall's level now. */
export const capOf = (s: SaveData, cat: BuildCat): number => capFor(hallLevel(s), cat);
/** Room for one more of this kind? (The tower game has no limits.) */
export const capRoom = (s: SaveData, cat: BuildCat): boolean => !HAS_CITY || capUsed(s, cat) < capOf(s, cat);
/** The City Hall level that makes room for one more of this kind. */
export const capHallNeed = (s: SaveData, cat: BuildCat): number => hallForCap(cat, capUsed(s, cat), hallLevel(s));

/** The kinds that take a lot of their own (decorations stand on one too, but have their own limit). */
const LOT_CATS: BuildCat[] = ["home", "shop", "park"];
/** How many more lots the town could build at City Hall level `hall`, kind by kind (each
 *  kind's own limit: a town over one limit from before the limits still has room for the others). */
export const roomAt = (s: SaveData, hall: number): number => LOT_CATS.reduce((a, c) => a + Math.max(0, capFor(hall, c) - capUsed(s, c)), 0);
/** How many more lots can be built now: the one lot limit (logic/props.ts propBlock follows it). */
export const lotRoom = (s: SaveData): number => (HAS_CITY ? roomAt(s, hallLevel(s)) : Infinity);
/** The first City Hall level with room for more than `n` more lots (0 when there's room now). */
export function lotHallFor(s: SaveData, n = 0): number {
  const h0 = hallLevel(s);
  if (roomAt(s, h0) > n) return 0;
  let h = h0 + 1;
  while (roomAt(s, h) <= n && h < 60) h++;
  return h;
}
