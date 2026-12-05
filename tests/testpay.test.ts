// Test mode (?testpay) adds crystals without charging. It must only work on the developer's
// own computer: on a public website (itch.io, a game portal) anyone could add ?testpay to the
// address, and the cloud save would then carry the free crystals to the phone apps.
import { describe, expect, it } from "vitest";
import { testPayAllowed } from "../src/payments";

describe("testPayAllowed", () => {
  it("is on for ?testpay on the developer's own computer", () => {
    expect(testPayAllowed("?testpay", "localhost", false)).toBe(true);
    expect(testPayAllowed("?testpay", "127.0.0.1", false)).toBe(true);
    expect(testPayAllowed("?x=1&testpay", "localhost", false)).toBe(true);
  });
  it("is on for ?testpay in a dev build (vite dev server opened from a phone on the LAN)", () => {
    expect(testPayAllowed("?testpay", "192.168.1.20", true)).toBe(true);
  });
  it("is off on a public website, even while web payments are switched off", () => {
    expect(testPayAllowed("?testpay", "html.itch.zone", false)).toBe(false);
    expect(testPayAllowed("?testpay", "bigbrucestudios.com", false)).toBe(false);
  });
  it("is off without ?testpay", () => {
    expect(testPayAllowed("", "localhost", true)).toBe(false);
  });
});
