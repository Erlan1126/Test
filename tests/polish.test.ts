// The final polish pass: one pop-up at a time, the finale's own parade floats, and the
// How to play sheet covering the newer features.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { holdPopups, popupFree, popupOnScreen } from "../src/ui/popupqueue";
import { buildParade } from "../src/render3d/parade";
import { GUIDE, TOWER_GUIDE } from "../src/data/guide";
import { ES } from "../src/i18n/es";

describe("one pop-up at a time", () => {
  it("holds other pop-ups while a moment (the finale) has the screen, then waits a calm beat", () => {
    expect(popupOnScreen()).toBe(false);
    holdPopups("finale", true);
    expect(popupOnScreen()).toBe(true);
    expect(popupFree()).toBe(false);
    holdPopups("finale", false);
    expect(popupOnScreen()).toBe(false);
    // (Just after it ends: still the calm beat.)
    expect(popupFree()).toBe(false);
    expect(popupFree(0)).toBe(true);
  });
  it("lets a timed hold (a big event's first seconds) run out by itself", async () => {
    holdPopups("big", true, 20);
    expect(popupOnScreen()).toBe(true);
    await new Promise(r => setTimeout(r, 40));
    expect(popupOnScreen()).toBe(false);
  });
});

describe("the finale's parade", () => {
  const route = Array.from({ length: 40 }, (_, i) => new THREE.Vector3(i * 0.5, 0, 0));
  it("builds party floats (no snowman or sleigh) as well as the holiday ones", () => {
    for (const theme of ["holiday", "party"] as const) {
      const p = buildParade(route, theme);
      let meshes = 0;
      p.group.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes++; });
      expect(meshes).toBeGreaterThan(10);
      expect(p.update(1, 0.016, 0)).toBe(true);
      p.dispose();
    }
  });
});

describe("How to play", () => {
  const city = GUIDE.filter(s => !s.tower);
  const rows = city.flatMap(s => s.rows.filter(r => !r.tower));
  it("explains the newer city features in a short city-only section", () => {
    const sec = GUIDE.find(s => s.title === "New in your city")!;
    expect(sec.city).toBe(true);
    for (const title of ["Pick one", "Neighbors", "Big town events", "City Album and postcards", "Weekly contest", "Share my city", "The finale and a new island", "Smooth graphics"]) {
      expect(sec.rows.some(r => r.title === title)).toBe(true);
    }
    for (const r of sec.rows) expect(r.text.length).toBeLessThan(200);
    // (Skyrise's own guide still takes its rows from the same places.)
    expect(TOWER_GUIDE[1].rows.some(r => r.title === "Perfect drops")).toBe(true);
  });
  it("has every city line in Spanish", () => {
    const missing = rows.flatMap(r => [r.cityTitle ?? r.title, r.city ?? r.text]).concat(city.map(s => s.cityTitle ?? s.title)).filter(k => !ES[k]);
    expect(missing).toEqual([]);
  });
});
