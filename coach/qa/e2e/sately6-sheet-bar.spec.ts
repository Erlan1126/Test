// Found in the simulator pictures of the Pro page (Dec 22): once a sheet was scrolled, its text ran under the see-through
// X button and showed as a cut half-line above it. The bar must hide what scrolls under it, up to the sheet's top edge.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const strip = async (p: Page, top: number) => {
  await p.evaluate(() => Promise.all(document.querySelector("#sheet .panel")!.getAnimations().map((a) => a.finished))); // the sheet has finished sliding in
  const clip = await p.evaluate((y) => {
    const panel = document.querySelector("#sheet .panel") as HTMLElement; panel.scrollTop = y;
    const a = panel.getBoundingClientRect(), x = panel.querySelector(".sheet-bar .round")!.getBoundingClientRect();
    return { x: Math.round(a.left + 30), y: Math.round(a.top + 2), width: Math.round(a.width - 60), height: Math.round(x.bottom - a.top - 2), at: panel.scrollTop };
  }, top);
  expect(clip.at, "the sheet really scrolled").toBe(top);
  await p.waitForTimeout(350);
  return (await p.screenshot({ clip, animations: "disabled" })).toString("base64");
};

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme, qa: { newAccount: true } });
    test("Pro page: nothing shows through or above the X when scrolled", async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await UI.seePro(page).click();
      await expect(UI.buy(page)).toBeVisible();
      const seen = [await strip(page, 60), await strip(page, 95), await strip(page, 130)];
      expect(new Set(seen).size, "the bar looks the same wherever the page is scrolled").toBe(1);
      // Back at the top the bar is clear again and the grab handle shows.
      await page.evaluate(() => { document.querySelector("#sheet .panel")!.scrollTop = 0; });
      await expect(page.locator("#sheet .panel")).not.toHaveClass(/scrolled/);
      await expect(page.locator("#sheet .sheet-bar .round")).toBeVisible();
    });
    test("Pro page: Restore purchase and Redeem a code look like a pair", async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await UI.seePro(page).click();
      const look = (id: string) => page.locator(id).evaluate((e) => { const c = getComputedStyle(e); return [c.fontSize, c.fontWeight, c.color].join("|"); });
      await expect(page.locator("#pw-redeem")).toBeVisible();
      expect(await look("#pw-redeem")).toBe(await look("#pw-restore"));
    });
  });
}

test("Coach: the message box text lines up with the microphone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('[data-tab="coach"]').first().click();
  const m = await page.evaluate(() => {
    const t = document.querySelector("#cmsg")!, c = getComputedStyle(t), r = t.getBoundingClientRect(), k = document.querySelector("#mic")!.getBoundingClientRect(), b = document.querySelector(".composer")!.getBoundingClientRect();
    return { text: r.top + parseFloat(c.paddingTop) + 11, mic: k.top + k.height / 2, box: b.top + b.height / 2 };
  });
  expect(Math.abs(m.text - m.mic)).toBeLessThanOrEqual(1);
  expect(Math.abs(m.box - m.mic)).toBeLessThanOrEqual(1);
});

test("Your plan: the X and the Save tick are both circles, and the bar hides what scrolls under it on a small phone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.locator("nav#tabs button").last().click();
  await page.locator("#screen .you-hero button").first().click();
  await expect(page.locator("#sheet .sheet-bar .round")).toHaveCount(2);
  for (const b of await page.locator("#sheet .sheet-bar .round").all()) { const r = (await b.boundingBox())!; expect([Math.round(r.width), Math.round(r.height)]).toEqual([44, 44]); }
  await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelector("#sheet .panel")!.scrollTop = 120; });
  await expect(page.locator("#sheet .panel")).toHaveClass(/scrolled/);
  await expect.poll(() => page.locator("#sheet .sheet-bar").evaluate((e) => getComputedStyle(e, "::before").opacity)).toBe("1");
  // Row 42 (his Dec 24 pick): the sheet stays glass when scrolled, and the strip behind the buttons is solid, so no words show through it.
  const alpha = (c: string) => { const m = /\/\s*([\d.]+)\)|rgba\([^)]*,\s*([\d.]+)\)/.exec(c); return m ? Number(m[1] ?? m[2]) : 1; };
  await expect.poll(async () => alpha(await page.locator("#sheet .panel").evaluate((e) => getComputedStyle(e).backgroundColor))).toBeCloseTo(0.85, 1);
  const strip = await page.locator("#sheet .sheet-bar").evaluate((e) => { const i = document.createElement("i"); i.style.color = "var(--strip)"; e.append(i); const c = getComputedStyle(i).color; i.remove(); return c; });
  expect(alpha(strip)).toBe(1);
});
