// Dec 22 (Codex report): food search, barcode, quick foods and usuals never counted as a logged meal in our numbers.
// Every meal the server saved counts exactly once, with only the way it was logged: no food, grams or health values.
import { test, expect, signUpAndSetup, dismissPaywall, statsOn } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

type Ev = { name: string; props?: Record<string, unknown> };
async function watch(page: Page) {
  const seen: Ev[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") seen.push(...JSON.parse(r.postData() || "{}").events); });
  const flush = () => page.evaluate(() => { const set = (v: string) => Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); set("hidden"); document.dispatchEvent(new Event("visibilitychange")); set("visible"); });
  return { meals: async () => { await flush(); await page.waitForTimeout(300); return seen.filter((e) => e.name === "meal_logged"); } };
}

test("a quick food counts once, with only how it was logged", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  const ev = await watch(page);
  await UI.easyLog(page).click();
  await expect.poll(ev.meals, { timeout: 10_000 }).toEqual([{ name: "meal_logged", props: { source: "quick" } }]);
});

test("a described meal counts once, when it is logged and not when it is only estimated", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  const ev = await watch(page);
  await UI.typeMeal(page).click(); await UI.allowAi(page).click();
  await UI.mealText(page).fill("chicken bowl"); await UI.checkIt(page).click();
  await expect(page.locator("#sheet #pv-log")).toBeVisible({ timeout: 15_000 });
  expect(await ev.meals()).toEqual([]);
  await page.locator("#sheet #pv-log").click();
  await expect.poll(ev.meals, { timeout: 10_000 }).toEqual([{ name: "meal_logged", props: { source: "text" } }]);
});

test("logged with no signal: not counted while it waits on the phone, counted once when it is saved", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  const ev = await watch(page);
  await page.route("**/api/meals", (r) => r.abort("internetdisconnected"));
  await UI.easyLog(page).click();
  await expect(page.locator(".sync-note")).toBeVisible();
  expect(await ev.meals()).toEqual([]);
  await page.unroute("**/api/meals");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".sync-note")).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(ev.meals, { timeout: 10_000 }).toEqual([{ name: "meal_logged", props: { source: "quick" } }]);
});
