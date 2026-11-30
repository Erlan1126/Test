import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gfxLow, lowPts, lowSeg, setGfxLow } from "../src/render3d/quality";
import { KIT_GLB, KIT_TEX } from "../src/render3d/kitdata";
import { KIT_GLB_CITY } from "../src/render3d/kitdata-city";
import { withIcons } from "../src/ui/icons";

/** The JSON part of an embedded model file. */
function glbJson(b64: string): { images?: { uri?: string; bufferView?: number }[]; skins?: unknown[]; animations?: unknown[] } {
  const bin = Buffer.from(b64, "base64");
  expect(bin.readUInt32LE(0)).toBe(0x46546c67);
  const len = bin.readUInt32LE(12);
  return JSON.parse(bin.subarray(20, 20 + len).toString("utf8"));
}

describe("low graphics", () => {
  it("halves round pieces only in low graphics", () => {
    const was = gfxLow();
    try {
      setGfxLow(false);
      expect(lowSeg(16)).toBe(16);
      expect(lowPts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], 2)).toHaveLength(17);
      setGfxLow(true);
      expect(lowSeg(16)).toBe(8);
      expect(lowSeg(12)).toBe(6);
      // (Never so few sides that a round thing turns into a flat one.)
      expect(lowSeg(6)).toBe(4);
      expect(lowSeg(3)).toBe(3);
      const ring = Array.from({ length: 1600 }, (_, i) => i);
      expect(lowPts(ring, 4)).toHaveLength(400);
      // (Short outlines are left alone.)
      expect(lowPts(ring.slice(0, 20), 4)).toHaveLength(20);
    } finally { setGfxLow(was); }
  });
});

describe("the embedded 3D models", () => {
  const all = { ...KIT_GLB, ...KIT_GLB_CITY };
  it("store each shared picture once, and every model finds its picture", () => {
    let named = 0;
    for (const [name, b64] of Object.entries(all)) {
      for (const im of glbJson(b64).images ?? []) {
        if (im.uri) { named++; expect(KIT_TEX[im.uri], `${name} → ${im.uri}`).toBeTruthy(); } else expect(im.bufferView, name).toBeTypeOf("number");
      }
    }
    expect(Object.keys(KIT_TEX).length).toBe(3);
    expect(named).toBeGreaterThan(30);
  });

  it("have the people frozen in their pose: no skeletons or animations to carry", () => {
    const people = Object.keys(all).filter(n => n.startsWith("mini_"));
    expect(people).toHaveLength(12);
    for (const n of people) {
      const j = glbJson(all[n]);
      expect(j.skins ?? [], n).toHaveLength(0);
      expect(j.animations ?? [], n).toHaveLength(0);
    }
  });

  it("stay small (the game file was 7.2 MB with them, mostly these)", () => {
    const bytes = Object.values(all).reduce((a, b) => a + b.length, 0) + Object.values(KIT_TEX).reduce((a, b) => a + b.length, 0);
    expect(bytes).toBeLessThan(1_800_000);
  });
});

describe("the builders' hammer", () => {
  it("shows as the game's own hammer icon, not a phone's emoji or a brick", () => {
    expect(withIcons("🔨 2m")).toContain("#ic-hammer");
    expect(withIcons("🔨️ 2m")).toContain("#ic-hammer");
    expect(readFileSync("src/ui/icons.ts", "utf8")).toMatch(/\n  hammer: `<path/);
  });
});
