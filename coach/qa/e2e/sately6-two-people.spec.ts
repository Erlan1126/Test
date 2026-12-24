// Two people, one phone, app never closed: after a log out the next person never sees the last person's charts.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
const tab = (page, n) => page.locator("#tabs").getByText(n, { exact: true }).click();
test("after a log out, the next person never sees the last person's charts", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route(/\/api\/summary/, async (r) => { const res = await r.fetch(), b = await res.json(); b.days = b.days.map((d: any, i: number) => ({ ...d, protein_g: i > b.days.length - 6 ? 140 : 0 })); await r.fulfill({ response: res, json: b }); });
  await page.reload(); await tab(page, "Progress"); await expect(page.locator(".grid28")).toBeVisible();
  await tab(page, "You"); await UI.logOut(page).click(); await expect(page.getByRole("button", { name: /get started/i })).toBeVisible();
  await page.unroute(/\/api\/summary/);
  await page.route(/\/api\/summary/, async (r) => { await new Promise((ok) => setTimeout(ok, 25000)); await r.continue().catch(() => {}); });
  await UI.getStarted(page).click(); await UI.nameField(page).fill("Second"); await UI.emailField(page).fill(`second-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct horse 9"); await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click(); await UI.weightNow(page).fill("200"); await UI.goalWeight(page).fill("160"); await UI.next(page).click(); await UI.confirmProtein(page).click();
  await page.getByRole("button", { name: /not now/i }).first().click(); await expect(UI.tabToday(page)).toBeVisible(); await dismissPaywall(page); // the server is still silent about their days
  await tab(page, "Progress");
  let max = 0; for (let i = 0; i < 20; i++) { max = Math.max(max, await page.locator(".grid28 .hit").count()); await page.waitForTimeout(100); }
  expect(max, "the last person's goal days on the next person's Progress").toBe(0);
});
