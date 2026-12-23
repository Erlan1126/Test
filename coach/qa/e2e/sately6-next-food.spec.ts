// Next update items 28 and 29 (his notes Dec 16): a barcode Open Food Facts doesn't know is looked up in USDA
// FoodData Central through the server, and foods can be found by typing. The server answers 503 until it has its
// key; in the gate the server talks to the USDA stand-in in harness/stubs.mjs (a cocoa mix and a Fairlife shake).
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const meals = async (page: Page) => {
  const d = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  return (await (await fetch(`${SERVER}/api/day?day=${d}`, { headers: { authorization: `Bearer ${await token(page)}` } })).json()).meals;
};
const openSearch = async (page: Page) => { await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /search foods/i }).click(); };

test("a barcode Open Food Facts doesn't know comes from USDA FoodData Central, with that credit, and logs", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/food/barcode")) asked.push(new URL(r.url()).searchParams.get("code") || ""); });
  await page.evaluate(() => { (window as any).__qa.barcode = "050000123456"; });
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  const s = sheet(page);
  await expect(s.getByRole("heading")).toContainText(/hot cocoa mix/i, { timeout: 8000 });
  await expect(s).toContainText(/via USDA FoodData Central/i);
  expect(asked).toEqual(["050000123456"]);
  await s.locator('.units [data-u="g"]').click();
  await s.locator("#amt").fill("40");
  await s.locator("#log").click();
  await expect.poll(async () => (await meals(page)).map((m: { source: string; protein_g: number }) => [m.source, Math.round(m.protein_g)])).toEqual([["barcode", 2]]);
});

test("typed food search: results show, one opens the amount sheet, and it logs as Food search", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openSearch(page);
  const s = sheet(page);
  await s.locator("#fq").fill("fairlife core");
  const rows = s.locator(".food-row");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(/core power elite/i);
  await expect(rows.first()).toContainText(/42 g protein/i);
  await rows.first().click();
  await expect(s.getByRole("heading")).toContainText(/core power elite/i);
  await expect(s.locator(".units [data-u]")).toHaveText(["Servings", "ml", "fl oz", "cup"]);
  await s.locator("#log").click();
  await expect.poll(async () => (await meals(page)).map((m: { source: string; protein_g: number }) => [m.source, Math.round(m.protein_g)])).toEqual([["search", 42]]);
  await expect(page.locator("#screen .meal").first()).toContainText(/food search/i);
});

test("food search without the server's key: says so and offers the barcode and a label photo, never a dead end", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/food/search?**", (r) => r.fulfill({ status: 503, json: { error: "Food search isn't available right now.", code: "food_lookup_off" } }));
  await openSearch(page);
  const s = sheet(page);
  await s.locator("#fq").fill("hot cocoa");
  await expect(s).toContainText(/isn't available right now/i);
  await expect(s.locator("#f-bar")).toBeVisible();
  await s.locator("#f-lab").click();
  await expect(sheet(page).getByRole("heading", { name: /before Sately reads your food/i })).toBeVisible();
  problems.serverErrors.length = 0; problems.errors.splice(0); // the 503 was ours
});

test("words that match nothing say so, with the label as the way on", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openSearch(page);
  await sheet(page).locator("#fq").fill("qa nothing matches this");
  await expect(sheet(page)).toContainText(/nothing found/i);
  await expect(sheet(page).locator("#f-lab")).toBeVisible();
});
