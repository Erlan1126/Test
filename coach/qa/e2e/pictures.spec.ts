// Pictures for his OK before a build (L60). Run on a Mac only, with real WebKit and Apple fonts:
//   QA_PICTURES=1 npx playwright test pictures --project=pictures-light --project=pictures-dark
// Writes PNGs to $SHOTS (default ./pictures/<scheme>). Not part of the gate: it checks nothing but that the
// screens open. Linux Chromium draws the glass and type flatter than the iPhone, so never send pictures from it.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const OUT = process.env.SHOTS || "pictures";
let scheme = "light";
const snap = async (page: Page, name: string) => { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/${scheme}/${name}.png` }); };
const s = (page: Page) => UI.sheet(page);
const dayStr = (back = 0) => { const x = new Date(); x.setDate(x.getDate() - back); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const post = async (page: Page, path: string, body: unknown) => { const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token")); await fetch(`${SERVER}/api${path}`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify(body) }); };
const shut = async (page: Page) => { for (let i = 0; i < 3 && await page.locator("#sheet").isVisible(); i++) { await page.locator("#sheet [data-close]").last().click(); await page.waitForTimeout(500); } await expect(page.locator("#sheet")).toBeHidden(); };
const settle = async (page: Page) => { await page.waitForTimeout(1800); await shut(page); };

test("pictures", async ({ app: page }, info) => {
  test.setTimeout(300_000);
  scheme = info.project.name.replace("pictures-", "");
  await signUpAndSetup(page, { name: "Maria" }); await dismissPaywall(page);
  for (const [d, lb, w] of [[21, 214, 40], [14, 211.4, 39.5], [7, 209, null], [1, 207.2, 38.5]] as const) {
    await post(page, "/logs", { day: dayStr(d), kind: "weight", amount: lb });
    if (w) await post(page, "/logs", { day: dayStr(d), kind: "waist", amount: w });
  }
  await page.reload();
  await snap(page, "01-today");
  await page.locator("#tabs [data-tab=coach]").click(); await snap(page, "01b-coach");
  await UI.tabProgress(page).click(); await snap(page, "01c-progress");
  await UI.tabMe(page).click(); await snap(page, "01d-you");
  await UI.tabToday(page).click(); await page.waitForTimeout(600);
  await UI.addMeal(page).click();
  await snap(page, "02-log-menu-no-typed-numbers");
  await s(page).getByRole("button", { name: /^scan a label/i }).click();
  await UI.allowAi(page).click();
  await expect(s(page).getByRole("heading", { name: /from your label/i })).toBeVisible({ timeout: 10000 });
  await s(page).locator("#pname").fill("Hot cocoa mix");
  await s(page).locator('.units [data-u="g"]').click();
  await s(page).locator("#amt").fill("40"); await s(page).locator("#amt").blur();
  await snap(page, "03-label-photo-read-grams");
  await s(page).locator("#log").click();
  await settle(page);
  await page.getByRole("button", { name: "Edit Hot cocoa mix" }).click();
  await s(page).locator("#ma").fill("30"); await s(page).locator("#ma").blur();
  await snap(page, "04-edit-meal-amount-grams");
  await shut(page);
  await UI.addMeal(page).click(); await UI.takePhoto(page).click();
  await expect(s(page)).toContainText(/salmon/i, { timeout: 15000 });
  await s(page).getByRole("button", { name: /change the amount/i }).click();
  await s(page).locator('.portion [data-k="1.5"]').click();
  await snap(page, "05-edit-photo-meal-portion");
  await shut(page);
  await page.evaluate(() => { (window as any).__qa.barcode = "123456789012"; });
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  await expect(s(page).getByRole("heading", { name: /not in the food database/i })).toBeVisible({ timeout: 10000 });
  await snap(page, "06-barcode-miss-scan-label");
  await shut(page);
  await page.evaluate(() => { (window as any).__qa.barcode = "050000123456"; });
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  await expect(s(page).getByRole("heading")).toContainText(/hot cocoa mix/i, { timeout: 8000 });
  await snap(page, "07-barcode-usda-found");
  await shut(page);
  await UI.addMeal(page).click(); await s(page).getByRole("button", { name: /search foods/i }).click();
  await s(page).locator("#fq").fill("fairlife core");
  await expect(s(page).locator(".food-row")).toHaveCount(1);
  await s(page).locator("#fq").blur();
  await snap(page, "08-food-search");
  await shut(page);
  await UI.tabMe(page).click();
  await page.locator("#units").click();
  await s(page).locator('[data-key="w"] [data-v="kg"]').click();
  await s(page).locator('[data-key="v"] [data-v="ml"]').click();
  await s(page).locator('[data-key="glass"] [data-v="12"]').click();
  await snap(page, "09-units-kg-ml-glass");
  await shut(page);
  await UI.tabProgress(page).click();
  await page.locator("#weigh-ins").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await snap(page, "10-progress-weigh-ins-kg");
  await page.locator(`#weigh-ins [data-wday="${dayStr(1)}"]`).click();
  await snap(page, "11-weigh-in-edit");
  await shut(page);
  await UI.tabToday(page).click();
  await UI.feeling(page, /queasy/i).click();
  await page.locator("#screen .card.focus").evaluate((e) => e.scrollIntoView({ block: "start" }));
  await snap(page, "12-today-gentle-focus");
});
