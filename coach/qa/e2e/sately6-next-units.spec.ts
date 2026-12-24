// Next update items 27 and 28 (his notes Dec 16: "it just lets me put servings", like MyFitnessPal, and his Nestlé
// hot chocolate wasn't found). The barcode sheet takes servings or a weighed or measured amount, remembered per
// barcode; a miss tries the other UPC/EAN form and offers a nutrition label photo (read as printed, never typed:
// his Dec 17 rule), saved under that barcode.
import { test, expect, signUpAndSetup } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const scan = async (page: Page, code: string) => {
  await page.evaluate((c) => { (window as any).__qa.barcode = c; }, code);
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
};
const protein = (page: Page) => sheet(page).locator(".stats b").first();

test("peanut butter in grams: 16 g is half the 32 g serving, it logs that, and grams come back next scan", async ({ app: page }) => {
  await signUpAndSetup(page);
  await scan(page, "0000000000024");
  const s = sheet(page);
  await expect(s).toContainText(/peanut butter/i);
  const units = s.locator(".units [data-u]");
  await expect(units).toHaveText(["Servings", "g", "oz"]);
  const perServing = parseFloat((await protein(page).textContent()) || "0");
  expect(perServing).toBeGreaterThan(0);
  await s.locator('.units [data-u="g"]').click();
  const amt = s.locator("#amt");
  await expect(amt, "starts at one serving's weight").toHaveValue("32");
  await amt.fill("16");
  await expect.poll(async () => parseFloat((await protein(page).textContent()) || "0")).toBeCloseTo(perServing / 2, 0);
  await amt.fill("0");
  await expect(s.locator("#log"), "nothing to log at 0 g").toBeDisabled();
  await amt.fill("16");
  const posted: any[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/meals") && r.method() === "POST") posted.push(r.postDataJSON()); });
  await s.locator("#log").click();
  await expect(s.locator("#amt"), "the sheet closes on the tap").toHaveCount(0);
  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0].quick.protein_g).toBeCloseTo(perServing / 2, 0);
  await scan(page, "0000000000024");
  await expect(sheet(page).locator('.units [data-u="g"]')).toHaveAttribute("aria-checked", "true");
  await expect(sheet(page).locator("#amt")).toHaveValue("16");
});

test("a drink can be measured in ml, fl oz or cups, and 1 cup of a 325 ml shake is about 74% of a serving", async ({ app: page }) => {
  await signUpAndSetup(page);
  await scan(page, "0041196910759");
  const s = sheet(page);
  await expect(s).toContainText(/protein shake/i);
  await expect(s.locator(".units [data-u]")).toHaveText(["Servings", "ml", "fl oz", "cup"]);
  const perServing = parseFloat((await protein(page).textContent()) || "0");
  await s.locator('.units [data-u="cup"]').click();
  await s.locator("#amt").fill("1");
  await expect.poll(async () => parseFloat((await protein(page).textContent()) || "0")).toBeCloseTo((perServing * 240) / 325, 0);
});

test("a barcode the database doesn't know: the other code form is tried, then a label photo saves it for next time", async ({ app: page }) => {
  await signUpAndSetup(page);
  const asked: string[] = [];
  page.on("request", (r) => { const m = /openfoodfacts\.org\/api\/v2\/product\/(\d+)/.exec(r.url()); if (m) asked.push(m[1]); });
  await scan(page, "123456789012");
  const s = sheet(page);
  await expect(s.getByRole("heading", { name: /not in the food database/i })).toBeVisible({ timeout: 8000 });
  expect(asked, "the 12-digit UPC and its 13-digit EAN form").toEqual(["123456789012", "0123456789012"]);
  await expect(s.locator("#typeit"), "describing it is still offered").toBeVisible();
  await s.locator("#labelit").click();
  await UI.allowAi(page).click();
  const f = sheet(page);
  await expect(f.getByRole("heading", { name: /from your label/i })).toBeVisible({ timeout: 10000 });
  await f.locator("#pname").fill("Hot cocoa mix");
  await f.locator("#log").click();
  await expect(page.locator("#sheet")).toBeHidden();
  await scan(page, "123456789012");
  await expect(sheet(page)).toContainText(/hot cocoa mix/i, { timeout: 8000 });
  await expect(sheet(page).locator("#log")).toBeVisible();
});

test("a barcode result credits Open Food Facts with a link and its license, and the license texts ship with the app", async ({ app: page }) => {
  await signUpAndSetup(page);
  await scan(page, "0000000000024");
  const s = sheet(page);
  await expect(s.locator("#log")).toBeVisible({ timeout: 8000 });
  await expect(s.getByRole("link", { name: "Open Food Facts" })).toHaveAttribute("href", "https://world.openfoodfacts.org");
  await expect(s.getByRole("link", { name: "Open Database License" })).toHaveAttribute("href", /opendatacommons\.org\/licenses\/odbl/);
  const text = await page.evaluate(() => fetch("LICENSES.txt").then((r) => r.text()));
  for (const part of ["SIL OPEN FONT LICENSE Version 1.1", "Lucide Icons and Contributors", "Cole Bemis", "Functional Software, Inc.", "The Google Sans Project Authors"]) expect(text).toContain(part);
});
