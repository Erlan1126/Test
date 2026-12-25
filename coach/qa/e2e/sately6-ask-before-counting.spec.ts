// Apple 5.1.1(ii) and (iii), Dec 24: nobody is counted before they say yes, and choosing one photo never asks for the
// whole library. Written by QA from the rule, not from the fix.
import type { Page } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

const calls = (page: Page) => page.evaluate(() => (window as any).__qa.calls.map((c: any) => `${c.plugin}.${c.method}`)) as Promise<string[]>;
/** Leaves the app and comes back: the moment waiting steps are sent. */
const leave = async (page: Page) => {
  for (const s of ["hidden", "visible"]) await page.evaluate((v) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange"));
  }, s);
  await page.waitForTimeout(700);
};
const statsRow = async (page: Page) => {
  await UI.tabMe(page).click(); await page.locator("#screen").getByText("AI and privacy", { exact: true }).click();
  return UI.sheet(page).locator("#share");
};

test("nothing is counted before a yes; a yes counts from then on; a no stops it", async ({ app: page }) => {
  const sent: any[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && /\/api\/events$/.test(new URL(r.url()).pathname)) sent.push(r.postDataJSON()); });
  await page.goto("/"); await page.waitForTimeout(500); await leave(page);
  expect(sent, "before sign-up").toEqual([]);
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  expect(sent, "after sign-up, setup and a meal").toEqual([]);
  expect((await calls(page)).filter((c) => /AdServices|Attribution/i.test(c)), "Apple's ad code").toEqual([]);

  const box = await statsRow(page);
  await expect(box, "Share usage stats starts off").not.toBeChecked();
  // The yes rests on these words, so they say what is sent, that it is linked to the account, who handles it, and how to stop.
  for (const w of ["Off until you turn it on", "linked to your account number", "where you heard about us", "crash reports", "PostHog, RevenueCat and Sentry", "Turn it off here anytime"]) await expect(box.locator("xpath=ancestor::label[1]")).toContainText(w);
  await box.locator("xpath=ancestor::label[1]").click(); await expect(box).toBeChecked();
  await page.keyboard.press("Escape"); await UI.tabProgress(page).click(); await UI.tabToday(page).click();
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  const names = sent.flatMap((s) => s.events.map((e: any) => e.name));
  expect(names, "steps after the yes are sent").toContain("meal_logged");
  expect(names.filter((n) => /welcome|signup|setup/.test(n)), "steps from before the yes are never sent later").toEqual([]);

  const again = await statsRow(page); const before = sent.length;
  await again.locator("xpath=ancestor::label[1]").click(); await expect(again).not.toBeChecked();
  await page.keyboard.press("Escape"); await UI.tabToday(page).click();
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  expect(sent.slice(before), "after a no").toEqual([]);
});

test.describe("photos not allowed", () => {
  test.use({ qa: { camera: "denied" } });
  test("choosing one photo works without asking for the library", async ({ app: page }) => {
    await page.goto("/"); await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click();
    await UI.sheet(page).locator("#lib").click();
    const allow = UI.allowAi(page);
    if (await allow.isVisible({ timeout: 2000 }).catch(() => false)) await allow.click();
    await expect.poll(async () => (await calls(page)).filter((c) => /^SatelyPhotos\./.test(c)), { timeout: 8000 }).toContain("SatelyPhotos.pick"); // Apple's own picker: the camera plugin asks for the library by itself
    for (const c of ["Camera.requestPermissions", "Camera.chooseFromGallery", "Camera.getPhoto"]) expect(await calls(page)).not.toContain(c);
  });
});
