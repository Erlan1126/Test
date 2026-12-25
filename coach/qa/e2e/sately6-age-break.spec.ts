import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const adults = (page: Page) => page.getByRole("dialog", { name: /is for adults/ });
const asked = (page: Page) => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "SatelyAge").length);
const next = (page: Page, age: string, wait = 0) => page.addInitScript(([a, w]) => { (window as any).__qa.age = a; (window as any).__qa.ageWait = w; }, [age, wait] as const);
const api = (page: Page) => { const s: string[] = []; page.on("request", (r) => { if (/\/api\//.test(r.url())) s.push(`${r.method()} ${new URL(r.url()).pathname}`); }); return s; };
for (const second of ["none", "error"]) test.describe(`under 18, then ${second} at the next open`, () => {
  test.use({ qa: { age: "minor" } as any });
  test("does not come in", async ({ app: page }) => {
    await page.goto("/"); await expect(adults(page)).toBeVisible();
    await next(page, second); await page.reload(); await page.waitForTimeout(2500);
    await expect(UI.getStarted(page)).toBeHidden();
  });
});
test("signed in, under 18: no request at open, none later or on coming back", async ({ app: page }) => {
  test.setTimeout(90_000);
  await signUpAndSetup(page); await dismissPaywall(page); const s = api(page);
  await page.evaluate(() => localStorage.removeItem("CapacitorStorage.ageAsked"));
  await next(page, "minor"); await page.reload(); await expect(adults(page)).toBeVisible();
  await page.waitForTimeout(10_000); await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(3000);
  expect(s).toEqual([]);
});
test("signed in, under 18 answer comes late: nothing more is sent after the screen shows", async ({ app: page }) => {
  test.setTimeout(90_000);
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => localStorage.removeItem("CapacitorStorage.ageAsked"));
  await next(page, "minor", 5000); await page.reload(); await expect(adults(page)).toBeVisible({ timeout: 9000 });
  await page.waitForTimeout(1500); const s = api(page);
  await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("online")); }); await page.waitForTimeout(6000);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  const f = await page.evaluate(() => !!document.activeElement?.closest("#adults") || document.activeElement === document.body);
  expect(f).toBe(true); expect(s).toEqual([]);
});
test.describe("a phone that never answers", () => {
  test.use({ qa: { age: "adult", ageWait: 600000 } as any });
  test("opens in under 3.5 s", async ({ app: page }) => { await page.goto("/"); await expect(UI.getStarted(page)).toBeVisible({ timeout: 3500 }); });
});
test.describe("a late 18 or older answer", () => {
  test.use({ qa: { age: "adult", ageWait: 4000 } as any });
  test("does not disturb someone who is typing", async ({ app: page }) => {
    await page.goto("/"); await UI.getStarted(page).click(); await page.waitForTimeout(600);
    const before = await page.locator("#screen").innerText(); await page.waitForTimeout(4500);
    expect(await page.locator("#screen").innerText()).toBe(before);
    expect(await page.evaluate(() => localStorage.getItem("CapacitorStorage.ageAsked"))).toBe("done"); expect(await asked(page)).toBe(1);
  });
});
test.describe("under 18, then the birthday while the app stays open", () => {
  test.use({ qa: { age: "minor" } as any });
  test("asked again after a minute, and opens", async ({ app: page }) => {
    await page.clock.install(); await page.goto("/"); await expect(adults(page)).toBeVisible();
    await next(page, "adult"); await page.evaluate(() => { (window as any).__qa.age = "adult"; });
    await page.clock.fastForward(61_000); await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(UI.getStarted(page)).toBeVisible();
  });
});
