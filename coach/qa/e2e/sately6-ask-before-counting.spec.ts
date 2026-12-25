// Apple 5.1.1(ii) and (iii), Dec 24: nobody is counted before they say yes, and choosing one photo never asks for the
// whole library. Written by QA from the rule, not from the fix.
import type { Page } from "@playwright/test";
import pg from "pg";
import { test, expect, signUpAndSetup, dismissPaywall, login } from "./fixtures";
import { UI } from "./ui";

const calls = (page: Page) => page.evaluate(() => (window as any).__qa.calls.map((c: any) => `${c.plugin}.${c.method}`)) as Promise<string[]>;
/** Leaves the app and comes back: the moment waiting steps are sent. */
const leave = async (page: Page) => {
  for (const s of ["hidden", "visible"]) await page.evaluate((v) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange"));
  }, s);
  await page.waitForTimeout(700);
};
const statsRow = async (page: Page) => {
  await UI.tabMe(page).click(); await page.locator("#screen").getByText("AI and privacy", { exact: true }).click();
  return UI.sheet(page).locator("#share");
};

test("No thanks in setup counts nothing; a later yes in AI and privacy counts from then on; a no stops it", async ({ app: page }) => {
  const sent: any[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && /\/api\/events$/.test(new URL(r.url()).pathname)) sent.push(r.postDataJSON()); });
  await page.goto("/"); await page.waitForTimeout(500); await leave(page);
  expect(sent, "before sign-up").toEqual([]);
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  expect(sent, "after sign-up, setup and a meal").toEqual([]);
  expect((await calls(page)).filter((c) => /AdServices|Attribution/i.test(c)), "Apple's ad code").toEqual([]);

  const box = await statsRow(page);
  await expect(box, "Share usage stats starts off").not.toBeChecked();
  // The yes rests on these words, so they say what is sent, that it is linked to the account, who handles it, and how to stop.
  for (const w of ["Off until you say yes", "your account number, not your name or email", "Where you heard about us goes to RevenueCat", "App errors, with your phone model and system version, go to Sentry", "send them to PostHog", "Turn it off here anytime"]) await expect(box.locator("xpath=ancestor::label[1]")).toContainText(w);
  await box.locator("xpath=ancestor::label[1]").click(); await expect(box).toBeChecked();
  await page.keyboard.press("Escape"); await UI.tabProgress(page).click(); await UI.tabToday(page).click();
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  const names = sent.flatMap((s) => s.events.map((e: any) => e.name));
  expect(names, "steps after the yes are sent").toContain("meal_logged");
  expect(names.filter((n) => /welcome|signup|setup/.test(n)), "steps from before the yes are never sent later").toEqual([]);

  const again = await statsRow(page); const before = sent.length;
  await again.locator("xpath=ancestor::label[1]").click(); await expect(again).not.toBeChecked();
  await page.keyboard.press("Escape"); await UI.tabToday(page).click();
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  expect(sent.slice(before), "after a no").toEqual([]);
});

const postsOf = (page: Page) => { const sent: any[] = []; page.on("request", (r) => { if (r.method() === "POST" && /\/api\/events$/.test(new URL(r.url()).pathname)) sent.push(r.postDataJSON()); }); return sent; };
const namesOf = (sent: any[]) => sent.flatMap((s) => s.events.map((e: any) => e.name));
/** The phone as an older version left it: settings kept, the question never answered. `old` = its switch, if it was tapped. */
const olderApp = async (page: Page, old?: boolean) => {
  await page.evaluate((v) => { for (const k of Object.keys(localStorage).filter((x) => /prefs:/.test(x))) { const p = JSON.parse(localStorage.getItem(k)!); delete p.usageShare; if (v !== undefined) p.shareStats = v; localStorage.setItem(k, JSON.stringify(p)); } }, old);
};
const forgetOnServer = async (address: string) => { const c = new pg.Client({ connectionString: process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa" }); await c.connect(); try { await c.query("update user_settings set data = data - 'usageShare' where user_id = (select id from users where email = $1)", [address]); } finally { await c.end(); } };
const question = (page: Page) => UI.sheet(page).getByRole("heading", { name: "Share how you use the app?" });

test("the last step of setup asks, nothing is chosen for them, and a yes counts only from then on", async ({ app: page }) => {
  const sent = postsOf(page);
  await signUpAndSetup(page, { share: true }); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await leave(page);
  expect(namesOf(sent)).toContain("meal_logged");
  expect(namesOf(sent).filter((n) => /welcome|signup|setup_start/.test(n)), "earlier steps are never sent later").toEqual([]);
  await expect(await statsRow(page)).toBeChecked();
});

for (const [how, old] of [["never touched the old switch", undefined], ["had the old switch on", true]] as const)
  test(`after an update someone who ${how} is asked once, on Today; closing it is a no`, async ({ app: page }) => {
    const address = await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1500);
    await olderApp(page, old); await forgetOnServer(address);
    const sent = postsOf(page);
    await page.reload(); await expect(question(page)).toBeVisible({ timeout: 15000 });
    await leave(page); expect(sent, "while the question is open").toEqual([]);
    await page.keyboard.press("Escape"); await expect(UI.sheet(page)).toBeHidden();
    await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(600); await leave(page); expect(sent, "closed without an answer").toEqual([]);
    await page.waitForTimeout(1500); await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.waitForTimeout(4000);
    await expect(question(page), "asked only once").toHaveCount(0);
    await expect(await statsRow(page)).not.toBeChecked();
  });

test("someone who turned the old switch off is not asked", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1500);
  await olderApp(page, false); await forgetOnServer(address);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.waitForTimeout(4000);
  await expect(question(page)).toHaveCount(0);
});

test("the question never comes on top of something else", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1500);
  await olderApp(page); await forgetOnServer(address);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await UI.tabMe(page).click(); await page.waitForTimeout(3500);
  await expect(question(page), "not on another tab").toHaveCount(0);
  await UI.tabToday(page).click(); await expect(question(page)).toBeVisible({ timeout: 8000 });
  await UI.shareYes(page).click(); await expect(await statsRow(page)).toBeChecked();
});

test("a new phone does not ask again: the answer comes with the account", async ({ app: page }) => {
  const address = await signUpAndSetup(page, { share: true }); await dismissPaywall(page); await page.waitForTimeout(2500);
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await login(page, address); await expect(UI.tabToday(page)).toBeVisible(); await page.waitForTimeout(4000);
  await expect(question(page)).toHaveCount(0);
  await expect(await statsRow(page)).toBeChecked();
});

test.describe("photos not allowed", () => {
  test.use({ qa: { camera: "denied" } });
  test("choosing one photo works without asking for the library", async ({ app: page }) => {
    await page.goto("/"); await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click();
    await UI.sheet(page).locator("#lib").click();
    const allow = UI.allowAi(page);
    if (await allow.isVisible({ timeout: 2000 }).catch(() => false)) await allow.click();
    await expect.poll(async () => (await calls(page)).filter((c) => /^SatelyPhotos\./.test(c)), { timeout: 8000 }).toContain("SatelyPhotos.pick"); // Apple's own picker: the camera plugin asks for the library by itself
    for (const c of ["Camera.requestPermissions", "Camera.chooseFromGallery", "Camera.getPhoto"]) expect(await calls(page)).not.toContain(c);
  });
});
