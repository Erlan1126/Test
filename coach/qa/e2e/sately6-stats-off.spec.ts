// "Share usage stats" off: the phone sends no steps at all, and the health data policy can be opened from the same sheet
// (Washington counts a link in the app's settings as part of the "homepage", RCW 19.373.010(16)).
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

test("usage stats off: no step leaves the phone; on again: they are sent", async ({ app: page }) => {
  await signUpAndSetup(page, { share: true }); await dismissPaywall(page);
  let sent = 0;
  page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") sent++; });
  const flush = async () => { await page.evaluate(() => { const set = (v: string) => Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); set("hidden"); document.dispatchEvent(new Event("visibilitychange")); set("visible"); }); await page.waitForTimeout(300); };
  await flush(); sent = 0;
  const openSheet = async () => { await page.locator('#tabs [data-tab="settings"]').click(); await page.getByRole("button", { name: /AI and privacy/ }).click(); await expect(page.locator("#share")).toBeAttached(); };
  await openSheet();
  await expect(page.locator('#sheet a[href$="/health-data-privacy"]')).toBeVisible();
  await page.locator("label.toggle", { has: page.locator("#share") }).click();
  await expect(page.locator("#share")).not.toBeChecked();
  await page.locator("#sheet [data-close]").first().click();
  await page.locator('#tabs [data-tab="today"]').click();
  await UI.easyLog(page).click();
  await flush();
  expect(sent).toBe(0);
  await openSheet();
  await page.locator("label.toggle", { has: page.locator("#share") }).click();
  await expect(page.locator("#share")).toBeChecked();
  await page.locator("#sheet [data-close]").first().click();
  await page.locator('#tabs [data-tab="today"]').click();
  await UI.easyLog(page).click();
  await expect.poll(async () => { await flush(); return sent; }, { timeout: 10_000 }).toBeGreaterThan(0);
});
