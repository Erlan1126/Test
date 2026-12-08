// Skyrise's "see you tomorrow?" reminder offer. Before this, the daily reminder could only be
// turned on from the 🔥 streak sheet, so almost no new player ever had one. Now it's offered
// once, at the end of a first session that went well (back on the menu after the third
// tower), at the time of day the player is playing: people tend to come back at the time
// they already play. Pure rules here; the card is in ui/skyremind.ts.

/** Towers built before the offer (the third tower is the end of a typical first session). */
export const OFFER_AFTER_TOWERS = 3;
/** The earliest and latest reminder times offered (never at night). */
export const EARLIEST = 9 * 60;
export const LATEST = 20 * 60 + 30;

export interface OfferCheck {
  /** A phone app (local notifications work there, not on the website). */
  native: boolean;
  towers: number;
  /** The daily reminder time already set ("" when off). */
  reminder: string;
  /** Already offered once on this install. */
  asked: boolean;
}

/** True when the reminder card should be offered now. */
export function shouldOfferReminder(c: OfferCheck): boolean {
  return c.native && !c.asked && !c.reminder && c.towers >= OFFER_AFTER_TOWERS;
}

/** The reminder time to suggest ("HH:MM"): now, rounded up to the next half hour, kept
 *  between 9:00 and 20:30 (a player at 23:10 is offered 20:30, one at 7:00 gets 9:00). */
export function suggestedTime(hours: number, minutes: number): string {
  let m = Math.ceil((hours * 60 + minutes) / 30) * 30;
  m = Math.max(EARLIEST, Math.min(LATEST, m));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
