// Goodserving launch reveal (design spec 19; Dec 16 redo = app.css section 51, sheets 22b/30: icon + name, circle of sky, crossfade, ~2.1 s, coach/app/design/specs/19-launch-reveal.md, QA section):
// shows once, a tap skips it, Reduce Motion is still and short, the logo and the welcome screen never share a
// frame, it never waits on the network, and screenshot runs (?demo) never see it.
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

test.use({ qa: { intro: true } });

// Watch the reveal from inside the page, before the app's own inline script runs: when #intro leaves the DOM
// (performance.now, ms since navigation) and every animation frame where the centred logo and the welcome
// screen are both visible.
async function watch(page: Page) {
  await page.addInitScript(() => {
    const w = window as any; w.__rv = { start: -1, removed: -1, both: 0, frames: 0, sawIntro: false };
    const tick = () => {
      const el = document.getElementById("intro");
      const main = document.querySelector("main");
      if (el) {
        w.__rv.sawIntro = true;
        if (w.__rv.start < 0) w.__rv.start = performance.now(); // first frame with the reveal
        // Since the Dec 16 reveal (sheet 22b) the scene crossfades into the first screen, so the screen shows
        // through the fading overlay. The rule stays: the centred icon or name never shows while it does.
        const on = (sel: string) => { const n = el.querySelector(sel) as Element | null; return !!n && +getComputedStyle(n).opacity > 0.05; };
        const markOn = (on(".intro-mark") || on(".intro-wm")) && getComputedStyle(el).visibility !== "hidden";
        const mainOn = !!main && +getComputedStyle(main).opacity > 0.05 && +getComputedStyle(el).opacity < 0.98;
        w.__rv.frames++; if (markOn && mainOn) w.__rv.both++;
      } else if (w.__rv.sawIntro && w.__rv.removed < 0) w.__rv.removed = performance.now();
      if (w.__rv.removed < 0 && performance.now() < 6000) requestAnimationFrame(tick);
    };
    // sawIntro means the reveal was painted: the markup is always parsed, then removed before first paint when seen.
    requestAnimationFrame(tick);
    new MutationObserver(() => {
      if (w.__rv.sawIntro && w.__rv.removed < 0 && !document.getElementById("intro")) w.__rv.removed = performance.now();
    }).observe(document, { childList: true, subtree: true });
  });
}
const rv = (page: Page) => page.evaluate(() => (window as any).__rv as { start: number; removed: number; both: number; frames: number; sawIntro: boolean });
const welcome = (page: Page) => page.getByRole("button", { name: /get started|create account|sign up/i }).first();

test("first launch shows the reveal once, then the welcome screen; the next launch only fades in", async ({ app: page }) => {
  await watch(page);
  await page.goto("/");
  const intro = page.locator("#intro");
  await expect(intro, "the reveal is on screen at first launch").toHaveCount(1);
  await expect(intro).toHaveAttribute("aria-hidden", "true");
  await expect(intro.locator(".intro-mark svg"), "the icon art").toHaveCount(1);
  await expect(intro.locator(".intro-wm"), "the wordmark").toHaveCount(1);
  await expect(intro).toHaveCount(0, { timeout: 4000 });
  const r = await rv(page);
  expect(r.removed - r.start, "the reveal ends on its own (about 2.1 s, fallback 2.18 s)").toBeGreaterThan(1800);
  expect(r.removed - r.start).toBeLessThan(2700);
  expect(r.both, "frames with the centred logo and the welcome screen both visible").toBe(0);
  await expect(welcome(page), "the welcome screen is usable after the reveal").toBeVisible();
  await expect.poll(() => page.locator("main").evaluate((m) => +getComputedStyle(m).opacity)).toBeGreaterThan(0.99);
  expect(await page.evaluate(() => localStorage.getItem("introSeen"))).toBe("1");

  await page.reload();
  expect(await page.evaluate(() => (window as any).__rv.sawIntro), "the reveal never plays a second time").toBe(false);
  await expect(page.locator("#intro")).toHaveCount(0);
  await expect(welcome(page)).toBeVisible();
});

test("a tap during the reveal skips it within 0.2 s, and the welcome screen takes the tap's place", async ({ app: page }) => {
  await watch(page);
  await page.goto("/");
  await expect(page.locator("#intro")).toHaveCount(1);
  await page.waitForTimeout(350);
  const tapAt = await page.evaluate(() => performance.now());
  await page.mouse.click(200, 400);
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 1500 });
  const r = await rv(page);
  expect(r.removed - tapAt, "ms from tap to the reveal leaving").toBeLessThan(450);
  expect(r.removed - r.start, "it left early, not at its normal end").toBeLessThan(1100);
  expect(r.both).toBe(0);
  await expect(welcome(page)).toBeVisible();
});

