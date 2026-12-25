// Next update items 7 and 9 (approved Dec 16; Design sheet 06): setup ends on Today with no plan sheet and no
// "where did you hear" question. After the first logged meal, Pro opens once with a preview of the person's own
// week, and Today then asks the source question once (one optional tap, with an X), followed by the widget.
import { test, expect, signUpAndSetup, statsOn } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

test.use({ qa: { firstPro: true } });

const sheet = UI.sheet;
const setVis = (page: Page, v: "hidden" | "visible") => page.evaluate((v) => {
  Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, v);
const events = (page: Page) => {
  const got: any[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") got.push(...(r.postDataJSON()?.events || [])); });
  return got;
};
const calls = (page: Page, method: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.method === m), method);
const revisitToday = async (page: Page) => { await UI.tabProgress(page).click(); await UI.tabToday(page).click(); };

test("setup asks no source question and ends on Today with no sheet; nothing is counted", async ({ app: page }) => {
  const ev = events(page);
  await page.goto("/");
  await UI.getStarted(page).click();
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(`fw-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct-horse-battery");
  await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
  await UI.confirmProtein(page).click();
  await expect(UI.remindersOn(page)).toBeVisible();
  await expect(page.locator("fieldset.source, [data-src]"), "no source question in setup").toHaveCount(0);
  await UI.remindersOn(page).click(); await UI.shareNo(page).click();
  await expect(UI.tabToday(page)).toBeVisible();
  await page.waitForTimeout(1200);
  await expect(page.locator("#sheet"), "no plan sheet or paywall right after setup").toBeHidden();
  await expect(page.locator("#afterwin"), "no source card before the first meal").toHaveCount(0);
  await setVis(page, "hidden");
  await page.waitForTimeout(500);
  expect(ev, "usage stats start off: no step of setup leaves the phone").toEqual([]);
});

test("the first logged meal opens Your week with Pro once, after the meal's own sheet, and never again", async ({ app: page }) => {
  const ev = events(page);
  await signUpAndSetup(page);
  await statsOn(page);
  await UI.easyLog(page, /protein shake/i).click();
  const panel = sheet(page);
  await expect(panel.locator(".nu-week"), "Pro opens after the first meal").toBeVisible({ timeout: 15000 });
  await expect(panel.locator(".nu-win")).toContainText(/first meal logged · \d+ g protein/i);
  await expect(panel.getByRole("heading", { name: /your week with pro/i })).toBeVisible();
  await expect(panel.locator(".nu-week .strip > div")).toHaveCount(7);
  await expect(panel.locator(".nu-week li").last()).toContainText(/monday note/i);
  await expect(panel.locator(".pro-list li")).toHaveCount(4);
  await expect(panel, "never 'unlimited'").not.toContainText(/unlimited/i);
  await panel.locator("#pw-free").click();
  await expect(page.locator("#sheet")).toBeHidden();
  await setVis(page, "hidden");
  await expect.poll(() => ev.filter((e) => e.name === "paywall_view").map((e) => e.props?.from)).toEqual(["first_meal"]);
  await setVis(page, "visible");
  // A second meal, and a fresh launch: Pro stays closed.
  await UI.easyLog(page, /greek yogurt|yogurt|eggs|cottage/i).click();
  await page.waitForTimeout(1500);
  await expect(page.locator("#sheet .nu-week")).toHaveCount(0);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.locator("#sheet .nu-week")).toHaveCount(0);
});

test("Pro waits until the meal's Undo is gone, and an Undo of the first meal means no Pro until the next first meal", async ({ app: page }) => {
  await signUpAndSetup(page);
  await UI.easyLog(page, /protein shake/i).click();
  const undo = UI.toast(page).getByRole("button", { name: /undo/i });
  await expect(undo).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator("#sheet .nu-week"), "Pro never covers the Undo").toHaveCount(0);
  await undo.click();
  await page.waitForTimeout(5000);
  await expect(page.locator("#sheet .nu-week"), "the first meal was undone, so no Pro").toHaveCount(0);
  await UI.easyLog(page, /protein shake/i).click();
  await expect(page.locator("#sheet .nu-week"), "the next first meal opens Pro").toBeVisible({ timeout: 15000 });
});

test("after the first meal, Today asks where you heard about Goodserving once: a tap answers it, then the widget is offered", async ({ app: page }) => {
  const ev = events(page);
  await signUpAndSetup(page);
  await statsOn(page);
  await UI.easyLog(page, /protein shake/i).click();
  await expect(page.locator("#sheet .nu-week")).toBeVisible({ timeout: 15000 });
  await page.locator("#sheet #pw-free").click();
  await expect(page.locator("#sheet")).toBeHidden();
  await expect(page.locator("#afterwin"), "no card appears during the log confirmation (spec 17)").toHaveCount(0);
  await revisitToday(page);
  const card = page.locator('#afterwin[data-k="src"]');
  await expect(card).toBeVisible();
  await expect(card).toContainText(/where did you hear about Goodserving/i);
  await expect(card.locator("[data-src]")).toHaveCount(8);
  await card.getByRole("button", { name: /a creator/i }).click();
  await expect(UI.toast(page)).toContainText(/thanks/i);
  await expect(card).toHaveCount(0);
  await expect(page.locator('#afterwin[data-k="widget"]'), "then the widget, one card at a time").toBeVisible();
  expect((await calls(page, "setAttributes")).some((c: any) => c.args?.source === "creator"), "the source goes to RevenueCat").toBe(true);
  expect((await calls(page, "setMediaSource")).some((c: any) => c.args?.mediaSource === "creator"), "and as the media source").toBe(true);
  expect(JSON.stringify(await calls(page, "setAttributes")), "only the chip's id, nothing personal").not.toMatch(/@|Maria|212/);
  await setVis(page, "hidden");
  await expect.poll(() => ev.find((e) => e.name === "source_picked")?.props).toEqual({ source: "creator" });
  await setVis(page, "visible");
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect(page.locator('#afterwin[data-k="src"]'), "asked once").toHaveCount(0);
});

test("the X closes the source card and then the widget card for good, with no event", async ({ app: page }) => {
  const ev = events(page);
  await signUpAndSetup(page);
  await statsOn(page);
  await UI.easyLog(page, /protein shake/i).click();
  await page.locator("#sheet #pw-free").click();
  await revisitToday(page);
  await page.locator('#afterwin[data-k="src"] #winx').click();
  const wid = page.locator('#afterwin[data-k="widget"]');
  await expect(wid).toBeVisible();
  await expect(wid.locator("#winwidget")).toHaveText(/show me how/i);
  await wid.locator("#winx").click();
  await expect(page.locator("#afterwin")).toHaveCount(0);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect(page.locator("#afterwin")).toHaveCount(0);
  await setVis(page, "hidden");
  await page.waitForTimeout(300);
  expect(ev.filter((e) => e.name === "source_picked")).toEqual([]);
});

test("with usage stats off, Today never asks where you heard about us: the widget comes first", async ({ app: page }) => {
  const ev = events(page);
  await signUpAndSetup(page);
  await UI.easyLog(page, /protein shake/i).click();
  await page.locator("#sheet #pw-free").click(); await revisitToday(page);
  await expect(page.locator('#afterwin[data-k="widget"]')).toBeVisible();
  await expect(page.locator('#afterwin[data-k="src"]')).toHaveCount(0);
  await setVis(page, "hidden"); await page.waitForTimeout(400);
  expect(ev).toEqual([]);
  expect(await calls(page, "setAttributes")).toEqual([]); expect(await calls(page, "setMediaSource")).toEqual([]);
});
