import { describe, expect, it } from "vitest";
import { deviceTier, gfxLow, gfxVersion, setGfxLow, slowFrames } from "../src/render3d/quality";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";

describe("device tier", () => {
  it("picks low for the small, old iPhones (8 / SE 2nd gen, SE 1st gen, 8 Plus)", () => {
    expect(deviceTier({ userAgent: IPHONE, gpu: "Apple GPU", cores: 6, screenW: 375, screenH: 667, dpr: 2 })).toBe("low");
    expect(deviceTier({ userAgent: IPHONE, gpu: "Apple GPU", cores: 2, screenW: 320, screenH: 568 })).toBe("low");
    expect(deviceTier({ userAgent: IPHONE, gpu: "Apple GPU", cores: 6, screenW: 736, screenH: 414 })).toBe("low");
  });
  it("keeps full graphics on newer iPhones", () => {
    expect(deviceTier({ userAgent: IPHONE, gpu: "Apple GPU", cores: 6, screenW: 390, screenH: 844, dpr: 3 })).toBe("normal");
    expect(deviceTier({ userAgent: IPHONE, gpu: "Apple GPU", cores: 6, screenW: 430, screenH: 932, dpr: 3 })).toBe("normal");
  });
  it("picks low for little memory, few cores or a slow graphics chip", () => {
    expect(deviceTier({ userAgent: ANDROID, memory: 2, cores: 8 })).toBe("low");
    expect(deviceTier({ userAgent: ANDROID, memory: 8, cores: 4 })).toBe("low");
    expect(deviceTier({ userAgent: ANDROID, memory: 4, cores: 8, gpu: "Adreno (TM) 506" })).toBe("low");
    expect(deviceTier({ userAgent: ANDROID, memory: 4, cores: 8, gpu: "Mali-G52 MC2" })).toBe("low");
    expect(deviceTier({ cores: 2 })).toBe("low");
  });
  it("keeps full graphics on capable phones and computers", () => {
    expect(deviceTier({ userAgent: ANDROID, memory: 8, cores: 8, gpu: "Adreno (TM) 740" })).toBe("normal");
    expect(deviceTier({ userAgent: ANDROID, memory: 6, cores: 8, gpu: "Mali-G68" })).toBe("normal");
    expect(deviceTier({ userAgent: "Mozilla/5.0 (Macintosh)", cores: 8, gpu: "Apple M2" })).toBe("normal");
    expect(deviceTier({})).toBe("normal");
  });
});

describe("measured frame rate", () => {
  it("steps down below 26 fps even on a phone that never ran faster", () => {
    expect(slowFrames(20, 21)).toBe(true);
  });
  it("leaves a screen capped at 30 fps alone (battery saver, Low Power Mode)", () => {
    expect(slowFrames(30, 30)).toBe(false);
  });
  it("steps down a phone that has dropped well below its own best", () => {
    expect(slowFrames(40, 60)).toBe(true);
    expect(slowFrames(58, 60)).toBe(false);
  });
});

describe("quality flag", () => {
  it("tells scenery builders when to leave the extras out, and bumps the version", () => {
    const v = gfxVersion();
    setGfxLow(true);
    expect(gfxLow()).toBe(true);
    expect(gfxVersion()).toBe(v + 1);
    setGfxLow(true);
    expect(gfxVersion()).toBe(v + 1);
    setGfxLow(false);
    expect(gfxLow()).toBe(false);
  });
});
