// The paywall and subscriptions, with a fake App Store (harness/cap-shim.js) and a fake RevenueCat.
import { test, expect, signUpAndSetup, dismissPaywall, openPro } from "./fixtures";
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

test("after the first meal: your week, then both plans with yearly picked first and an honest trial timeline", async ({ app: page }) => {
  await signUpAndSetup(page);
  await openPro(page); // next update item 7: Pro after the first meal, not after setup
  await expect(UI.planYearly(page)).toHaveAttribute("aria-checked", "true");
  await expect(UI.planMonthly(page)).toHaveAttribute("aria-checked", "false");
  await expect(UI.sheet(page)).toContainText("$79.99");
  await expect(UI.sheet(page)).toContainText(/save \d+%/i);
  await expect(UI.buy(page)).toHaveText(/^Start 7 days free$/); // spec 18: "7 days", never "1 week"
  await expect(UI.sheet(page)).toContainText(/terms of use/i);
  await expect(UI.sheet(page)).toContainText(/privacy policy/i);
  // Spec 18: honest timeline only for an eligible yearly plan; the real end date; free stays free.
  await expect(UI.sheet(page)).toContainText(/then \$79\.99 a year\. renews automatically/i);
  await expect(UI.sheet(page)).toContainText(/today/i);
  await expect(UI.sheet(page)).toContainText(/at least 24 hours before/i);
  const end = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  await expect(UI.sheet(page)).toContainText(end);
  await expect(UI.sheet(page)).not.toContainText(/nothing due today|1 week|one week/i);
  await expect(UI.sheet(page)).toContainText(/tracking, export and safety stay free/i);
  await expect(UI.sheet(page)).toContainText(/coach is AI, not a medical professional/i);
  await expect(UI.planYearly(page)).toHaveAccessibleName(/yearly.*\$79\.99/i);
  await expect(UI.sheet(page).getByRole("button", { name: /continue free/i })).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity)); // measure the settled sheet (the living scene loops forever)
  const x = (await UI.sheet(page).locator(".sheet-bar [data-close]").boundingBox())!;
  expect(Math.min(x.width, x.height)).toBeGreaterThanOrEqual(44);
  await UI.planMonthly(page).click();
  await expect(UI.planMonthly(page)).toHaveAttribute("aria-checked", "true");
  await expect(UI.sheet(page)).toContainText(/\$12\.99 (per|a) month/i);
  await expect(UI.buy(page)).toHaveText(/^Subscribe for \$12\.99 a month$/);
  await expect(UI.sheet(page)).toContainText(/billed today\. renews every month/i);
  await expect(UI.sheet(page)).not.toContainText(/7 days free|free trial|start your free trial/i);
  await UI.sheet(page).getByRole("button", { name: /continue free/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
});

test.describe(() => {
  test.use({ qa: { introEligible: false } });
  test("someone who already had a trial is never offered one: billed today, no timeline", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await expect(UI.planYearly(page)).toHaveAttribute("aria-checked", "true");
    await expect(UI.buy(page)).toHaveText(/^Subscribe for \$79\.99 a year$/);
    await expect(UI.sheet(page)).toContainText(/billed today\. renews every year/i);
    await expect(UI.sheet(page)).not.toContainText(/7 days free|free trial|start your free trial/i);
  });
});

test("free checks run out after 3, then the paywall opens instead of the AI", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await useAllFreeChecks(page);
  await expect(UI.freeChecksNote(page)).toHaveCount(0);
  await expect(page.locator("#screen .quota")).toContainText("AI is part of Pro");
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
    await openPro(page);
    await expect(UI.buy(page)).toHaveText(/subscribe for \$79\.99/i);
    await expect(UI.sheet(page)).not.toContainText(/free (week|trial)|no payment due|start my free/i);
  });
});

test.describe("purchase cancelled", () => {
  test.use({ qa: { purchase: "cancel" } });
  test("cancelling in the App Store sheet shows no error and unlocks nothing", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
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
    await openPro(page);
    await expect(UI.sheet(page)).toContainText(/no plan (is )?available/i);
  });
});

test("restore with nothing to restore says so", async ({ app: page }) => {
  await signUpAndSetup(page);
  await openPro(page);
  await UI.restore(page).click();
  await expect(UI.toast(page)).toContainText(/no subscription found/i);
});

test("smallest iPhone: the billed amount sits with the buy button and nothing covers the plan cards (3.1.2)", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page);
  await openPro(page);
  await expect(UI.buy(page)).toBeVisible();
  await page.waitForTimeout(600);
  const terms = UI.sheet(page).getByText(/then \$79\.99 a year\. renews automatically/i);
  await expect(terms).toBeInViewport({ ratio: 1 });
  // Both prices are really on screen, not under the sticky footer (the rest of the cards may scroll under it, Design 34d).
  for (const price of [/^\$79\.99/, /^\$12\.99/]) {
    const el = UI.sheet(page).locator(".plans [role=radio] span").filter({ hasText: price }).first();
    await expect(el).toBeInViewport({ ratio: 1 });
    const covered = await el.evaluate((e) => { const b = e.getBoundingClientRect(); const top = document.elementFromPoint(b.left + 4, b.top + b.height / 2); return !top || !(top === e || e.contains(top) || top.contains(e)); });
    expect(covered, `${price} is covered`).toBe(false);
  }
});

// Apple: the price that is charged is the most prominent one, also in the phone's largest text sizes.
for (const px of [28, 40, 53]) test(`text at ${px}px: the price that is charged is the biggest number on each plan, and fits`, async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.addStyleTag({ content: `html{font-size:${px}px !important}` }); await page.evaluate(() => dispatchEvent(new Event("resize")));
  await openPro(page);
  const plans = await page.locator("#sheet .plan-opt").evaluateAll((els) => els.map((e) => { const size = (q: string) => Math.max(0, ...[...e.querySelectorAll(q)].map((x) => parseFloat(getComputedStyle(x).fontSize))); const s = e.querySelector("span")!; return { price: size("span"), rest: size("b,small,em,span i"), fits: s.scrollWidth <= s.clientWidth + 1 && s.getBoundingClientRect().right <= e.getBoundingClientRect().right }; }));
  expect(plans).toHaveLength(2);
  for (const p of plans) { expect(p.price).toBeGreaterThan(p.rest); expect(p.fits).toBe(true); }
});
