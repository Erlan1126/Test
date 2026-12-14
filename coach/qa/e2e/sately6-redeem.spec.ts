// 1.0.1 (his OK Dec 14, Coding b7a7f88): Redeem a code (Apple's sheet via RevenueCat) and the optional
// "Where did you hear about Sately?" tap in setup. The shim's Purchases.presentCodeRedemptionSheet is steered by qa.redeem.
import { test, expect, signUpAndSetup, dismissPaywall, email, PASSWORD, STUB, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const setVis = (page: Page, v: "hidden" | "visible") => page.evaluate((v) => {
  Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, v);
const events = (page: Page) => {
  const got: any[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") got.push(...(r.postDataJSON()?.events || [])); });
  return got;
};
async function openAccount(page: Page) {
  await UI.tabMe(page).click();
  await page.locator("#acct").click();
  await expect(sheet(page)).toContainText(/Account/);
}
const calls = (page: Page) => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.method === "presentCodeRedemptionSheet").length);

test.describe("Redeem a code", () => {
  test("from the paywall: Apple's sheet opens, the code works, Pro is welcomed and redeem_done is sent", async ({ app: page }) => {
    const ev = events(page);
    await signUpAndSetup(page);
    await sheet(page).getByRole("button", { name: /^continue$/i }).click(); // "Your plan is ready" -> the paywall
    const link = sheet(page).locator("#pw-redeem");
    await expect(link).toBeVisible();
    await expect(link).toHaveText(/redeem a code/i);
    await link.click();
    await expect.poll(() => calls(page)).toBe(1);
    await expect(UI.toast(page)).toContainText(/your code worked\. welcome to pro/i, { timeout: 10_000 });
    await expect(page.locator("#sheet")).toBeHidden();
    await setVis(page, "hidden"); // flush analytics
    await expect.poll(() => ev.map((e) => e.name)).toEqual(expect.arrayContaining(["redeem_open", "redeem_done"]));
    await setVis(page, "visible");
    await openAccount(page);
    await expect(sheet(page).locator("#redeem")).toHaveCount(0); // subscribed: no Redeem, Manage instead
    await expect(sheet(page)).toContainText(/manage subscription/i);
  });

  test.describe("closed without a code, used later", () => {
    test.use({ qa: { redeem: "close" } });
    test("from Account: nothing happens until Pro is real; coming back to the app then welcomes Pro", async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await openAccount(page);
      await sheet(page).locator("#redeem").click();
      await expect.poll(() => calls(page)).toBe(1);
      await page.waitForTimeout(4600); // first check at 4 s: still free
      await expect(UI.toast(page)).not.toContainText(/code worked/i);
      // The code is used in the App Store, then the person comes back to Sately.
      const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
      const me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
      await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: me.id }) });
      await setVis(page, "hidden"); await setVis(page, "visible");
      await expect(UI.toast(page)).toContainText(/your code worked/i, { timeout: 8000 });
    });
  });

  test.describe("the sheet can't open", () => {
    test.use({ qa: { redeem: "fail" } });
    test("says so plainly, nothing else changes", async ({ app: page, problems }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await openAccount(page);
      await sheet(page).locator("#redeem").click();
      await expect(UI.toast(page)).toContainText(/couldn't open the code sheet/i);
      problems.errors.splice(0);
    });
  });

  test.describe("older RevenueCat plugin", () => {
    test.use({ qa: { redeem: "missing" } });
    test("no Redeem button anywhere when the plugin can't show Apple's sheet", async ({ app: page }) => {
      await signUpAndSetup(page);
      await sheet(page).getByRole("button", { name: /^continue$/i }).click();
      await expect(sheet(page).locator("#pw-restore")).toBeVisible();
      await expect(sheet(page).locator("#pw-redeem")).toHaveCount(0);
      await dismissPaywall(page);
      await openAccount(page);
      await expect(sheet(page).locator("#redeem")).toHaveCount(0);
    });
  });
});

test.describe("Where did you hear about Sately? (setup, optional)", () => {
  async function toStep4(page: Page) {
    await page.goto("/");
    await UI.getStarted(page).click();
    await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(email()); await UI.passwordField(page).fill(PASSWORD);
    await UI.createAccount(page).click();
    await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
    await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
    await UI.confirmProtein(page).click();
    await expect(page.locator("fieldset.source")).toBeVisible();
  }
  const chip = (page: Page, name: RegExp) => page.locator("fieldset.source").getByRole("button", { name });

  test("one tap picks, a second tap clears, only one at a time; the pick goes only into setup_done", async ({ app: page }) => {
    const ev = events(page);
    await toStep4(page);
    const chips = page.locator("fieldset.source [data-src]");
    await expect(chips).toHaveCount(8);
    for (let i = 0; i < 8; i++) await expect(chips.nth(i)).toHaveAttribute("aria-pressed", "false");
    await chip(page, /^tiktok$/i).click();
    await expect(chip(page, /^tiktok$/i)).toHaveAttribute("aria-pressed", "true");
    await chip(page, /a creator/i).click();
    await expect(chip(page, /a creator/i)).toHaveAttribute("aria-pressed", "true");
    await expect(chip(page, /^tiktok$/i)).toHaveAttribute("aria-pressed", "false");
    await chip(page, /a creator/i).click();
    await expect(chips.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.locator('fieldset.source [aria-pressed="true"]')).toHaveCount(0);
    await chip(page, /a friend/i).click();
    await UI.remindersOn(page).click();
    await expect(UI.tabToday(page)).toBeVisible();
    await setVis(page, "hidden");
    await expect.poll(() => ev.find((e) => e.name === "setup_done")).toBeTruthy();
    expect(ev.find((e) => e.name === "setup_done").props).toEqual({ source: "friend" });
    const withSource = ev.filter((e) => JSON.stringify(e.props || {}).includes("friend"));
    expect(withSource.map((e) => e.name), "the source is sent only with setup_done").toEqual(["setup_done"]);
  });

  test("skipping it is fine: setup_done carries no source", async ({ app: page }) => {
    const ev = events(page);
    await toStep4(page);
    await UI.remindersNotNow(page).click();
    await expect(UI.tabToday(page)).toBeVisible();
    await setVis(page, "hidden");
    await expect.poll(() => ev.find((e) => e.name === "setup_done")).toBeTruthy();
    expect(ev.find((e) => e.name === "setup_done").props).toBeUndefined();
  });
});
