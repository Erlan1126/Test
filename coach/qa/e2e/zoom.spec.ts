// "The app zooms by itself and I can't get back" (Alejandro, Dec 12, on his iPhone). Two iOS causes:
// 1. Safari/WKWebView zooms in when a text field with text smaller than 16px gets focus. The app's base
//    size follows the iPhone's text-size setting (-apple-system-body), so a smaller setting makes 1rem
//    fields smaller than 16px. The app's web view doesn't allow pinch, so the zoom can't be undone.
// 2. Anything wider than the screen makes the web view shrink the whole page to fit.
// Chromium has no iOS text sizes, so this sets the base size directly: 14px (the smallest iPhone
// setting a person would plausibly use) and 17px (the default).
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const fieldsUnder16 = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll("input, select, textarea")]
    .filter((el) => {
      const e = el as HTMLInputElement;
      if (["checkbox", "radio", "hidden", "range", "file", "button", "submit"].includes(e.type)) return false;
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && parseFloat(s.fontSize) < 16;
    })
    .map((el) => `${(el as HTMLElement).id || (el as HTMLInputElement).name || el.getAttribute("aria-label") || el.tagName.toLowerCase()} ${getComputedStyle(el).fontSize}`));

const tooWide = (page: Page) => page.evaluate(() => {
  const w = window.innerWidth, out: string[] = [];
  if (document.documentElement.scrollWidth > w + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide on a ${w}px screen`);
  for (const el of document.querySelectorAll("body *")) {
    const r = (el as HTMLElement).getBoundingClientRect();
    // Carousels that scroll sideways inside a clipped box are fine; only content that escapes the page counts.
    let clipped = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if (ox !== "visible" && a.getBoundingClientRect().right <= w + 1) { clipped = true; break; }
    }
    if (!clipped && r.width && r.right > w + 1 && getComputedStyle(el).position !== "fixed") { out.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${(el as HTMLElement).className} ends at ${Math.round(r.right)}px`); if (out.length > 5) break; }
  }
  return out;
});

test("the viewport can't be zoomed by the system (no stuck zoom)", async ({ app: page }) => {
  await page.goto("/");
  const meta = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(meta, "viewport needs maximum-scale=1 so a focused field can't leave the app zoomed").toMatch(/maximum-scale\s*=\s*1(\.0)?\b/);
});

for (const base of [14, 17]) {
  test(`text fields are at least 16px and nothing is wider than the screen (iPhone text size ${base}px)`, async ({ app: page }) => {
    await page.addInitScript((px) => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style"); s.textContent = `html{font-size:${px}px !important}`; document.head.appendChild(s);
      });
    }, base);
    const found: Record<string, string[]> = {};
    const look = async (label: string) => {
      await page.waitForTimeout(300);
      const small = await fieldsUnder16(page), wide = await tooWide(page);
      if (small.length) found[`${label}: fields under 16px`] = small;
      if (wide.length) found[`${label}: wider than the screen`] = wide;
    };
    await page.goto("/");
    await expect(UI.getStarted(page)).toBeVisible();
    await look("welcome");
    await UI.getStarted(page).click(); await look("sign up");
    await signUpAndSetup(page); await dismissPaywall(page);
    await look("today");
    await UI.typeMeal(page).click(); await UI.allowAi(page).click(); await look("type a meal");
    await UI.closeSheet(page).click();
    await UI.addMeal(page).click(); await look("add a meal"); await UI.closeSheet(page).click();
    await UI.logShot(page).click(); await look("log shot"); await UI.closeSheet(page).click();
    await UI.tabProgress(page).click(); await look("progress");
    await UI.tabMe(page).click(); await look("you");
    await page.locator("#screen").getByRole("button", { name: /send feedback/i }).click(); await look("feedback");
    expect(found, "things that make iOS zoom the app").toEqual({});
  });
}
