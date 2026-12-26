// Next update items 30 + 34 (his tap "Must-haves + should-haves"): kg and ml, from the phone's region or from
// You > Units, and the size of the glass the water + button adds. The server keeps pounds and ounces.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const me = async (page: Page) => (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } })).json();
const today = async (page: Page) => {
  const d = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  return (await fetch(`${SERVER}/api/day?day=${d}`, { headers: { authorization: `Bearer ${await token(page)}` } })).json();
};

test.describe("a phone set to the UK", () => {
  test.use({ locale: "en-GB" });
  test("setup asks in kg, the server keeps pounds, and Today shows kg and ml", async ({ app: page }) => {
    await signUpAndSetup(page, { weight: "96", goal: "77" });
    await dismissPaywall(page);
    const m = await me(page);
    expect(m.weights[0].lb).toBeCloseTo(211.6, 1);
    expect(m.goalWeight).toBeCloseTo(169.8, 1);
    await expect(page.locator("#weigh")).toContainText("96");
    await expect(page.locator("#weigh")).toContainText("kg");
    await expect(page.locator('[data-k="water"] .lead')).toContainText(/ml/);
    await expect(page.locator("#water-more")).toContainText("240 ml");
  });
});

test("You > Units: kg, ml and a 16 oz glass change every screen, and what is saved stays in pounds and ounces", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  await page.locator("#units").click();
  const s = UI.sheet(page);
  await s.locator('[data-key="w"] [data-v="kg"]').click();
  await s.locator('[data-key="v"] [data-v="ml"]').click();
  await s.locator('[data-key="glass"] [data-v="16"]').click();
  await expect(s.locator('[data-key="glass"] [data-v="16"]')).toHaveText("470 ml");
  await expect(page.locator("#units .val")).toHaveText("kg, ml");
  await UI.closeSheet(page).click();
  await UI.tabToday(page).click();
  await expect(page.locator("#water-more")).toContainText("470 ml");
  await page.locator("#water-more").click();
  await expect.poll(async () => (await today(page)).logs.filter((l: { kind: string }) => l.kind === "water").map((l: { amount: number }) => Number(l.amount))).toEqual([16]);
  await page.locator("#weigh").click();
  await expect(UI.sheet(page).locator('label[for="lb"]')).toHaveText("Weight (kg)");
  await UI.sheet(page).locator("#lb").fill("80");
  await UI.sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect.poll(async () => (await me(page)).weights[0].lb).toBeCloseTo(176.4, 1);
  await UI.sheet(page).locator("#lb").waitFor({ state: "detached" });
  await expect(page.locator("#weigh")).toContainText("80");
});

test("kg in Settings: a goal weight typed in kg is saved in pounds and checked in kg", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes("prefs")); if (k) { const p = JSON.parse(localStorage.getItem(k) || "{}"); p.measure = { w: "kg", v: "oz" }; localStorage.setItem(k, JSON.stringify(p)); } });
  await page.reload();
  await UI.tabMe(page).click();
  await page.locator("#plan").click();
  const s = UI.sheet(page);
  await expect(s.locator('label[for="goalWeight"]')).toHaveText("Goal weight (kg)");
  await expect(s.locator("#goalWeight")).toHaveValue("77.1");
  await s.locator("#goalWeight").fill("500");
  await s.getByRole("button", { name: /^save$/i }).click();
  await expect(s.locator("#err")).toContainText(/kilograms between 32 and 317/i);
  await s.locator("#goalWeight").fill("70");
  await s.getByRole("button", { name: /^save$/i }).click();
  await expect.poll(async () => (await me(page)).goalWeight).toBeCloseTo(154.3, 1);
});

// Gate, Dec 19: this flow once ended on "lb, ml" after kg then ml were tapped. A settings change is kept in memory at
// once and written to the phone a moment later; a slow write or a background reload could put an older value back.
test("You > Units: quick taps survive a slow phone write and a relaunch", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  await page.locator("#units").click();
  const s = UI.sheet(page);
  await page.evaluate(() => { (window as any).__qa.prefSetDelays = [400, 30, 30]; });
  await s.locator('[data-key="w"] [data-v="kg"]').click();
  await s.locator('[data-key="v"] [data-v="ml"]').click();
  await s.locator('[data-key="glass"] [data-v="16"]').click();
  await expect(page.locator("#units .val")).toHaveText("kg, ml");
  await page.waitForTimeout(700); // every write has landed
  await page.reload();
  await UI.tabMe(page).click();
  await expect(page.locator("#units .val")).toHaveText("kg, ml");
  await page.locator("#units").click();
  await expect(UI.sheet(page).locator('[data-key="glass"] [data-v="16"]')).toHaveAttribute("aria-checked", "true");
});
