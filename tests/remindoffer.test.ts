import { describe, expect, it } from "vitest";
import { OFFER_AFTER_TOWERS, shouldOfferReminder, suggestedTime } from "../src/logic/remindoffer";
import { MIN_SESSION_SECS, sessionSecs } from "../src/stats";

describe("Skyrise's see-you-tomorrow reminder offer", () => {
  const base = { native: true, towers: OFFER_AFTER_TOWERS, reminder: "", asked: false };
  it("is offered once, after the third tower, in the phone apps only", () => {
    expect(shouldOfferReminder(base)).toBe(true);
    expect(shouldOfferReminder({ ...base, towers: 2 })).toBe(false);
    expect(shouldOfferReminder({ ...base, native: false })).toBe(false);
    expect(shouldOfferReminder({ ...base, asked: true })).toBe(false);
    expect(shouldOfferReminder({ ...base, reminder: "19:00" })).toBe(false); // already on
  });
  it("suggests the time the player is playing, rounded up, never at night", () => {
    expect(suggestedTime(18, 10)).toBe("18:30");
    expect(suggestedTime(18, 30)).toBe("18:30");
    expect(suggestedTime(12, 0)).toBe("12:00");
    expect(suggestedTime(23, 10)).toBe("20:30");
    expect(suggestedTime(1, 0)).toBe("09:00");
    expect(suggestedTime(7, 45)).toBe("09:00");
    expect(suggestedTime(20, 31)).toBe("20:30");
  });
});

describe("session lengths", () => {
  it("are whole seconds, capped at three hours", () => {
    expect(sessionSecs(0, 61_400)).toBe(61);
    expect(sessionSecs(5000, 1000)).toBe(0);
    expect(sessionSecs(0, 5 * 3600e3)).toBe(10800);
    expect(MIN_SESSION_SECS).toBeGreaterThan(0);
  });
});
