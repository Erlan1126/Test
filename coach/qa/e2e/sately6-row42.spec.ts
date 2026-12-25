// Row 42: long pop-ups stay glass while scrolled; Progress without internet shows the last saved charts and says how old they are.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const offline = (page: Page) => page.route("**/api/**", (r) => r.abort("internetdisconnected"));
const online = (page: Page) => page.unroute("**/api/**");
const tab = (page: Page, n: string) => page.locator("#tabs").getByText(n, { exact: true }).click();
const line = (page: Page) => page.locator("#screen > .saved-line");
const saved = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => /hist:/.test(k)));
/** Three goal days up to today, so the grid, the streak and the bars all draw. */
const goalDays = async (page: Page) => { await page.route(/\/api\/summary/, async (r) => {
  const res = await r.fetch().catch(() => null); if (!res) return r.abort("internetdisconnected");
  const b = await res.json(); b.days = b.days.map((d: any, i: number) => ({ ...d, protein_g: i > b.days.length - 6 ? 140 : 0, water_oz: 40, fiber_g: 20 })); await r.fulfill({ response: res, json: b });
}); };
const start = async (page: Page) => { await signUpAndSetup(page); await dismissPaywall(page); await goalDays(page); await page.reload(); await expect(page.locator("#meals")).toBeVisible(); await tab(page, "Progress"); await expect(page.locator(".grid28")).toBeVisible(); };
const ageBy = (page: Page, days: number) => page.evaluate((n) => { const k = Object.keys(localStorage).find((x) => /hist:/.test(x))!, v = JSON.parse(localStorage.getItem(k)!); v.at -= n * 864e5; const cut = new Date(v.at); const d = `${cut.getFullYear()}-${String(cut.getMonth() + 1).padStart(2, "0")}-${String(cut.getDate()).padStart(2, "0")}`; v.h.days = v.h.days.filter((x: any) => x.day <= d); localStorage.setItem(k, JSON.stringify(v)); }, days);

test("offline: the saved charts show with their time, and refresh by themselves when the internet is back", async ({ app: page }) => {
  await start(page); await expect(line(page)).toHaveCount(0);
  await offline(page); await page.reload(); await tab(page, "Progress");
  await expect(line(page)).toHaveText(/^You're offline\. Last updated today at \d{1,2}:\d{2}/);
  await expect(page.locator(".grid28")).toBeVisible(); await expect(page.locator(".grid28 .today")).toHaveCount(1);
  await online(page); await goalDays(page);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(line(page)).toHaveCount(0); await expect(page.locator(".grid28")).toBeVisible();
});

test("charts from memory say they are old too, once a refresh fails", async ({ app: page }) => {
  await start(page); await tab(page, "Today");
  await offline(page);
  await page.evaluate(() => { const n = Date.now.bind(Date); Date.now = () => n() + 10 * 60000; }); // ten minutes later: the copy in memory is no longer fresh
  await tab(page, "Progress"); await expect(line(page)).toHaveText(/You're offline\. Last updated/); await expect(page.locator(".grid28")).toBeVisible();
});

test("a server error says the charts couldn't refresh, not that the phone is offline", async ({ app: page }) => {
  await start(page); await page.unroute(/\/api\/summary/); await page.route(/\/api\/summary/, (r) => r.fulfill({ status: 429, json: { error: "Busy" }, headers: { "access-control-allow-origin": "*" } }));
  await page.reload(); await tab(page, "Progress"); await expect(line(page)).toHaveText(/^Couldn't refresh\. Last updated today/);
});

test("charts saved two days ago: the streak and the marked day are not shown as today's", async ({ app: page }) => {
  await start(page); await ageBy(page, 2);
  await offline(page); await page.reload(); await tab(page, "Progress");
  await expect(line(page)).toHaveText(/Last updated [A-Z][a-z]{2}\s\d+ at/);
  await expect(page.locator(".grid28 .today")).toHaveCount(0);
  await expect(page.locator("#screen")).not.toContainText(/Current streak|Last 7 days|Share my week/); await expect(page.locator("#screen .weekhead .pill:not(.neutral)")).toHaveCount(0);
  await expect(page.locator("#screen")).toContainText(/Streak on [A-Z][a-z]{2}\s\d+/); await expect(page.locator("#screen")).toContainText(/4 weeks to [A-Z][a-z]{2}\s\d+/);
  await ageBy(page, -1); await page.reload(); await tab(page, "Progress"); await expect(line(page)).toContainText("yesterday at");
});

test("nothing saved on the phone: today's message and Try again stay", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => Object.keys(localStorage).filter((k) => /hist:/.test(k)).forEach((k) => localStorage.removeItem(k)));
  await offline(page); await page.reload(); await tab(page, "Progress");
  await expect(page.locator("#retry")).toBeVisible(); await expect(line(page)).toHaveCount(0);
});

const next = async (page: Page) => { // another person signs up on the same phone, without closing the app
  await UI.getStarted(page).click(); await UI.nameField(page).fill("Second"); await UI.emailField(page).fill(`second-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct horse 9"); await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click(); await UI.weightNow(page).fill("200"); await UI.goalWeight(page).fill("160"); await UI.next(page).click(); await UI.confirmProtein(page).click();
  await page.getByRole("button", { name: /not now/i }).first().click(); await UI.shareNo(page).click(); await expect(page.locator("#meals")).toBeVisible(); await dismissPaywall(page);
};
test("sign out clears the saved charts, and the next person on this phone never sees them", async ({ app: page }) => {
  await start(page); expect(await saved(page)).toHaveLength(1);
  await tab(page, "You"); await UI.logOut(page).click(); await expect(page.getByRole("button", { name: /get started/i })).toBeVisible();
  await expect.poll(() => saved(page)).toHaveLength(0);
  await page.unroute(/\/api\/summary/); await page.route(/\/api\/summary/, async (r) => { await new Promise((ok) => setTimeout(ok, 8000)); await r.continue().catch(() => {}); });
  await next(page); await tab(page, "Progress");
  for (let i = 0; i < 10; i++) { expect(await page.locator(".grid28 .hit").count(), "the last person's goal days").toBe(0); await page.waitForTimeout(100); }
});

test("deleting the account clears the saved charts", async ({ app: page }) => {
  await start(page); expect(await saved(page)).toHaveLength(1);
  await tab(page, "You"); await UI.deleteAccount(page).click(); await page.locator("#sheet #confirm").click();
  await expect(page.getByRole("button", { name: /get started/i })).toBeVisible(); await expect.poll(() => saved(page)).toHaveLength(0);
});

const fill = (page: Page) => page.evaluate(() => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!; c.fillStyle = getComputedStyle(document.querySelector("#sheet .panel")!).backgroundColor; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[3] / 255; });
const scrollAi = async (page: Page) => { await tab(page, "You"); await page.locator("#screen").getByText("AI and privacy", { exact: true }).click(); await page.waitForTimeout(500); await page.evaluate(() => { document.querySelector("#sheet .panel")!.scrollTop = 238; }); await expect(page.locator("#sheet .panel.scrolled")).toBeVisible(); await page.waitForTimeout(400); };
test("a long pop-up stays glass when scrolled, with the words hidden behind the X", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await scrollAi(page);
  const a = await fill(page); expect(a).toBeGreaterThan(0.8); expect(a).toBeLessThan(0.9);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("#sheet .sheet-bar")!, "::before").opacity)).toBe("1");
});
test.describe("Android", () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 780 } } as any);
  test("a scrolled pop-up is solid", async ({ app: page }) => { await signUpAndSetup(page); await dismissPaywall(page); await scrollAi(page); expect(await fill(page)).toBe(1); });
});
