// Dec 25: every food search counts toward a limit all users share, and one slowly typed food took 11 of them.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const open = async (page: Page) => {
  const asked: string[] = []; page.on("request", (r) => { const u = new URL(r.url()); if (/\/food\/search$/.test(u.pathname) && r.method() === "GET") asked.push(u.searchParams.get("q")!); });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await UI.sheet(page).locator("#find").click();
  return asked;
};

test("a slowly typed food is one search, not one per letter", async ({ app: page }) => {
  const asked = await open(page);
  await page.locator("#fq").pressSequentially("fairlife milk", { delay: 420 });
  await expect(UI.sheet(page).locator(".food-row").first()).toBeVisible();
  expect(asked).toEqual(["fairlife milk"]);
});

test("two letters wait for more while typing, and Enter searches them at once", async ({ app: page }) => {
  const asked = await open(page), box = page.locator("#fq");
  await box.fill("mi"); await page.waitForTimeout(1100);
  expect(asked).toEqual([]);
  await box.press("Enter");
  await expect.poll(() => asked, { timeout: 500 }).toEqual(["mi"]);
});

test("a typed barcode is still offered as a barcode, without a search", async ({ app: page }) => {
  const asked = await open(page);
  await page.locator("#fq").fill("0000000000024");
  await expect(UI.sheet(page).locator("#f-code")).toContainText("Look up barcode 0000000000024");
  expect(asked).toEqual([]);
});
