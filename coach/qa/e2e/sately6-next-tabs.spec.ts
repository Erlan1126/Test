// His 1.1.0 phone review (Dec 16, L57): switching tabs lagged up to 3 s and sometimes still showed the Coach chat
// on Today; the + button opened the camera before the menu; pressing the tab bar redrew the whole sea.
// Our screenshots were taken after each screen settled, so none of this showed. These test the moments in between.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import type { Page } from "@playwright/test";

const onTab: Record<string, (p: Page) => Promise<boolean>> = {
  today: (p) => p.locator('#screen .ring, #screen .nu-ring, #screen [data-k="water"]').first().isVisible(),
  coach: (p) => p.locator("#screen #cmsg").isVisible(),
  progress: (p) => p.locator('#screen h1', { hasText: /Progress/i }).first().isVisible(),
  settings: (p) => p.locator('#screen h1').first().isVisible(),
};

test("every tab switch replaces the screen at once while the server takes 3 s, and never shows the old tab", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  // Visit each tab once so the phone has a copy, the way a person has after a minute in the app.
  for (const t of ["coach", "progress", "settings", "today"]) { await page.locator(`#tabs [data-tab="${t}"]`).click(); await page.waitForTimeout(600); }
  await page.route("**/api/**", async (r) => { await new Promise((s) => setTimeout(s, 3000)); return r.continue(); });
  for (const t of ["coach", "today", "progress", "settings", "coach", "today", "settings", "today"]) {
    const t0 = Date.now();
    await page.locator(`#tabs [data-tab="${t}"]`).click({ noWaitAfter: true });
    await expect.poll(() => onTab[t](page), { timeout: 600, message: `${t} shows within 600 ms` }).toBe(true);
    expect(Date.now() - t0, `${t} painted`).toBeLessThan(600);
    if (t !== "coach") await expect(page.locator("#screen #cmsg, #screen .chat"), `no Coach chat left on ${t}`).toHaveCount(0);
  }
  await page.unroute("**/api/**");
});

test("the + button opens the Log meal menu first, never the camera", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  // The old photo-first rule switched after 2 photo meals; the menu must come first whatever was logged before.
  await page.evaluate(() => { const s = (window as any).state; if (s?.prefs) s.prefs.mealSrc = ["photo", "photo", "photo"]; });
  const t0 = Date.now();
  await page.locator("#fab-log").click();
  await expect(page.locator("#sheet")).toBeVisible({ timeout: 800 });
  expect(Date.now() - t0).toBeLessThan(800);
  for (const label of ["Take a photo", "Choose from library", "Describe a meal", "Scan a barcode", "Search foods", "Scan a label"])
    await expect(page.locator("#sheet").getByText(label, { exact: true })).toBeVisible();
});

// Turned on when Design 25d5f06 (scene.js ignores is-pressed) is merged; it fails on dd7529a (4 redraws).
test("pressing the tab bar does not redraw the sea", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    (window as any).__seaAdds = 0;
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if ((n as Element).id === "scene-sea") (window as any).__seaAdds++; })
      .observe(document.body, { childList: true });
  });
  // Press and release the tab you are already on (no screen change), and press-then-slide off another tab.
  const cur = page.locator('#tabs [data-tab="today"]');
  for (let i = 0; i < 3; i++) await cur.click();
  const other = await page.locator('#tabs [data-tab="progress"]').boundingBox();
  if (other) { await page.mouse.move(other.x + other.width / 2, other.y + other.height / 2); await page.mouse.down(); await page.mouse.move(other.x + other.width / 2, other.y - 80); await page.mouse.up(); }
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__seaAdds)).toBe(0);
});

test("focusing the Coach box without the keyboard rising keeps the composer and the tab bar still", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#cmsg").waitFor();
  await page.waitForTimeout(500);
  const before = await page.locator("#cmp").boundingBox();
  await page.locator("#cmsg").focus();
  await page.waitForTimeout(300);
  const after = await page.locator("#cmp").boundingBox();
  expect(await page.evaluate(() => document.documentElement.classList.contains("kb-coach"))).toBe(false);
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0)), "composer did not jump").toBeLessThan(2);
  await expect(page.locator("#tabs")).toBeVisible();
});
