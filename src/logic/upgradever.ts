// The city-wide upgrades were re-cut so the mid-game's earnings climb in steps instead of one
// leap at City Hall 6 (data/tycoon.ts UPGRADES, scripts/pacing-model.ts): City Billboards went
// from ×2 to ×1.5, the Sky Subway from ×2 to ×1.7, and the Radio Jingles (×1.55) came in between.
// A save from before keeps what it paid for: one that had bought the old ×2 Billboards gets the
// Radio Jingles with it (×2.3 for its ×2; with the Sky Subway too, ×3.95 for its ×4).

/** The upgrade table a save's purchases were made under (TycoonState.upv). */
export const UPGRADE_TABLE = 1;

/** Brings a save's upgrades up to the current table; true when something changed. Run once per
 *  save (the marker stops it from handing out the Jingles again to a new Billboards buyer). */
export function migrateUpgrades(ty: { upgrades: string[]; upv?: number }): boolean {
  if ((ty.upv ?? 0) >= UPGRADE_TABLE) return false;
  ty.upv = UPGRADE_TABLE;
  if (ty.upgrades.includes("all1") && !ty.upgrades.includes("all3")) ty.upgrades.push("all3");
  return true;
}
