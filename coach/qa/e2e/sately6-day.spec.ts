// 1.0.1 (QA review #3, #4; Coding cd17634): the day rolls over from any tab, a picked past day stays,
// and a text size changed in iOS Settings applies on return. Clock is faked; visibility is simulated.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const setVis = (page: Page, v: "hidden" | "visible") => page.evaluate((v) => {
  Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, v);
const sky = (page: Page) => page.locator("#screen .sky");
const tabCoach = (page: Page) => page.locator("#tabs").getByRole("button", { name: /coach/i });

test.beforeEach(async ({ app: page }) => {
  await page.clock.install({ time: new Date("2026-12-16T23:58:00-05:00") });
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(sky(page)).toContainText(/WED, DEC 16/i);
});

test("open on Coach past midnight: Today shows the new day", async ({ app: page }) => {
  await tabCoach(page).click();
  await page.clock.runFor(5 * 60_000); // 00:03, app visible the whole time
  await UI.tabToday(page).click();
  await expect(sky(page)).toContainText(/THU, DEC 17/i);
});

test("hidden on Coach, back after midnight: Today shows the new day", async ({ app: page }) => {
  await tabCoach(page).click();
  await setVis(page, "hidden");
  await page.clock.runFor(5 * 60_000);
  await setVis(page, "visible");
  await UI.tabToday(page).click();
  await expect(sky(page)).toContainText(/THU, DEC 17/i);
});

test("hidden on Today while timers still run past midnight: back shows the new day", async ({ app: page }) => {
  // A web view in the background may still run the 30 s timer, which moves state.day while hidden.
  await setVis(page, "hidden");
  await page.clock.runFor(5 * 60_000);
  await setVis(page, "visible");
  await expect(sky(page)).toContainText(/THU, DEC 17/i);
  await UI.addWater(page).click();
  await expect(page.locator("#screen")).toContainText(/8 (oz|ounces)/i);
});

test("a past day picked on purpose stays after coming back on a new day", async ({ app: page }) => {
  await page.locator("#prev").click();
  await expect(sky(page)).toContainText(/Dec 15/i);
  await setVis(page, "hidden");
  await page.clock.runFor(5 * 60_000);
  await setVis(page, "visible");
  await page.waitForTimeout(500);
  await expect(sky(page)).toContainText(/Dec 15/i);
});

test("text size changed in Settings applies on return without a resize", async ({ app: page }) => {
  await expect(page.locator("html")).not.toHaveAttribute("data-big-type", "");
  await setVis(page, "hidden");
  await page.addStyleTag({ content: "html{font-size:28px !important}" });
  await setVis(page, "visible");
  await expect(page.locator("html")).toHaveAttribute("data-big-type", "");
  await setVis(page, "hidden");
  await page.addStyleTag({ content: "html{font-size:17px !important}" });
  await setVis(page, "visible");
  await expect(page.locator("html")).not.toHaveAttribute("data-big-type", "");
});