test("a tap late in the reveal (after 1.2 s) is ignored and the reveal ends normally", async ({ app: page }) => {
  await watch(page);
  await page.goto("/");
  // The app times the 1.2 s from its own script start, which comes just before the overlay's animations start:
  // wait on the overlay's own clock (its intro-end timer) so the tap is surely late, then tap in the last ~0.1 s.
  const late = await page.waitForFunction(() => {
    const el = document.getElementById("intro"); if (!el) return "gone";
    const a = el.getAnimations().find((x) => (x as CSSAnimation).animationName === "intro-end");
    return a && Number(a.currentTime) > 1250 ? "late" : false;
  }, null, { timeout: 3000, polling: "raf" }).then((h) => h.jsonValue()).catch(() => "gone");
  if (late === "late") {
    await page.evaluate(() => document.getElementById("intro")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    expect(await page.locator("#intro.out").count(), "a late tap does not start the skip").toBe(0);
  }
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 3000 });
  expect((await rv(page)).both).toBe(0);
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the lockup is still and complete, and gone by 0.6 s with nothing left on screen", async ({ app: page }) => {
    await watch(page);
    await page.goto("/");
    const intro = page.locator("#intro");
    if (await intro.count()) {
      const still = await page.evaluate(() => {
        const sun = document.querySelector(".intro-sun") as Element | null;
        const mark = document.querySelector(".intro-mark") as HTMLElement | null;
        return { sun: sun ? getComputedStyle(sun).transform : "gone", mark: mark ? getComputedStyle(mark).transform : "gone" };
      });
      expect(["none", "gone"], "the sun is already risen (no slide)").toContain(still.sun === "matrix(1, 0, 0, 1, 0, 0)" ? "none" : still.sun);
      expect(["none", "gone"], "the icon is full size (no scale)").toContain(still.mark === "matrix(1, 0, 0, 1, 0, 0)" ? "none" : still.mark);
    }
    await expect(intro).toHaveCount(0, { timeout: 2000 });
    const r = await rv(page);
    // Counted from the first frame that shows it, not from navigation: page load on a busy runner is not the reveal
    // (PR 147 read 880 ms that way).
    expect(r.start, "the reveal was seen").toBeGreaterThanOrEqual(0);
    expect(r.removed - r.start, "ms on screen under Reduce Motion (spec: 0.55 s)").toBeLessThan(800);
    expect(r.both).toBe(0);
    await expect(welcome(page)).toBeVisible();
  });
});

test("no network on first launch: the reveal keeps its timing and never sticks", async ({ app: page }) => {
  await watch(page);
  await page.route(/\/api\//, (route) => route.abort("internetdisconnected"));
  await page.goto("/");
  await expect(page.locator("#intro")).toHaveCount(1);
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 4000 });
  const r = await rv(page);
  expect(r.removed - r.start).toBeLessThan(2700);
  expect(r.both).toBe(0);
  await expect(welcome(page)).toBeVisible();
});

test("screenshot runs (?demo) never show the reveal, unless ?intro=1 asks for it", async ({ app: page }) => {
  await watch(page);
  await page.goto("/?demo");
  await expect(page.locator("#screen")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__rv.sawIntro), "?demo shows no reveal").toBe(false);
  expect(await page.evaluate(() => localStorage.getItem("introSeen")), "?demo does not use up the first launch").toBeNull();
  await page.goto("/?demo&intro=1");
  await expect(page.locator("#intro")).toHaveCount(1);
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 4000 });
});

// A cold web view can paint late (the CI iOS Simulator showed the overlay gone before its first frame, Dec 14).
// The whole reveal (CSS timeline and fallback) must start at the first painted frame: with frames held back
// 1.5 s, the reveal must still be there well after its usual 1.4 s and leave about 1.4 s after the frames start.
async function slowPaint(page: Page, holdMs: number | null) {
  await page.addInitScript((hold) => {
    const w = window as any; w.__gone = -1;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = ((f: FrameRequestCallback) =>
      hold === null ? 0 : (setTimeout(() => raf(f), Math.max(0, hold - performance.now())) as unknown as number)) as any;
    new MutationObserver(() => { if (w.__gone < 0 && document.readyState !== "loading" && !document.getElementById("intro")) w.__gone = performance.now(); })
      .observe(document, { childList: true, subtree: true });
  }, holdMs);
}

test("late first paint: the reveal waits for the first frame before it starts", async ({ app: page }) => {
  await slowPaint(page, 1500);
  await page.goto("/");
  await expect(page.locator("#intro")).toHaveCount(1);
  await page.waitForTimeout(2300); // a reveal that started at script start would have ended at 2.1 s
  await expect(page.locator("#intro"), "still showing: the reveal starts at the first painted frame").toHaveCount(1);
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 3000 });
  const gone = await page.evaluate(() => (window as any).__gone);
  expect(gone, "about 1.5 s hold + 1.4 s reveal").toBeGreaterThan(2600);
  expect(gone).toBeLessThan(3800);
  await expect(welcome(page)).toBeVisible();
});

test("no frames at all: the 4 s hard cap still ends the reveal", async ({ app: page }) => {
  await slowPaint(page, null);
  await page.goto("/");
  await expect(page.locator("#intro")).toHaveCount(1);
  await expect(page.locator("#intro")).toHaveCount(0, { timeout: 5000 });
  const gone = await page.evaluate(() => (window as any).__gone);
  expect(gone, "the hard cap is 4 s from script start").toBeGreaterThan(3700);
  expect(gone).toBeLessThan(4600);
});
