// Goodserving 1.0.1 polish (Design section 36, his 6.11 notes): the tab bar sits where iOS 26 puts its floating bar
// (21 pt above the edge on Face ID iPhones, 12 pt on Home-button ones), and the night moon is a 44 px crescent.
// Desktop Chromium reports env(safe-area-inset-bottom) = 0, so a Face ID phone is simulated with --safe-bottom: 34px.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const FACE_ID = { width: 393, height: 852 };
// QA_LOOK=<folder> saves a picture of each checked screen for a person to look at.
const look = async (p: Page, name: string) => { if (process.env.QA_LOOK) await p.screenshot({ path: `${process.env.QA_LOOK}/${name}.png` }); };
const faceId = (p: Page) => p.addStyleTag({ content: ":root{--safe-bottom:34px !important}" });
const rect = (p: Page, sel: string) => p.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
/** Top of the floating chrome at the bottom: the tab bar and, when shown, the Log meal button beside it. */
const chromeTop = (p: Page) => p.evaluate(() => {
  const tops = [document.getElementById("tabs"), document.getElementById("fab-log")]
    .filter((e): e is HTMLElement => !!e && !e.hidden && getComputedStyle(e).display !== "none" && Number(getComputedStyle(e).opacity) > 0.05)
    .map((e) => e.getBoundingClientRect().top);
  return Math.min(innerHeight, ...tops);
});

test("tab bar: 21 pt above the edge on a Face ID iPhone, 12 pt on a Home-button iPhone", async ({ app: page }) => {
  await page.setViewportSize(FACE_ID);
  await signUpAndSetup(page); await dismissPaywall(page);
  await faceId(page);
  const bar = await rect(page, "#tabs");
  expect(Math.round(FACE_ID.height - bar.bottom)).toBe(21);
  const fab = await rect(page, "#fab-log");
  expect(Math.round(fab.bottom), "Log meal sits on the same line as the bar").toBe(Math.round(bar.bottom));
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addStyleTag({ content: ":root{--safe-bottom:0px !important}" });
  const se = await rect(page, "#tabs");
  expect(Math.round(667 - se.bottom)).toBe(12);
});

test("Face ID: the last meal scrolls fully clear of the tab bar and Log meal", async ({ app: page }) => {
  await page.setViewportSize(FACE_ID);
  await signUpAndSetup(page); await dismissPaywall(page);
  await faceId(page);
  for (let i = 0; i < 5; i++) { await UI.easyLog(page).click(); await expect(page.locator("#sheet")).toBeHidden(); }
  // Today can grow after the last log (goal moment, refreshed cards): scroll to the true bottom once the
  // page height has settled, the way a person keeps scrolling, then measure.
  await expect.poll(async () => page.evaluate(async () => {
    const s = document.scrollingElement!; const h = s.scrollHeight; s.scrollTo(0, h);
    await new Promise((r) => setTimeout(r, 350));
    return s.scrollHeight === h && Math.abs(s.scrollTop + innerHeight - s.scrollHeight) < 2;
  }), { timeout: 10_000 }).toBe(true);
  const lastMeal = await page.locator("#meals > *").last().evaluate((e) => e.getBoundingClientRect().bottom);
  const lastThing = await page.evaluate(() => Math.max(...[...document.querySelectorAll<HTMLElement>("#screen *")]
    .filter((e) => e.offsetParent && getComputedStyle(e).position !== "fixed" && e.getBoundingClientRect().height > 0 && (e.innerText || "").trim())
    .map((e) => e.getBoundingClientRect().bottom)));
  const top = await chromeTop(page);
  await look(page, "faceid-today-bottom");
  expect(lastMeal, "last meal row ends above the floating bar").toBeLessThanOrEqual(top - 8);
  expect(lastThing, "nothing on Today ends under the floating bar at the bottom of the scroll").toBeLessThanOrEqual(top);
});

test("Face ID: the toast shows above the bar and Log meal, inside the screen", async ({ app: page }) => {
  await page.setViewportSize(FACE_ID);
  await signUpAndSetup(page); await dismissPaywall(page);
  await faceId(page);
  await UI.addWater(page).click();
  await expect(page.locator("#toast")).toBeVisible();
  await page.waitForTimeout(600); // let it finish sliding in
  const t = await rect(page, "#toast"); await look(page, "faceid-toast");
  expect(t.bottom).toBeLessThanOrEqual((await chromeTop(page)) - 8);
  expect(t.top).toBeGreaterThan(0);
  expect(t.left).toBeGreaterThanOrEqual(0); expect(t.right).toBeLessThanOrEqual(FACE_ID.width);
});

test("Face ID: the Coach composer sits above the tab bar with a clear gap", async ({ app: page }) => {
  await page.setViewportSize(FACE_ID);
  await signUpAndSetup(page); await dismissPaywall(page);
  await faceId(page);
  await page.locator('nav [data-tab="coach"], [data-tab="coach"]').first().click();
  await expect(page.locator("#cmsg")).toBeVisible();
  await look(page, "faceid-coach");
  const c = await rect(page, "#cmp"); const bar = await rect(page, "#tabs");
  expect(c.bottom, "composer above the bar").toBeLessThanOrEqual(bar.top - 6);
  expect(bar.top - c.bottom, "composer not floating far above the bar").toBeLessThanOrEqual(24);
  const fabShown = await page.locator("#fab-log").evaluate((e) => !e.hidden && getComputedStyle(e).display !== "none" && Number(getComputedStyle(e).opacity) > 0.05);
  if (fabShown) { const f = await rect(page, "#fab-log"); expect(c.bottom <= f.top || c.top >= f.bottom, "composer clear of Log meal").toBe(true); }
});

for (const scheme of ["light", "dark"] as const) {
  test(`night moon at 375 (${scheme}): 44 px crescent inside the band, touching no text`, async ({ app: page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.clock.install({ time: new Date("2026-12-14T23:30:00-05:00") });
    await signUpAndSetup(page, { name: "Maria Lopez" }); await dismissPaywall(page);
    const band = page.locator("#screen .sky");
    await expect(band).toHaveAttribute("data-tod", "night");
    await look(page, `moon-375-${scheme}`);
    const moon = await rect(page, "#screen .sky .sun"); const sky = await rect(page, "#screen .sky");
    expect(Math.round(moon.width)).toBe(44); expect(Math.round(moon.height)).toBe(44);
    expect(moon.left).toBeGreaterThanOrEqual(sky.left); expect(moon.right).toBeLessThanOrEqual(sky.right);
    expect(moon.top).toBeGreaterThanOrEqual(sky.top); expect(moon.bottom).toBeLessThanOrEqual(sky.bottom);
    const hits = await page.evaluate((m) => [...document.querySelectorAll<HTMLElement>("#screen .sky *")]
      .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top; })
      .map((e) => e.textContent!.trim().slice(0, 30)), moon);
    expect(hits, "text under the moon").toEqual([]);
  });
}
