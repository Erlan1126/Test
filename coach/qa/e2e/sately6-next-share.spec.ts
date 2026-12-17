// Platform (Dec 17): "Share usage stats" in You > AI and privacy, default on. Off, every /api/events body says
// share:false, so the server keeps the events and never passes them to PostHog.
import { test, expect, signUpAndSetup, dismissPaywall, openPro } from "./fixtures";
import type { Page } from "@playwright/test";
const hide = (page: Page) => page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); });
import { UI } from "./ui";

test("Share usage stats: on by default, and off sends share:false with the events", async ({ app: page }) => {
  const bodies: { share?: boolean; events: { name: string }[] }[] = [];
  await page.route("**/api/events", async (r) => { bodies.push(JSON.parse(r.request().postData() || "{}")); await r.continue(); });
  await signUpAndSetup(page); await dismissPaywall(page);
  await hide(page);
  await UI.tabMe(page).click();
  await page.locator("#screen #ai").click();
  const sheet = UI.sheet(page);
  await expect(sheet.getByText("Share usage stats")).toBeVisible();
  await expect(sheet.getByText(/never your meals, weight or health data/i)).toBeVisible();
  const box = sheet.locator("#share");
  await expect(box).toBeChecked();
  await expect.poll(() => bodies.length, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(bodies.every((b) => b.share === true)).toBe(true);
  await sheet.locator("label.toggle").filter({ hasText: "Share usage stats" }).click();
  await expect(box).not.toBeChecked();
  const before = bodies.length;
  await page.locator("#sheet [data-close]").last().click(); await expect(page.locator("#sheet")).toBeHidden();
  await UI.tabToday(page).click();
  await openPro(page); // tracks meal_logged and paywall_view
  await hide(page);
  await expect.poll(() => bodies.length, { timeout: 10_000 }).toBeGreaterThan(before);
  expect(bodies.slice(before).every((b) => b.share === false)).toBe(true);
});
