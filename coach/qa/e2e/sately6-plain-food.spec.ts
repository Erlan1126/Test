// Dec 25: the server will soon list everyday foods too. Opening "Chicken breast, cooked" said "From the package label...
// Check the label", but there is no package. A real package keeps its words. The plain food is a copy of what the server
// sends, because the live server doesn't send any yet. The server gives them only to an app that asks (&plain=1).
import type { Page } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import { layoutIssues } from "./audit";

const CHICKEN = { code: "", product_name: "Chicken breast, cooked", brands: "", serving_size: "3 oz, 85 g", serving_quantity: 85, quantity: null, source: "USDA FoodData Central", fdc_id: 2705960,
  nutriments: { proteins_100g: 30, proteins_serving: 25.5, fiber_100g: 0, fiber_serving: 0, "energy-kcal_100g": 160, "energy-kcal_serving": 136 } };
const open = async (page: Page, words: string, row: RegExp) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await UI.sheet(page).locator("#find").click();
  await expect(UI.sheet(page)).toContainText("Foods from USDA FoodData Central. Not AI."); await expect(UI.sheet(page)).not.toContainText("Packaged foods from");
  await page.locator("#fq").fill(words);
  await UI.sheet(page).locator(".food-row", { hasText: row }).first().click();
};

test("the app asks for plain foods, says typical values, and never talks about a label or a package", async ({ app: page }) => {
  await page.route("**/api/food/search*", (r) => r.fulfill({ json: { products: new URL(r.request().url()).searchParams.get("plain") === "1" ? [CHICKEN] : [] }, headers: { "access-control-allow-origin": "*" } }));
  await open(page, "chicken breast", /Chicken breast/);
  const s = UI.sheet(page);
  await expect(s).toContainText("Typical values, not AI. Data via USDA FoodData Central.");
  await expect(s).not.toContainText(/label|package/i);
  expect(await layoutIssues(page)).toEqual([]);
  if (process.env.QA_EVIDENCE) for (const colorScheme of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme }); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.QA_EVIDENCE}/plain-food-${colorScheme}.png` }); }
});

test("a plain food with a number missing doesn't send you to a package", async ({ app: page }) => {
  const { fiber_100g, fiber_serving, ...nutriments } = CHICKEN.nutriments;
  await page.route("**/api/food/search*", (r) => r.fulfill({ json: { products: [{ ...CHICKEN, nutriments }] }, headers: { "access-control-allow-origin": "*" } }));
  await open(page, "chicken breast", /Chicken breast/);
  await expect(UI.sheet(page)).toContainText("This food's data is missing fiber. It logs as 0. You can describe the meal instead.");
  await expect(UI.sheet(page)).not.toContainText(/label|package/i);
});

test("a packaged food from the same search still names its label", async ({ app: page }) => {
  await open(page, "fairlife milk", /fairlife/i);
  await expect(UI.sheet(page)).toContainText("From the package label, not AI. Check the label if it looks off. Data via USDA FoodData Central.");
});
