// Polish, Dec 24 2026: at noon the sun touched "Day 4 of your shot week" on Today and "Protein goal reached." on a past day.
// The sun or moon keeps clear of every word and button at the top, at any hour, on every size, with the longest lines we show.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
const SIZES = [["small iPhone", 320, 568, 0, ""], ["iPhone SE", 375, 667, 0, ""], ["iPhone", 393, 852, 0, ""], ["large iPhone", 440, 956, 0, ""], ["largest text", 393, 852, 40, ""], ["largest text, small", 320, 568, 40, ""], ["Android", 360, 780, 0, "android"], ["Android, largest text", 360, 780, 34, "android"]] as const;
for (const [name, width, height, big, platform] of SIZES) test.describe(name, () => {
  test.use({ viewport: { width, height }, reducedMotion: "reduce", ...(platform ? { qa: { platform } } : {}) } as any);
  test("the sun and moon never touch the words on Today", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    if (big) { await page.addStyleTag({ content: `html{font-size:${big}px !important}` }); await page.evaluate(() => dispatchEvent(new Event("resize"))); }
    await expect(page.locator("#scene-sky .sun")).toBeAttached(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
    const { bad, seen, low } = await page.evaluate(async () => {
      const lib = await import(new URL("lib.js", location.href).href), scene = await import(new URL("scene.js", location.href).href);
      const sky = document.querySelector("#screen .sky") as HTMLElement;
      const bad: string[] = [], seen = new Set<string>(); let low = 0;
      const kinds: [string, object][] = [["today", { isToday: true, name: "Maria", protein: 0, goal: 180, weekDay: 7, anyLogged: true }], ["long name", { isToday: true, name: "Maximiliana", protein: 0, goal: 180, weekDay: 7, anyLogged: true }], ["pill", { isToday: true, name: "Maria", protein: 0, goal: 180, pill: true, pillDay: 365, medication: "Wegovy tablet", anyLogged: true }],
        ["reached", { isToday: true, name: "Maria", protein: 200, goal: 180, anyLogged: true }], ["past, reached", { isToday: false, protein: 200, goal: 180 }], ["past, shot week", { isToday: false, protein: 0, goal: 180, weekDay: 7 }]];
      let greet = sky.querySelector(".greet") as HTMLElement, line = sky.querySelector(".line") as HTMLElement; const h1 = sky.querySelector(".titlerow h1") as HTMLElement;
      if (!line) { line = document.createElement("p"); line.className = "line"; sky.querySelector(".titlerow")!.after(line); }
      for (const [season, sun] of [["winter", { rise: 440, set: 1055 }], ["summer", { rise: 330, set: 1230 }]] as const) for (const [kind, o] of kinds) for (let m = 0; m < 1440; m += 30) {
        const now = new Date(); now.setHours(0, m, 0, 0); const b = lib.skyBand({ now, sun, ...o });
        sky.dataset.tod = b.tod; sky.style.setProperty("--sun-x", b.sunX); sky.style.setProperty("--sun-y", b.sunY);
        if (b.greet) { if (!greet.isConnected) sky.querySelector(".titlerow")!.before(greet); greet.textContent = b.greet; } else { greet.remove(); h1.textContent = "Wednesday, Sep 30"; }
        line.innerHTML = b.line; scene.drawScene();
        const s = document.querySelector("#scene-sky .sun") as HTMLElement, r = s.getBoundingClientRect(), R = r.width / 2, cx = r.left + R, cy = r.top + R; seen.add(b.tod);
        const boxes: [string, DOMRect][] = [];
        for (const e of sky.querySelectorAll(".date,.greet,.titlerow h1,.line,.nav button")) { const cs = e.getBoundingClientRect(); if (cs.width < 4) continue; if (e.matches("button")) { boxes.push(["button", cs]); continue; }
          const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const l of g.getClientRects()) if (l.width > 1) boxes.push([e.className || "title", l]); } }
        const hz = parseFloat((document.getElementById("scene-sea") as HTMLElement).style.top);
        if (r.left < 0 || r.right > innerWidth) bad.push(`${season} ${kind} ${m / 60}h: off the screen`);
        if (hz - r.top < r.height * 0.45) low++;
        for (const [n, l] of boxes) { const d = Math.hypot(Math.max(l.left - cx, 0, cx - l.right), Math.max(l.top - cy, 0, cy - l.bottom)) - R; if (d < 9.5) bad.push(`${season} ${kind} ${m / 60}h: ${d.toFixed(1)} px from ${n}`); }
      }
      return { bad, seen: [...seen].sort(), low };
    });
    expect(seen).toEqual(["dawn", "day", "evening", "night"]);
    expect(bad.length, `${bad.length} times too close:\n${bad.slice(0, 12).join("\n")}`).toBe(0);
    expect(low, "never pushed under the horizon to get there").toBe(0);
  });
});
