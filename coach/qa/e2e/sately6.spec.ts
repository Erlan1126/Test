// Sately 6: a check-off must mean something (Alejandro, Dec 12: "you can just click it without even
// doing the thing, and it will just check like you did it"). Strength needs a type and minutes, shows
// what was logged, and can be removed.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import type { Page } from "@playwright/test";

const localDay = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const strengthLogs = async (page: Page) => {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const d = await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json();
  return d.logs.filter((l: { kind: string }) => l.kind === "strength");
};
const tile = (p: Page) => p.locator("#strength");
const sheet = (p: Page) => p.locator("#sheet");
const logBtn = (p: Page) => sheet(p).getByRole("button", { name: /^log session$/i });

test.describe("strength check-off", () => {
  test("one tap logs nothing: it asks what you did and for how long, then shows it", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await expect(sheet(page)).toContainText(/log strength/i);
    expect(await strengthLogs(page), "opening the sheet logs nothing").toHaveLength(0);
    await expect(logBtn(page)).toBeDisabled();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await expect(sheet(page).getByRole("button", { name: /^weights$/i })).toHaveAttribute("aria-pressed", "true");
    await expect(logBtn(page), "a type alone isn't enough").toBeDisabled();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await expect(logBtn(page)).toBeEnabled();
    await logBtn(page).click();
    await expect(sheet(page)).toBeHidden();
    await expect(tile(page)).toContainText(/weights, 30 min/i);
    const logs = await strengthLogs(page);
    expect(logs.map((l) => [l.label, l.amount])).toEqual([["Weights", 30]]);
    await page.reload();
    await expect(tile(page)).toContainText(/weights, 30 min/i);
  });

  test("Cancel logs nothing, and a done session can be removed", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^bands$/i }).click();
    await sheet(page).getByRole("button", { name: /^cancel$/i }).click();
    await expect(sheet(page)).toBeHidden();
    expect(await strengthLogs(page), "Cancel logged a session").toHaveLength(0);
    await expect(tile(page)).not.toContainText(/done/i);

    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^bodyweight$/i }).click();
    await sheet(page).getByRole("button", { name: /^20$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/bodyweight, 20 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /remove session/i }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(tile(page)).not.toContainText(/bodyweight/i);
    expect(await strengthLogs(page)).toHaveLength(0);
  });

  test("double-tapping Log session on a slow connection saves one session", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.route("**/api/logs", async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^class$/i }).click();
    await sheet(page).getByRole("button", { name: /^45$/ }).click();
    await logBtn(page).dblclick();
    await expect(tile(page)).toContainText(/class, 45 min/i);
    expect(await strengthLogs(page)).toHaveLength(1);
  });

  test("Undo on the saved toast takes the session back off", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await logBtn(page).click();
    await page.locator("#toast").getByRole("button", { name: /^undo$/i }).click();
    await expect(page.locator("#toast")).toContainText(/removed/i);
    await expect(tile(page)).not.toContainText(/weights/i);
    expect(await strengthLogs(page)).toHaveLength(0);
  });

  test("two sessions: each has its own Remove, and removing one keeps the other", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await sheet(page).getByRole("button", { name: /^20$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/weights, 20 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /log another session/i }).click();
    await sheet(page).getByRole("button", { name: /^bands$/i }).click();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/bands, 30 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: "Remove session: Weights, 20 min" }).click();
    await expect(tile(page)).not.toContainText(/weights/i);
    expect((await strengthLogs(page)).map((l) => [l.label, l.amount])).toEqual([["Bands", 30]]);
  });

  test("guided session: finishing before any set logs nothing; one set then Finish early logs it", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /start a guided session/i }).click();
    await expect(page.locator(".player")).toBeVisible();
    await page.locator("#p-end").click();
    await expect(sheet(page)).toBeHidden();
    expect(await strengthLogs(page), "nothing done, nothing logged").toHaveLength(0);

    await tile(page).click();
    await sheet(page).getByRole("button", { name: /start a guided session/i }).click();
    await page.locator("#p-done").click();
    await page.locator("#p-end").click();
    await expect(sheet(page)).toContainText(/session done/i);
    await page.locator("#p-log").click();
    await expect(sheet(page)).toBeHidden();
    const logs = await strengthLogs(page);
    expect(logs).toHaveLength(1);
    expect(logs[0].label).toBe("Guided");
    expect(logs[0].amount).toBeGreaterThanOrEqual(1);
    await expect(tile(page)).toContainText(/guided/i);
  });
});

test("Undo on a water tap takes it back on the phone and the server", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const water = async () => (await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json()).logs.filter((l) => l.kind === "water").length;
  await page.locator("#screen").getByRole("button", { name: /add 8 (ounces|oz)/i }).click();
  await expect.poll(water).toBe(1);
  await page.locator("#toast").getByRole("button", { name: /^undo$/i }).click();
  await expect(page.locator("#toast")).toContainText(/removed/i);
  await expect.poll(water).toBe(0);
});
