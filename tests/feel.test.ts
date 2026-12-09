import { describe, expect, it } from "vitest";
import { FALL_TIME, HOVER, PULL_ZOOM, SWAY_MAX, bigWord, fallOffset, playZoom, squashScale, swayAt, swayKick } from "../src/logic/feel";

describe("landing feel", () => {
  it("falls from the hover height to rest, speeding up", () => {
    expect(fallOffset(0)).toBeCloseTo(HOVER);
    expect(fallOffset(FALL_TIME)).toBe(0);
    expect(fallOffset(1)).toBe(0);
    const a = HOVER - fallOffset(FALL_TIME / 2), b = fallOffset(FALL_TIME / 2);
    expect(b).toBeGreaterThan(a); // less than half the drop in the first half: it accelerates
  });

  it("squashes on impact, overshoots a little and settles", () => {
    expect(squashScale(0)).toBe(1);
    const hit = squashScale(FALL_TIME + 0.001);
    expect(hit).toBeLessThan(0.9);
    expect(squashScale(FALL_TIME + 0.001, true)).toBeGreaterThan(hit);
    let max = 0;
    for (let t = FALL_TIME; t < 1; t += 0.005) max = Math.max(max, squashScale(t));
    expect(max).toBeGreaterThan(1);
    expect(max).toBeLessThan(1.1);
    expect(squashScale(1)).toBe(1);
  });

  it("sways tall towers more than short ones, sloppy drops more than clean ones", () => {
    expect(swayKick(0.3, 2)).toBe(0);
    expect(swayKick(0, 40)).toBeLessThan(swayKick(0.3, 40));
    expect(swayKick(0.3, 10)).toBeLessThan(swayKick(0.3, 40));
    expect(swayKick(1, 200)).toBeCloseTo(SWAY_MAX);
  });

  it("sway rocks and dies away within about a second and a half", () => {
    expect(swayAt(0, 0.5)).toBe(0);
    expect(swayAt(0.1, 0.5)).toBeGreaterThan(0);
    let crossed = false;
    for (let t = 0.05; t < 1; t += 0.01) if (swayAt(t, 0.5) < 0) crossed = true;
    expect(crossed).toBe(true);
    expect(swayAt(1.6, 0.5)).toBe(0);
  });

  it("pulls the camera back as the tower grows", () => {
    expect(playZoom(0)).toBe(1);
    expect(playZoom(5)).toBe(1);
    expect(playZoom(20)).toBeLessThan(1);
    expect(playZoom(20)).toBeGreaterThan(PULL_ZOOM);
    expect(playZoom(40)).toBeCloseTo(PULL_ZOOM);
    expect(playZoom(400)).toBeCloseTo(PULL_ZOOM);
  });

  it("keeps the big streak word for round streaks", () => {
    expect([1, 2, 4, 6, 9, 11].some(bigWord)).toBe(false);
    expect([5, 10, 15, 20].every(bigWord)).toBe(true);
  });
});
