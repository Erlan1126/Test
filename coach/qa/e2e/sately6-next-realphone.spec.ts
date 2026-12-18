// Bugs from the real-iPhone pass of 1.1.0 build 2612170332 (Dec 17, FINDINGS-20261218T005811-ebdb.md):
// 1. the appetite answer could not be taken back; 3. USDA names read "Ultra- Filtered";
// 4. a drink USDA lists in grams (Fairlife milk, "240 g") offered g and oz only.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const tokenOf = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const dayOf = (page: Page) => page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
const day = async (page: Page) => (await fetch(`${SERVER}/api/day?day=${await dayOf(page)}`, { headers: { authorization: `Bearer ${await tokenOf(page)}` } })).json();
const symptoms = async (page: Page) => (await day(page)).logs.filter((l: { kind: string }) => l.kind === "symptom").map((l: { label: string }) => l.label).sort();
const picked = (page: Page) => page.locator('.checkin .seg [aria-checked="true"]');

test("appetite: tapping the picked answer again takes it back, on the screen and on the server", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.feeling(page, /queasy/i).click();
  await expect.poll(() => symptoms(page)).toEqual(["nausea"]);
  await expect(UI.feeling(page, /queasy/i)).toHaveAttribute("aria-checked", "true");
  await UI.feeling(page, /queasy/i).click();
  await expect(picked(page), "none selected right away").toHaveCount(0);
  await expect.poll(() => symptoms(page), "the nausea entry it made is removed").toEqual([]);
  await page.reload();
  await expect(UI.feeling(page, /queasy/i)).toBeVisible();
  await expect(picked(page), "still none after a relaunch").toHaveCount(0);
  await expect(page.locator("#screen")).not.toContainText(/gentle day/i);
  // Rough makes two entries; taking it back removes both. Fine has none and can be taken back too.
  await UI.feeling(page, /rough/i).click();
  await expect.poll(() => symptoms(page)).toEqual(["fatigue", "no appetite"]);
  await UI.feeling(page, /rough/i).click();
  await expect.poll(() => symptoms(page)).toEqual([]);
  await expect(picked(page)).toHaveCount(0);
  await UI.feeling(page, /fine/i).click();
  await expect(UI.feeling(page, /fine/i)).toHaveAttribute("aria-checked", "true");
  await UI.feeling(page, /fine/i).click();
  await expect(picked(page)).toHaveCount(0);
});

test("appetite: pick then take back with no wait ends with nothing picked and nothing left on the server", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.feeling(page, /queasy/i).click();
  await UI.feeling(page, /queasy/i).click();
  await expect(picked(page)).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(() => symptoms(page), { timeout: 10_000 }).toEqual([]);
  await page.reload();
  await expect(UI.feeling(page, /queasy/i)).toBeVisible();
  await expect(picked(page)).toHaveCount(0);
});

test("food search: USDA's \"Ultra- Filtered\" reads \"Ultra-Filtered\", and milk listed in grams is measured in ml, fl oz or cups", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /search foods/i }).click();
  const s = sheet(page);
  await s.locator("#fq").fill("fairlife milk");
  const row = s.locator(".food-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Fairlife Milk, Ultra-Filtered");
  await expect(row).not.toContainText("- Filtered");
  // QA Dec 18: the package's own "1 serving, 240 g" made the row say the serving twice.
  await expect(row.locator("small")).toHaveText("Fairlife · 13 g protein · 1 serving · 240 g");
  await row.click();
  await expect(s.getByRole("heading")).toHaveText("Fairlife Milk, Ultra-Filtered");
  await expect(s.locator(".units [data-u]")).toHaveText(["Servings", "ml", "fl oz", "cup"]);
  await expect(s.locator("#vol-note")).toHaveCount(0);
  await s.locator('.units [data-u="ml"]').click();
  await expect(s.locator("#vol-note")).toContainText(/1 ml counts as 1 g/i);
  await s.locator("#amt").fill("480");
  await expect(s.locator("#nums")).toContainText("26 g");
  await s.locator("#log").click();
  await expect.poll(async () => (await day(page)).meals.map((m: { source: string; protein_g: number }) => [m.source, Math.round(m.protein_g)])).toEqual([["search", 26]]);
});

// 2. At night Today and Coach both showed a moon (r03). Coach keeps a round orb (Design 60, #i-moonorb).
test("night: the Today and Coach tab icons are different, and each tab shows exactly one icon", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const shown = (tab: string) => page.evaluate((t) => [...document.querySelectorAll(`nav [data-tab="${t}"] svg`)]
    .filter((s) => getComputedStyle(s).display !== "none").map((s) => s.querySelector("use")!.getAttribute("href")), tab);
  for (const night of [true, false]) {
    await page.evaluate((n) => document.documentElement.toggleAttribute("data-night", n), night);
    const today = await shown("today"), coach = await shown("coach");
    expect(today.length, "one Today icon").toBe(1); expect(coach.length, "one Coach icon").toBe(1);
    expect(today[0]).not.toBe(coach[0]);
    if (night) { expect(today[0]).toBe("#i-moon"); expect(coach[0]).toBe("#i-moonorb"); }
    expect(await page.evaluate((h) => !!document.querySelector(h!), coach[0]), "the symbol exists").toBe(true);
  }
});
