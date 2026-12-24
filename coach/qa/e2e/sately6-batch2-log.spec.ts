// Next big build (his pick, Dec 18), items 6 and 7.
// 6: a barcode can be typed by hand (the numbers under the bars) when the camera can't read it.
// 7: Describe a meal opens its own box with a hint about amounts, and shows the estimate before anything is
//    logged (real-iPhone pass Dec 17, finding 8: it opened plain Coach chat and logged with no preview).
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const meals = async (page: Page) => {
  const d = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  return (await (await fetch(`${SERVER}/api/day?day=${d}`, { headers: { authorization: `Bearer ${await token(page)}` } })).json()).meals;
};
const me = async (page: Page) => (await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } })).json());

test("6: the scanner can't read it (Cancel): the barcode can be typed, and it logs like a scan", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { (window as any).__qa.barcode = null; }); // the person gives up on the camera
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  const s = sheet(page);
  await expect(s.getByRole("heading")).toHaveText(/type the barcode/i);
  const go = s.getByRole("button", { name: /look it up/i });
  await expect(go).toBeDisabled();
  await s.getByLabel(/numbers under the bars/i).fill("0500 0012");
  await expect(go, "8 digits is the shortest real barcode; 9 to 11 are not one").toBeEnabled();
  await s.getByLabel(/numbers under the bars/i).fill("05000012345");
  await expect(go).toBeDisabled();
  await s.getByLabel(/numbers under the bars/i).fill("050000 123456");
  await go.click();
  await expect(s.getByRole("heading")).toContainText(/hot cocoa mix/i, { timeout: 8000 });
  await s.locator("#log").click();
  await expect.poll(async () => (await meals(page)).map((m: { source: string }) => m.source)).toEqual(["barcode"]);
  expect((await me(page)).access.freeChecksLeft, "typing a barcode is free, like a scan").toBe(3);
});

test("6: Scan again goes back to the camera, and a barcode number typed in Search foods is looked up too", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { (window as any).__qa.barcode = null; });
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  await expect(sheet(page).getByRole("heading")).toHaveText(/type the barcode/i);
  await page.evaluate(() => { (window as any).__qa.barcode = "050000123456"; });
  await sheet(page).getByRole("button", { name: /scan again/i }).click();
  await expect(sheet(page).getByRole("heading")).toContainText(/hot cocoa mix/i, { timeout: 8000 });
  await UI.closeSheet(page).click();
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /search foods/i }).click();
  await sheet(page).locator("#fq").fill("050000123456");
  await sheet(page).getByRole("button", { name: /look up barcode 050000123456/i }).click();
  await expect(sheet(page).getByRole("heading")).toContainText(/hot cocoa mix/i, { timeout: 8000 });
});

test("7: Describe a meal opens its own box with the amounts hint, not Coach", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /describe a meal/i }).click();
  await UI.allowAi(page).click();
  const s = sheet(page);
  await expect(s.getByRole("heading", { name: /describe your meal/i })).toBeVisible(); // the AI question stays up until its yes is saved
  await expect(s.getByLabel(/what did you eat, and how much/i)).toBeVisible();
  await expect(s).toContainText(/you see it before it's logged/i);
  await expect(page.locator("#cmsg"), "not the Coach chat box").toHaveCount(0);
});

test("7: the estimate is a preview: Don't log saves nothing, Change my words keeps the words, Log it saves once with Undo", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /describe a meal/i }).click();
  await UI.allowAi(page).click();
  const s = sheet(page);
  await UI.mealText(page).fill("two eggs and toast"); await UI.checkIt(page).click();
  await expect(s).toContainText(/not logged yet/i);
  await expect(s).toContainText("31");
  expect((await meals(page)).length).toBe(0);
  // Change my words: back to the box with the words kept.
  await s.getByRole("button", { name: /change my words/i }).click();
  await expect(UI.mealText(page)).toHaveValue("two eggs and toast");
  await UI.checkIt(page).click();
  await expect(s).toContainText(/not logged yet/i);
  // Don't log: nothing on Today, nothing on the server.
  await s.getByRole("button", { name: /^don't log$/i }).click();
  await expect(s).toBeHidden();
  expect((await meals(page)).length).toBe(0);
  await expect(UI.mealsList(page)).not.toContainText(/two eggs/i);
  // Log it: one meal, marked as an AI estimate, and Undo takes it away again.
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /describe a meal/i }).click();
  await UI.mealText(page).fill("two eggs and toast"); await UI.checkIt(page).click();
  await UI.logIt(page).click();
  await expect(UI.mealsList(page)).toContainText(/two eggs and toast/i);
  await expect.poll(async () => (await meals(page)).map((m: { source: string; protein_g: number }) => [m.source, Math.round(m.protein_g)])).toEqual([["text", 31]]);
  await UI.toast(page).getByRole("button", { name: /undo/i }).click();
  await expect.poll(async () => (await meals(page)).length).toBe(0);
});

// Codex C7, kept for photos (a photo meal is still saved at once): closing the sheet while it is checked says
// it was saved and offers Undo.
test("a photo meal closed while it is checked is still saved, says so, and Undo removes it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let release!: () => void; const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/meals", async (r) => { if (r.request().method() === "POST") { const res = await r.fetch(); await held; return r.fulfill({ response: res }); } return r.continue(); });
  await UI.addMeal(page).click(); await UI.takePhoto(page).click(); await UI.allowAi(page).click();
  const close = sheet(page).getByRole("button", { name: /^close$/i }).first();
  await expect(close).toBeVisible(); await close.click();
  release();
  await expect(UI.toast(page).getByRole("button", { name: /undo/i })).toBeVisible();
  await expect.poll(async () => (await meals(page)).length).toBe(1);
  await UI.toast(page).getByRole("button", { name: /undo/i }).click();
  await expect.poll(async () => (await meals(page)).length).toBe(0);
});
