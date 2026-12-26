// Next update (his Dec 16 phone note: the mood check took "like a minute"): quick controls answer on the tap,
// even when every save takes 5 s. The saves finish in the background and the choice stays.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";

test.describe("Quick controls on a slow network", () => {
  for (const [f, gentle] of [["nausea", true], ["rough", true], ["fine", false]] as const) {
    test(`mood check "${f}" shows at once while the save takes 5 s`, async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      if (f === "fine") { await page.locator('.seg button[data-f="nausea"]').first().click(); await expect(page.locator(".nu-check .what", { hasText: "Gentle day" })).toBeVisible(); }
      let writes = 0;
      await page.route("**/api/**", async (r) => { if (r.request().method() !== "GET") { writes++; await new Promise((s) => setTimeout(s, 5000)); } return r.continue(); });
      const btn = page.locator(`.seg button[data-f="${f}"]`).first();
      const t0 = Date.now();
      await btn.click({ noWaitAfter: true });
      await expect(page.locator(`.seg button[data-f="${f}"]`).first()).toHaveAttribute("aria-checked", "true", { timeout: 1000 });
      expect(Date.now() - t0, "the tap shows within a second").toBeLessThan(1000);
      if (gentle) await expect(page.locator(".nu-check .what", { hasText: "Gentle day" })).toBeVisible({ timeout: 1000 });
      else await expect(page.locator(".nu-check .what", { hasText: "Gentle day" })).toBeHidden({ timeout: 1000 });
      // The saves really happen, and the choice is still there after a fresh Today.
      await expect.poll(() => writes, { timeout: 15_000 }).toBeGreaterThan(0);
      await page.unroute("**/api/**");
      await page.waitForTimeout(6000);
      await page.reload();
      await dismissPaywall(page).catch(() => {});
      await expect(page.locator(`.seg button[data-f="${f}"]`).first()).toHaveAttribute("aria-checked", "true", { timeout: 10_000 });
    });
  }
});

test("water +8 oz and -8 oz show at once while the save takes 5 s, and the total survives a reload", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/**", async (r) => { if (r.request().method() !== "GET") await new Promise((s) => setTimeout(s, 5000)); return r.continue(); });
  const label = page.locator('.goal[data-k="water"] .lead').first();
  await page.locator("#water-more").scrollIntoViewIfNeeded();
  await page.locator("#water-more").click({ noWaitAfter: true });
  await expect(label).toContainText("8 /", { timeout: 1000 });
  await page.locator("#water-more").click({ noWaitAfter: true });
  await expect(label).toContainText("16 /", { timeout: 1000 });
  await page.locator("#water-less").click({ noWaitAfter: true });
  await expect(label).toContainText("8 /", { timeout: 1000 });
  await page.unroute("**/api/**");
  await page.waitForTimeout(12_000);
  await page.reload(); await dismissPaywall(page).catch(() => {});
  await expect(page.locator('.goal[data-k="water"] .lead').first()).toContainText("8 /", { timeout: 10_000 });
});
