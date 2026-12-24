// Row 38 (Design's and QA's look review, Dec 24): the small clear faults, each measured on the real screen.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sh = (p: Page) => p.locator("#sheet");
const box = async (p: Page, sel: string) => (await p.locator(sel).first().boundingBox())!;
async function start(page: Page) { await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); }

test("a wrong weight says so under its box, above the keyboard, and the boxes stay level", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await start(page);
  await page.locator("#screen #weigh").click();
  await sh(page).locator("#lb").fill("20");
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await sh(page).locator("#save").click();
  const err = sh(page).locator("#lb-err");
  await expect(err).toHaveText("Enter pounds between 70 and 700.");
  await page.waitForTimeout(500);
  const e = (await err.boundingBox())!;
  expect(e.y + e.height).toBeLessThanOrEqual(667 - 336);
  expect(Math.abs((await box(page, "#lb")).y - (await box(page, "#waist")).y)).toBeLessThan(2);
  await sh(page).locator("#lb").fill("200");
  await expect(err).toHaveCount(0);
});

test("a short message shown while typing sits above the keyboard", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await start(page);
  await page.locator("#screen #weigh").click();
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await page.evaluate(() => { const t = document.getElementById("toast")!; t.hidden = false; t.textContent = "Saved"; });
  const t = await box(page, "#toast");
  expect(t.y + t.height).toBeLessThanOrEqual(667 - 336);
});

test("search with the keyboard up: a cut row fades, and Cancel is clear at the end", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await start(page);
  await UI.addMeal(page).click(); await sh(page).locator("#find").click();
  await sh(page).locator("#fq").fill("yogurt"); await expect(sh(page).locator(".food-row").first()).toBeVisible();
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    const p = document.querySelector("#sheet .panel") as HTMLElement, a = getComputedStyle(p, "::after");
    p.scrollTop = p.scrollHeight;
    const c = p.querySelector("[data-close]")!.getBoundingClientRect(), b = p.getBoundingClientRect();
    return { pos: a.position, h: parseFloat(a.height), room: b.bottom - c.bottom };
  });
  expect(m.pos).toBe("sticky");
  expect(m.room, "the fade ends below Cancel").toBeGreaterThanOrEqual(m.h - 1);
});

test("Coach: Try again only on the newest unsent message", async ({ app: page }) => {
  await start(page);
  await page.locator('[data-tab="coach"]').first().click();
  await page.route("**/api/coach", (r) => r.abort("internetdisconnected"));
  for (const [i, t] of ["Is tuna ok?", "And eggs?"].entries()) {
    await page.locator("#cmsg").fill(t); await page.locator("#cmsg").press("Enter");
    if (!i) await UI.allowAi(page).click();
    await expect(page.locator(".bubble.note")).toHaveCount(i + 1);
  }
  await expect(page.locator("[data-retry]")).toHaveCount(1);
  await expect(page.locator(".bubble.note").last().locator("[data-retry]")).toBeVisible();
});

test.describe("Samsung size", () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 740 } } as any);
  test("Coach's fourth suggestion clears the text box", async ({ app: page }) => {
    await start(page);
    await page.locator('[data-tab="coach"]').first().click();
    const last = (await page.locator(".suggest button").last().boundingBox())!, c = await box(page, ".composer");
    expect(c.y - (last.y + last.height)).toBeGreaterThanOrEqual(8);
  });
});
