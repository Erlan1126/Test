// Alejandro's picks of Dec 24 on the real screens: glass menu and text boxes (rows 35, 36), sign up, Pro and Today's order
// (row 37), setup with a still sun (row 39). Android stays solid everywhere.
import { test, expect, openPro, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

/** How solid an element's fill is: 0 clear, 1 solid (its ::after when the glass is drawn there). */
const alpha = (page: Page, sel: string, pseudo?: string) => page.evaluate(([q, ps]) => {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const col = getComputedStyle(document.querySelector(q!)!, ps || undefined).backgroundColor;
  c.fillStyle = col; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[3] / 255;
}, [sel, pseudo] as const);
const sun = (page: Page) => page.evaluate(() => { const u = document.querySelector("#scene-band .bsun circle, #scene-band circle.mo"); return [document.querySelector("#scene-band .b-top")?.getAttribute("height"), u?.getAttribute("cx"), u?.getAttribute("cy"), u?.getAttribute("r")].map((x) => Math.round(Number(x))); });

test("the menu, the camera button and Coach's box are glass, and tapping a box changes its edge, not its fill", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  for (const q of ["nav#tabs", ".fab-log"]) { const a = await alpha(page, q, "::after"); expect(a, q).toBeGreaterThan(0.3); expect(a, q).toBeLessThan(0.7); }
  await page.locator('[data-tab="coach"]').first().click();
  await expect.poll(() => alpha(page, ".composer", "::after")).toBeGreaterThan(0.3);
  const rest = await alpha(page, ".composer", "::after");
  expect(rest).toBeLessThan(0.7);
  await page.locator("#cmsg").focus(); await page.waitForTimeout(300);
  expect(await alpha(page, ".composer", "::after")).toBeCloseTo(rest, 2);
  await page.locator("#cmsg").blur();
  await page.locator('[data-tab="today"]').first().click();
  await UI.addMeal(page).click(); await page.locator("#sheet #find").click();
  await page.locator("#fq").blur(); await page.waitForTimeout(300); const shell = await alpha(page, ".search-in");
  await page.locator("#fq").focus(); await page.waitForTimeout(300);
  expect(await alpha(page, ".search-in")).toBeCloseTo(shell, 2);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".search-in")!).boxShadow)).not.toBe("none");
});

// The clock is set: at night a moon stands there, so a test on the real clock looked for a sun that wasn't up (found by the gate, Dec 24, 7 PM).
for (const [hour, what] of [[12, "sun"], [22, "moon"]] as const) test(`setup: the horizon and the ${what} hold still on all four steps`, async ({ app: page }) => {
  const now = new Date(); now.setHours(hour, 0, 0, 0); await page.clock.setFixedTime(now);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/"); await UI.getStarted(page).click();
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(`still-${what}-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct horse 9"); await UI.createAccount(page).click();
  await expect(page.locator(".steps")).toBeVisible(); await page.waitForTimeout(700); const one = await sun(page); expect(one.every((n) => n > 0), `the ${what} is there: ${one}`).toBe(true);
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click(); await page.waitForTimeout(700); expect(await sun(page)).toEqual(one);
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click(); await page.waitForTimeout(700); expect(await sun(page)).toEqual(one);
  await UI.confirmProtein(page).click(); await page.waitForTimeout(700); expect(await sun(page)).toEqual(one);
  expect(one[2], `the whole ${what} is on the screen`).toBeGreaterThanOrEqual(one[3]);
});

test("a wrong email says so right under its box, and the message goes when they type", async ({ app: page }) => {
  await page.goto("/"); await UI.getStarted(page).click();
  await UI.emailField(page).fill("maria@"); await UI.passwordField(page).fill("short"); await UI.createAccount(page).click();
  const e = page.locator("#email-err"); await expect(e).toHaveText("Enter a valid email.");
  const b = (await UI.emailField(page).boundingBox())!, m = (await e.boundingBox())!;
  expect(m.y - (b.y + b.height)).toBeLessThan(12);
  await UI.emailField(page).fill(`ok-${Date.now()}@example.com`); await expect(e).toHaveCount(0);
  await UI.createAccount(page).click(); await expect(page.locator("#password-err")).toHaveText("Use at least 8 characters.");
  await UI.passwordField(page).fill("long enough 9"); await expect(page.locator("#password-err")).toHaveCount(0);
  await expect(UI.passwordField(page)).toHaveAttribute("aria-describedby", "pwhelp");
});

test("Today: Meals, then Quick add, then the coach card and the question", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const y = async (q: string) => (await page.locator(q).first().boundingBox())!.y;
  const meals = await y("#meals"), quick = await y("#screen .easy"), meet = await y("#screen .card.meet");
  expect(meals).toBeLessThan(quick); expect(quick).toBeLessThan(meet);
});

test("the Pro page keeps its words, with the renewal on its own line and the date in one piece", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await openPro(page);
  const t = (await page.locator(".pw-renew").innerText()).replace(/\u00a0/g, " ").split("\n").map((x) => x.trim()).filter(Boolean);
  expect(t[0]).toMatch(/^7 days free, then \$79\.99 a year from \w+ \d+\.$/);
  expect(t[1]).toBe("Renews automatically."); expect(t[2]).toMatch(/^Cancel by \w+ \d+ and you pay nothing\.$/);
});

for (const scheme of ["light", "dark"] as const) test.describe(`Android ${scheme}`, () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 780 }, colorScheme: scheme } as any);
  test("the Pro page, the menu and Coach's box are solid", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    expect(await alpha(page, "nav#tabs")).toBeGreaterThan(0.85);
    await openPro(page); expect(await alpha(page, "#sheet .panel")).toBe(1);
  });
});
