// Sately for Android / Google Play (his yes, Dec 19 2026). The same screens run on both phones; these tests run them
// as Android and check that nothing reads like an iPhone: no Apple sign-in, no Apple code sheet, Google Play wording
// and links, Health Connect held back until Google approves it, and a back button that never dead-ends.
import { test, expect, signUpAndSetup, dismissPaywall, openPro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const IPHONE_WORDS = /apple|app store|iphone|itunes|itms/i;
const back = (page: Page) => page.evaluate(() => (window as any).__qa.back());
const tab = (page: Page, name: string) => page.locator(`#tabs [data-tab="${name}"]`);

test.describe("Android", () => {
  test.use({ qa: { platform: "android" } });

  test("sign up and log in offer email only, with no Apple button", async ({ app: page }) => {
    await page.goto("/");
    await UI.haveAccount(page).click();
    await expect(UI.emailField(page)).toBeVisible();
    await expect(page.locator("#apple")).toHaveCount(0);
    await expect(page.locator("#screen")).not.toContainText(IPHONE_WORDS);
  });

  test("Pro: Google account wording, no code redemption, and nothing that names Apple", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    const sheet = page.locator("#sheet");
    await expect(sheet.locator(".legal").first()).toContainText(/charged to your Google account/i);
    await expect(sheet.locator(".legal").first()).toContainText(/in Google Play, your profile, Payments and subscriptions/i);
    await expect(sheet.locator("#pw-redeem")).toHaveCount(0);
    await expect(sheet.locator("#pw-restore")).toBeVisible();
    await expect(sheet).not.toContainText(IPHONE_WORDS);
  });

  test("You: no Health row until Google approves it, and no iPhone words on any tab", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    for (const t of ["today", "coach", "progress", "settings"]) {
      await tab(page, t).click();
      await expect(tab(page, t)).toHaveAttribute("aria-current", "page");
      await expect(page.locator("#screen")).not.toContainText(IPHONE_WORDS);
    }
    await expect(page.locator("#hk")).toHaveCount(0);
    await expect(page.locator("#activity .act-card")).toHaveCount(0);
    const calls = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "Health").length);
    expect(calls).toBe(0);
  });

  test("the back button closes a sheet, then returns to Today, then leaves the app", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tab(page, "settings").click();
    await page.locator("#units").click();
    await expect(page.locator("#sheet")).toBeVisible();
    await back(page);
    await expect(page.locator("#sheet")).toBeHidden();
    await expect(tab(page, "settings")).toHaveAttribute("aria-current", "page");
    await back(page);
    await expect(tab(page, "today")).toHaveAttribute("aria-current", "page");
    const left = () => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "App" && c.method === "minimizeApp").length);
    expect(await left()).toBe(0);
    await back(page);
    expect(await left()).toBe(1);
  });
});

test("iPhone is unchanged: Apple sign-in is offered and no back-button listener is set", async ({ app: page }) => {
  await page.goto("/");
  await UI.haveAccount(page).click();
  await expect(page.locator("#apple")).toBeVisible();
  const listeners = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "App").length);
  expect(listeners).toBe(0);
});
