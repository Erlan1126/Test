// The paywall and subscriptions, with a fake App Store (harness/cap-shim.js) and a fake RevenueCat.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

const calls = (page, method: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c) => c.method === m), method);

async function useAllFreeChecks(page) {
  await UI.whatToEat(page).click(); await UI.allowAi(page).click();
  await expect(UI.sheet(page)).toContainText(/cottage cheese/i); await UI.closeSheet(page).click();
  for (let i = 0; i < 2; i++) {
    await UI.typeMeal(page).click(); await UI.mealText(page).fill(`chicken bowl ${i}`); await UI.checkIt(page).click();
    await expect(UI.sheet(page)).toContainText(/protein/i); await UI.closeSheet(page).click();
  }
}

test("after setup: the plan, then both plans with yearly picked first and an honest trial timeline", async ({ app: page }) => {
  await signUpAndSetup(page);
  await expect(UI.continue(page)).toBeVisible();
  await UI.continue(page).click();
  await expect(UI.planYearly(page)).toHaveAttribute("aria-checked", "true");
  await expect(UI.planMonthly(page)).toHaveAttribute("aria-checked", "false");
  await expect(UI.sheet(page)).toContainText("$49.99");
  await expect(UI.sheet(page)).toContainText(/save \d+%/i);
  await expect(UI.buy(page)).toHaveText(/(1|one)[- ]week free|free (1|one)[- ]week/i);
  await expect(UI.sheet(page)).toContainText(/terms of use/i);
  await expect(UI.sheet(page)).toContainText(/privacy policy/i);
  await UI.planMonthly(page).click();
  await expect(UI.planMonthly(page)).toHaveAttribute("aria-checked", "true");
  await expect(UI.sheet(page)).toContainText(/\$9\.99 (per|a) month/i);
});

test("free checks run out after 3, then the paywall opens instead of the AI", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await useAllFreeChecks(page);
  await expect(UI.freeChecksNote(page)).toContainText("0");
  await UI.typeMeal(page).click();
  await expect(UI.buy(page)).toBeVisible();
});

for (const plan of ["yearly", "monthly"] as const) {
  test(`buying ${plan} unlocks unlimited checks right away`, async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await useAllFreeChecks(page);
    await UI.typeMeal(page).click();
    if (plan === "monthly") await UI.planMonthly(page).click();
    await UI.buy(page).click();
    await expect(UI.toast(page)).toContainText(/all set/i);
    const bought = await calls(page, "purchasePackage");
    expect(bought).toHaveLength(1);
    expect(bought[0].args.product).toBe(plan === "yearly" ? "sately_pro_yearly" : "sately_pro_monthly");
    await expect(UI.freeChecksNote(page)).toHaveCount(0);
    await UI.typeMeal(page).click(); await UI.mealText(page).fill("salmon and rice"); await UI.checkIt(page).click();
    await expect(UI.sheet(page)).toContainText(/protein/i);
  });
}

test.describe("not eligible for a trial", () => {
  test.use({ qa: { introEligible: false } });
  test("never promises a free week to someone who already used one", async ({ app: page }) => {
    await signUpAndSetup(page);
    await UI.continue(page).click();
    await expect(UI.buy(page)).toHaveText(/subscribe for \$49\.99/i);
    await expect(UI.sheet(page)).not.toContainText(/free (week|trial)|no payment due|start my free/i);
  });
});

test.describe("purchase cancelled", () => {
  test.use({ qa: { purchase: "cancel" } });
  test("cancelling in the App Store sheet shows no error and unlocks nothing", async ({ app: page }) => {
    await signUpAndSetup(page);
    await UI.continue(page).click();
    await UI.buy(page).click();
    await page.waitForTimeout(500);
    await expect(UI.toast(page)).toBeHidden();
    await expect(UI.buy(page)).toBeVisible();
  });
});

test.describe("no plans available", () => {
  test.use({ qa: { offerings: "none" } });
  test("a store outage gives a clear message, not a broken sheet", async ({ app: page }) => {
    await signUpAndSetup(page);
    await UI.continue(page).click();
    await expect(UI.sheet(page)).toContainText(/no plan (is )?available/i);
  });
});

test("restore with nothing to restore says so", async ({ app: page }) => {
  await signUpAndSetup(page);
  await UI.continue(page).click();
  await UI.restore(page).click();
  await expect(UI.toast(page)).toContainText(/no subscription found/i);
});
