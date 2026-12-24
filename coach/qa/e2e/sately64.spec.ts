// Goodserving 6.4: the Today welcome band (spec 12). Greeting by the clock, "Welcome back" after a 20 h gap,
// nothing on past days, never a weight, and nothing sideways on the smallest iPhone.
import { UI } from "./ui";
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import type { Page } from "@playwright/test";

const band = (p: Page) => p.locator("#screen .sky");
const greet = (p: Page) => band(p).locator(".greet");
const at = (hhmm: string, day = "2026-12-14") => new Date(`${day}T${hhmm}:00-05:00`);

// The sky follows the real sun for the time zone (next update): New York on Dec 14 has sunrise about 7:12 and
// sunset about 16:29, so 17:00 is the evening sky and 18:30 is already night. The greeting still follows the clock.
for (const [time, tod, hello] of [["08:00", "dawn", "Good morning"], ["14:00", "day", "Good afternoon"], ["17:00", "evening", "Good evening"], ["18:30", "night", "Good evening"], ["23:30", "night", "Good evening"]] as const) {
  test(`welcome band at ${time}: "${hello}, Maria" on a ${tod} sky`, async ({ app: page }) => {
    await page.clock.install({ time: at(time) });
    await signUpAndSetup(page, { name: "Maria Lopez" }); await dismissPaywall(page);
    await expect(band(page)).toHaveAttribute("data-tod", tod);
    await expect(greet(page), "first name only").toHaveText(`${hello}, Maria`);
    await expect(band(page).locator(".sun")).toHaveAttribute("aria-hidden", "true");
  });
}

test("Welcome back after 20 hours away, not after 2", async ({ app: page }) => {
  await page.clock.install({ time: at("08:00") });
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(greet(page)).toHaveText("Good morning, Maria");
  // Two hours later, same day: still the clock greeting.
  await page.clock.setSystemTime(at("10:00")); await page.reload();
  await expect(greet(page)).toHaveText("Good morning, Maria");
  // 21 hours after that (next day, 07:00): welcome back, sky still follows the clock.
  await page.clock.setSystemTime(at("07:00", "2026-12-15")); await page.reload();
  await expect(page.locator("#screen")).toContainText(/dec 15|tuesday/i);
  await expect(greet(page)).toHaveText("Welcome back, Maria");
  await expect(band(page)).toHaveAttribute("data-tod", "dawn");
  // A re-render the same session keeps it (it describes this visit), and it fades in only once.
  await UI.dayBack(page); await UI.dayOn(page);
  await expect(greet(page)).toHaveText("Welcome back, Maria");
  await expect(greet(page)).not.toHaveClass(/\bin\b/);
});

test("a past day keeps the sky of right now, with no greeting (big update)", async ({ app: page }) => {
  await page.clock.install({ time: at("09:00") });
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(greet(page)).toBeVisible();
  const now = await band(page).getAttribute("data-tod");
  await UI.dayBack(page);
  await expect(band(page)).toHaveAttribute("data-tod", now!);
  await expect(band(page).locator(".greet, .line, .brandmark")).toHaveCount(0);
  await expect(band(page).locator("h1")).toHaveText("Yesterday");
  await UI.dayOn(page);
  await expect(greet(page)).toBeVisible();
});

test("the band never shows a weight, and a name can't inject markup", async ({ app: page }) => {
  await page.clock.install({ time: at("12:00") });
  await signUpAndSetup(page, { name: `<img src=x onerror="window.__xss=1">`, weight: "212", goal: "170" }); await dismissPaywall(page);
  const text = await band(page).innerText();
  expect(text, "no weight, no goal weight, no unit").not.toMatch(/\b212\b|\b170\b|\blbs?\b|\bkg\b|pounds/i);
  await expect(band(page).locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  // Long names are cut to 20 characters of the first word.
  await expect(greet(page)).not.toContainText("onerror");
});

test("smallest iPhone: nothing sideways, the greeting fits in two lines at most, focus card above the fold", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.clock.install({ time: at("08:00") });
  await signUpAndSetup(page, { name: "Josefina" }); await dismissPaywall(page);
  await expect(greet(page)).toHaveText("Good morning, Josefina");
  const m = await page.evaluate(() => {
    const g = document.querySelector("#screen .sky .greet") as HTMLElement;
    const l = document.querySelector("#screen .sky .line") as HTMLElement | null;
    const lh = (el: HTMLElement) => parseFloat(getComputedStyle(el).lineHeight);
    const sky = document.querySelector("#screen .sky")!.getBoundingClientRect();
    const first = document.querySelector("#screen .sky")!.nextElementSibling as HTMLElement | null;
    return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      gLines: g.getBoundingClientRect().height / lh(g), lLines: l ? l.getBoundingClientRect().height / lh(l) : 0,
      skyW: sky.width, nextBottom: first ? first.getBoundingClientRect().bottom : 0, vh: innerHeight };
  });
  // Design §31: nothing in the header text overlaps the horizon sun.
  const hits = await page.evaluate(() => {
    const sun = document.querySelector("#screen .sky .sun")?.getBoundingClientRect();
    if (!sun || !sun.width) return [];
    return [...document.querySelectorAll("#screen .sky .greet, #screen .sky .line, #screen .sky .dayrow .date")].filter((e) => {
      const r = e.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(e);
      return [...range.getClientRects()].some((t) => t.width && t.right > sun.left + 2 && t.left < sun.right - 2 && t.bottom > sun.top + 2 && t.top < sun.bottom - 2) && r.width > 0;
    }).map((e) => e.className);
  });
  expect(hits, "header text overlaps the sun").toEqual([]);
  expect(m.sw, "no sideways scroll").toBeLessThanOrEqual(m.cw);
  // 6.4 had a 22 px greeting on one line; 6.8 (Design §31) makes it the 28 px headline, which may wrap to a balanced 2nd line on the narrowest phone.
  expect(m.gLines, "greeting at most 2 lines").toBeLessThan(2.5);
  expect(m.lLines, "line at most 2 lines").toBeLessThan(2.5);
  expect(m.skyW, "band is full width, not wider").toBeLessThanOrEqual(m.cw + 0.5);
  expect(m.nextBottom, "the card under the band is fully visible on first screen").toBeLessThanOrEqual(m.vh);
});
