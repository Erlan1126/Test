// One pop-up at a time. Every card that opens by itself (Mayor Pip's pick-one, a postcard,
// the weekly contest's prize, a big town event starting, the New Era nudge, the daily
// calendar) asks `popupFree()` first, so they never stack or replace one another: whatever
// comes second waits until the first is gone, and then a short calm beat on top, and asks
// again on its own next tick. A tap still opens what the player asked for at once.
//
// `holdPopups` keeps the screen to itself for a moment that isn't a card (the finale, the
// first seconds of a big event while the camera flies to it).

/** Everything that covers the town and wants the player's whole attention. */
const COVERS = [
  "#mayor:not([hidden])", "#cpc-pop:not([hidden])", "#levelup:not([hidden])", "#welcome:not([hidden])",
  "#starter:not([hidden])", "#rewards:not([hidden])", "#evolve:not([hidden])",
  ".modal:not([hidden])", ".overlay:not([hidden])", ".hall-banner",
].join(", ");

/** The calm beat between one pop-up going and the next one coming (ms). */
export const POPUP_GAP_MS = 1500;

const holds = new Map<string, number>();
let lastUp = -1e9, wasUp = false;

const clock = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Keeps other pop-ups away while `key` is on (for `ms` at most, if given). */
export function holdPopups(key: string, on: boolean, ms = 0): void {
  if (on) holds.set(key, ms > 0 ? clock() + ms : Infinity);
  else if (holds.delete(key)) lastUp = clock();
}

/** Something covers the town right now (a card, a sheet, a postcard, a celebration). */
export function popupOnScreen(): boolean {
  const now = clock();
  for (const [k, until] of holds) if (until <= now) holds.delete(k);
  const up = holds.size > 0 || (typeof document !== "undefined" && (!!document.querySelector(COVERS) || document.body?.classList.contains("hall-party")));
  // (The calm beat starts when a card is first seen gone: on a slow phone the last look may
  // have been a while ago, and the next pop-up mustn't come in the same instant.)
  if (up || wasUp) lastUp = now;
  wasUp = up;
  return up;
}

/** Nothing covers the town, and nothing has for a calm beat: a pop-up may open now. */
export function popupFree(gap = POPUP_GAP_MS): boolean {
  return !popupOnScreen() && clock() - lastUp >= gap;
}

// (Watched a few times a second, so the calm beat starts when a card closes, not when the
// next one happens to ask.)
if (typeof window !== "undefined" && typeof document !== "undefined") window.setInterval(popupOnScreen, 250);
