// The City Hall's build limits, like the town halls of the big base builders: every level
// says how many homes, shops, parks and decorations the town can have, and each level up
// raises them (and opens grander buildings: the home classes below, new businesses, new
// decorations). Placing one more than the limit waits for the next City Hall level.
//
// Homes, shops and parks each take a lot; together they are the lots City Hall lets you build
// on (logic/props.ts lotsFor), so the old "lots" count and these limits always agree.
// Decorations stand on a lot of their own too but have their own limit.

export type BuildCat = "home" | "shop" | "park" | "decor";
export const BUILD_CATS: BuildCat[] = ["home", "shop", "park", "decor"];

/** Limits by City Hall level (index 0 is level 1): homes, shops, parks, decorations. A
 *  level past the table keeps the last row, with one more home for each further level. Never
 *  smaller than the level before, so a level up never takes a slot away. */
export const HALL_CAPS: Record<BuildCat, number>[] = [
  { home: 3, shop: 0, park: 0, decor: 1 }, // 1: a street of homes (parks and shops open at Lv 2)
  { home: 3, shop: 0, park: 1, decor: 1 }, // 2: the first park
  { home: 3, shop: 1, park: 1, decor: 3 }, // 3: the first shop
  { home: 4, shop: 1, park: 1, decor: 4 }, // 4
  { home: 4, shop: 2, park: 1, decor: 5 }, // 5
  { home: 5, shop: 2, park: 1, decor: 6 }, // 6
  { home: 5, shop: 2, park: 2, decor: 7 }, // 7
  { home: 6, shop: 2, park: 2, decor: 9 }, // 8
  { home: 6, shop: 3, park: 2, decor: 10 }, // 9
  { home: 7, shop: 3, park: 2, decor: 12 }, // 10
  { home: 7, shop: 3, park: 3, decor: 14 }, // 11
];

/** The limits at this City Hall level. */
export function capsFor(hall: number): Record<BuildCat, number> {
  const h = Math.max(1, Math.floor(hall)), last = HALL_CAPS[HALL_CAPS.length - 1];
  if (h <= HALL_CAPS.length) return HALL_CAPS[h - 1];
  return { ...last, home: last.home + (h - HALL_CAPS.length) };
}
export const capFor = (hall: number, cat: BuildCat): number => capsFor(hall)[cat];
/** Homes, shops and parks together: the lots this City Hall level lets you build on. */
export const lotCap = (hall: number): number => { const c = capsFor(hall); return c.home + c.shop + c.park; };
/** The first City Hall level whose limit for this kind is above `n` (so one more fits). */
export function hallForCap(cat: BuildCat, n: number, from = 1): number {
  let h = Math.max(1, from);
  while (capFor(h, cat) <= n && h < 60) h++;
  return h;
}

/** The building classes a lot grows through, and the City Hall level each needs (a lot's
 *  level is its class: data/props.ts PROP_TIERS, SHOP_TIERS, PARK_TIERS). The tallest a
 *  building can grow is one class above the City Hall's level, so grander buildings come
 *  with every level up to 4 (logic/props.ts propCap), then grander decorations take over. */
export const classHall = (level: number): number => Math.max(1, level - 1);

/** Each kind's name (plural, as in "Homes 2/3": translation keys) and icon. */
export const CAT_NAME: Record<BuildCat, string> = { home: "Homes", shop: "Shops", park: "Parks", decor: "Decorations" };
export const CAT_ICON: Record<BuildCat, string> = { home: "🏡", shop: "🏪", park: "🌳", decor: "⛲" };
